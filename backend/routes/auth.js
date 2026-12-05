import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import {
  createOtpRecord,
  findUserByEmail,
  getLatestOtpRecord,
  sanitizeUser,
  updateOtpRecord,
  upsertUser,
} from '../services/userStore.js';
import { isSmtpConfigured, sendOtpEmail } from '../services/emailService.js';
import { isSupabaseConfigured, supabase } from '../config/supabase.js';
import { getJwtSecret, requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

const OTP_EXPIRY_MINUTES = parseInt(process.env.OTP_EXPIRY_MINUTES || '10', 10);
const COOKIE_NAME = 'cheetah_admin_sid';

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return '***';
  const [name, domain] = email.split('@');
  return `${name.slice(0, Math.min(2, name.length))}***@${domain}`;
}

function signSessionToken(user, rememberMe = false) {
  const expiresIn = rememberMe ? '30d' : process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role || 'OWNER',
      tokenType: 'session',
    },
    getJwtSecret(),
    { expiresIn }
  );
}

function setSessionCookie(res, token, rememberMe = false) {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000;
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: maxAgeMs,
  });
}

function getGoogleClient() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) return null;
  return new OAuth2Client(clientId);
}

// Health & config status (safe — never exposes secrets)
router.get('/health', (req, res) => {
  res.json({
    success: true,
    supabaseConfigured: isSupabaseConfigured,
    smtpConfigured: isSmtpConfigured(),
    googleAuthConfigured: Boolean((process.env.GOOGLE_CLIENT_ID || '').trim()),
  });
});

// 1. SIGN UP -> creates/updates pending merchant account & sends 2-Step Email OTP
router.post('/signup', async (req, res) => {
  try {
    const { name, email, phone, password, plan, billingCycle, storeDomain } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').trim();

    if (!cleanName || !cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email address, and password are required.',
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    const existing = await findUserByEmail(cleanEmail);
    if (existing && existing.is_verified) {
      return res.status(409).json({
        success: false,
        code: 'EMAIL_EXISTS',
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await upsertUser(
      {
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        password_hash: passwordHash,
        store_domain: String(storeDomain || '').trim(),
        plan: String(plan || 'STARTER').toUpperCase(),
        billing_cycle: String(billingCycle || 'ANNUAL').toUpperCase(),
        is_verified: false,
        two_factor_enabled: true,
      },
      String(password)
    );

    const otpCode = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
    await createOtpRecord({
      userId: user.id,
      email: cleanEmail,
      purpose: 'signup_2fa',
      otpHash: hashOtp(otpCode),
      expiresAt,
    });

    const mailResult = await sendOtpEmail({
      toEmail: cleanEmail,
      otpCode,
      recipientName: user.name,
      purpose: 'signup_2fa',
    });

    if (!mailResult.success && process.env.NODE_ENV === 'production') {
      return res.status(500).json({
        success: false,
        message: 'Could not send verification email. Please verify SMTP settings.',
      });
    }

    const tempToken = jwt.sign(
      {
        userId: user.id,
        email: cleanEmail,
        purpose: 'signup_2fa',
        tokenType: '2fa_pending',
      },
      getJwtSecret(),
      { expiresIn: `${OTP_EXPIRY_MINUTES}m` }
    );

    return res.status(200).json({
      success: true,
      require2FA: true,
      purpose: 'signup_2fa',
      tempToken,
      email: cleanEmail,
      maskedEmail: maskEmail(cleanEmail),
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      emailSent: mailResult.emailSent,
      message: mailResult.emailSent
        ? `6-digit verification code sent to ${maskEmail(cleanEmail)}.`
        : 'SMTP is not configured yet — check backend terminal logs for OTP.',
    });
  } catch (err) {
    console.error('[auth/signup] Error:', err);
    return res.status(500).json({ success: false, message: 'Signup failed. Please try again.' });
  }
});

// 2. SIGN IN (LOGIN) -> verifies credentials & sends 2-Step Email OTP
router.post('/login', async (req, res) => {
  try {
    const { email, password, rememberMe = false } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email address and password are required.',
      });
    }

    const user = await findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(404).json({
        success: false,
        code: 'EMAIL_NOT_FOUND',
        message: 'No account found for this email. Please create an account first.',
      });
    }

    if (!user.password_hash) {
      return res.status(400).json({
        success: false,
        code: 'GOOGLE_ONLY_ACCOUNT',
        message: 'This account uses Google Sign-In. Click Continue with Google or reset your password.',
      });
    }

    const passwordValid = await bcrypt.compare(String(password), user.password_hash);
    if (!passwordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const otpCode = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
    await createOtpRecord({
      userId: user.id,
      email: cleanEmail,
      purpose: 'login_2fa',
      otpHash: hashOtp(otpCode),
      expiresAt,
    });

    const mailResult = await sendOtpEmail({
      toEmail: cleanEmail,
      otpCode,
      recipientName: user.name,
      purpose: 'login_2fa',
    });

    const tempToken = jwt.sign(
      {
        userId: user.id,
        email: cleanEmail,
        purpose: 'login_2fa',
        rememberMe: Boolean(rememberMe),
        tokenType: '2fa_pending',
      },
      getJwtSecret(),
      { expiresIn: `${OTP_EXPIRY_MINUTES}m` }
    );

    return res.status(200).json({
      success: true,
      require2FA: true,
      purpose: 'login_2fa',
      tempToken,
      email: cleanEmail,
      maskedEmail: maskEmail(cleanEmail),
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      emailSent: mailResult.emailSent,
      message: mailResult.emailSent
        ? `A 6-digit 2-step verification OTP was sent to ${maskEmail(cleanEmail)}.`
        : 'SMTP is not configured yet — check backend terminal logs for OTP.',
    });
  } catch (err) {
    console.error('[auth/login] Error:', err);
    return res.status(500).json({ success: false, message: 'Sign in failed. Please try again.' });
  }
});

// 3. VERIFY 2-STEP OTP (Signup or Login) -> activates account & issues session JWT
router.post('/verify-otp', async (req, res) => {
  try {
    const { tempToken, otp } = req.body || {};
    const cleanOtp = String(otp || '').trim();

    if (!tempToken || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter the valid 6-digit verification code.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(tempToken, getJwtSecret());
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Verification session expired. Please submit your credentials again.',
      });
    }

    if (decoded.tokenType !== '2fa_pending') {
      return res.status(401).json({ success: false, message: 'Invalid verification token.' });
    }

    const otpRecord = await getLatestOtpRecord(decoded.email, decoded.purpose);
    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Verification code expired or not found. Please request a new OTP.',
      });
    }

    if (new Date(otpRecord.expires_at).getTime() < Date.now()) {
      await updateOtpRecord(otpRecord.id, { consumed: true });
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Please resend a fresh verification code.',
      });
    }

    if ((otpRecord.attempts || 0) >= 5) {
      await updateOtpRecord(otpRecord.id, { consumed: true });
      return res.status(429).json({
        success: false,
        message: 'Too many invalid OTP attempts. Please request a new code.',
      });
    }

    if (hashOtp(cleanOtp) !== otpRecord.otp_hash) {
      await updateOtpRecord(otpRecord.id, { attempts: (otpRecord.attempts || 0) + 1 });
      return res.status(400).json({
        success: false,
        message: 'Incorrect 6-digit OTP. Please try again.',
      });
    }

    await updateOtpRecord(otpRecord.id, { consumed: true });

    const verifiedUser = await upsertUser({
      email: decoded.email,
      is_verified: true,
      last_login: new Date().toISOString(),
    });

    const token = signSessionToken(verifiedUser, Boolean(decoded.rememberMe));
    setSessionCookie(res, token, Boolean(decoded.rememberMe));

    return res.status(200).json({
      success: true,
      message: '2-Step Verification complete. Redirecting to Admin Dashboard.',
      token,
      user: sanitizeUser(verifiedUser),
    });
  } catch (err) {
    console.error('[auth/verify-otp] Error:', err);
    return res.status(500).json({ success: false, message: 'OTP verification failed.' });
  }
});

// 4. RESEND 2-STEP OTP
router.post('/resend-otp', async (req, res) => {
  try {
    const { tempToken, email, purpose } = req.body || {};
    let targetEmail = String(email || '').trim().toLowerCase();
    let targetPurpose = purpose || 'login_2fa';

    if (tempToken) {
      try {
        const decoded = jwt.verify(tempToken, getJwtSecret());
        targetEmail = decoded.email;
        targetPurpose = decoded.purpose;
      } catch {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please restart login or signup.',
        });
      }
    }

    if (!targetEmail) {
      return res.status(400).json({ success: false, message: 'Email is required to resend OTP.' });
    }

    const user = await findUserByEmail(targetEmail);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const otpCode = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
    await createOtpRecord({
      userId: user.id,
      email: targetEmail,
      purpose: targetPurpose,
      otpHash: hashOtp(otpCode),
      expiresAt,
    });

    const mailResult = await sendOtpEmail({
      toEmail: targetEmail,
      otpCode,
      recipientName: user.name,
      purpose: targetPurpose,
    });

    return res.status(200).json({
      success: true,
      emailSent: mailResult.emailSent,
      message: mailResult.emailSent
        ? `A new 6-digit OTP has been sent to ${maskEmail(targetEmail)}.`
        : 'New OTP generated (check backend console logs if SMTP is not set).',
    });
  } catch (err) {
    console.error('[auth/resend-otp] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to resend OTP.' });
  }
});

// 5. GOOGLE VERIFICATION -> verifies Google ID token, creates/logs in user, returns session
router.post('/google/verify', async (req, res) => {
  try {
    const { credential, phone, plan, billingCycle, storeDomain } = req.body || {};
    if (!credential) {
      return res.status(400).json({ success: false, message: 'Google credential token is required.' });
    }

    const client = getGoogleClient();
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    if (!client || !googleClientId) {
      return res.status(500).json({
        success: false,
        message: 'GOOGLE_CLIENT_ID is not configured on the backend.',
      });
    }

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: googleClientId,
    });
    const payload = ticket.getPayload();

    if (!payload || !payload.email) {
      return res.status(401).json({ success: false, message: 'Invalid Google token payload.' });
    }

    if (!payload.email_verified) {
      return res.status(401).json({ success: false, message: 'Your Google email is not verified.' });
    }

    const cleanEmail = payload.email.toLowerCase().trim();
    const existing = await findUserByEmail(cleanEmail);

    const user = await upsertUser({
      email: cleanEmail,
      name: existing?.name || payload.name || cleanEmail.split('@')[0],
      phone: existing?.phone || String(phone || '').trim(),
      google_id: payload.sub,
      avatar_url: payload.picture || existing?.avatar_url || '',
      store_domain: existing?.store_domain || String(storeDomain || '').trim(),
      plan: existing?.plan || String(plan || 'STARTER').toUpperCase(),
      billing_cycle: existing?.billing_cycle || String(billingCycle || 'ANNUAL').toUpperCase(),
      is_verified: true,
      last_login: new Date().toISOString(),
    });

    const token = signSessionToken(user, true);
    setSessionCookie(res, token, true);

    return res.status(200).json({
      success: true,
      message: 'Google verification successful. Redirecting to Admin Dashboard.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('[auth/google/verify] Error:', err);
    return res.status(401).json({
      success: false,
      message: 'Google verification failed. Please check GOOGLE_CLIENT_ID and try again.',
    });
  }
});

// 6. FORGOT PASSWORD -> sends 6-digit reset OTP via Nodemailer
router.post('/forgot-password', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return res.status(400).json({ success: false, message: 'Please enter your registered email address.' });
    }

    const user = await findUserByEmail(cleanEmail);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account exists with this email address.',
      });
    }

    const otpCode = generateSixDigitOtp();
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();
    await createOtpRecord({
      userId: user.id,
      email: cleanEmail,
      purpose: 'password_reset',
      otpHash: hashOtp(otpCode),
      expiresAt,
    });

    const mailResult = await sendOtpEmail({
      toEmail: cleanEmail,
      otpCode,
      recipientName: user.name,
      purpose: 'password_reset',
    });

    return res.status(200).json({
      success: true,
      email: cleanEmail,
      maskedEmail: maskEmail(cleanEmail),
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      emailSent: mailResult.emailSent,
      message: mailResult.emailSent
        ? `Password reset OTP sent to ${maskEmail(cleanEmail)}.`
        : 'Reset OTP generated (check backend console logs if SMTP is not configured).',
    });
  } catch (err) {
    console.error('[auth/forgot-password] Error:', err);
    return res.status(500).json({ success: false, message: 'Could not process password reset request.' });
  }
});

// 7. VERIFY RESET OTP -> verifies OTP and issues short-lived resetToken
router.post('/verify-reset-otp', async (req, res) => {
  try {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const cleanOtp = String(req.body?.otp || '').trim();

    if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ success: false, message: 'Email and 6-digit OTP are required.' });
    }

    const otpRecord = await getLatestOtpRecord(cleanEmail, 'password_reset');
    if (!otpRecord) {
      return res.status(400).json({ success: false, message: 'No active reset OTP found. Please request a new one.' });
    }

    if (new Date(otpRecord.expires_at).getTime() < Date.now()) {
      await updateOtpRecord(otpRecord.id, { consumed: true });
      return res.status(400).json({ success: false, message: 'Reset OTP expired. Request a new code.' });
    }

    if ((otpRecord.attempts || 0) >= 5) {
      await updateOtpRecord(otpRecord.id, { consumed: true });
      return res.status(429).json({ success: false, message: 'Too many invalid attempts. Request a new code.' });
    }

    if (hashOtp(cleanOtp) !== otpRecord.otp_hash) {
      await updateOtpRecord(otpRecord.id, { attempts: (otpRecord.attempts || 0) + 1 });
      return res.status(400).json({ success: false, message: 'Incorrect reset OTP.' });
    }

    await updateOtpRecord(otpRecord.id, { consumed: true });

    const resetToken = jwt.sign(
      { email: cleanEmail, tokenType: 'password_reset_verified' },
      getJwtSecret(),
      { expiresIn: '15m' }
    );

    return res.status(200).json({
      success: true,
      resetToken,
      message: 'OTP verified. You can now set your new password.',
    });
  } catch (err) {
    console.error('[auth/verify-reset-otp] Error:', err);
    return res.status(500).json({ success: false, message: 'OTP verification failed.' });
  }
});

// 8. RESET PASSWORD -> updates user password using verified resetToken
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body || {};

    if (!resetToken) {
      return res.status(400).json({ success: false, message: 'Reset authorization token is missing.' });
    }

    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, getJwtSecret());
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Reset session expired. Please request a fresh OTP.',
      });
    }

    if (decoded.tokenType !== 'password_reset_verified') {
      return res.status(401).json({ success: false, message: 'Invalid reset token.' });
    }

    const user = await findUserByEmail(decoded.email);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    await upsertUser(
      {
        email: decoded.email,
        password_hash: passwordHash,
        is_verified: true,
      },
      String(newPassword)
    );

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('[auth/reset-password] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to reset password.' });
  }
});

// 9. CURRENT USER, CHANGE PASSWORD & LOGOUT
router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.user });
});

router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long.',
      });
    }

    const dbUser = await findUserByEmail(req.user.email);
    if (!dbUser) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }

    if (dbUser.password_hash) {
      if (!oldPassword) {
        return res.status(400).json({ success: false, message: 'Old password is required.' });
      }
      const valid = await bcrypt.compare(String(oldPassword), dbUser.password_hash);
      if (!valid) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
      }
    }

    const nextHash = await bcrypt.hash(String(newPassword), 10);
    await upsertUser(
      {
        email: req.user.email,
        password_hash: nextHash,
        is_verified: true,
      },
      String(newPassword)
    );

    return res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    console.error('[auth/change-password] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update password.' });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ success: true, message: 'Signed out successfully.' });
});

// 10. TEAM INVITE INSPECT & ACCEPT
router.get('/invite-info', async (req, res) => {
  try {
    const token = String(req.query.token || '').trim();
    if (!token) {
      return res.status(400).json({ success: false, message: 'Invitation token is missing.' });
    }
    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return res.status(400).json({ success: false, message: 'Invitation link is invalid or expired.' });
    }
    if (decoded.type !== 'team_invite') {
      return res.status(400).json({ success: false, message: 'Invalid invitation token.' });
    }

    const [{ data: member }, { data: store }, existingUser] = await Promise.all([
      supabase
        .from('store_team_members')
        .select('id, name, email, role, status')
        .eq('id', decoded.memberId)
        .maybeSingle(),
      supabase.from('stores').select('id, store_name, shopify_domain').eq('id', decoded.storeId).maybeSingle(),
      findUserByEmail(decoded.email),
    ]);

    if (!member || member.status === 'DISABLED') {
      return res.status(404).json({ success: false, message: 'This team invitation was revoked.' });
    }

    return res.json({
      success: true,
      invite: {
        email: member.email,
        name: member.name,
        role: member.role,
        status: member.status,
        storeName: store?.store_name || 'CheetahCheckout Store',
        shopifyDomain: store?.shopify_domain || '',
        hasAccount: Boolean(existingUser?.is_verified),
      },
    });
  } catch (err) {
    console.error('[auth/invite-info] Error:', err);
    return res.status(500).json({ success: false, message: 'Unable to load invitation details.' });
  }
});

router.post('/accept-invite', async (req, res) => {
  try {
    const { token, password, name } = req.body || {};
    if (!token) {
      return res.status(400).json({ success: false, message: 'Invitation token is missing.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(String(token), getJwtSecret());
    } catch {
      return res.status(400).json({ success: false, message: 'Invitation link expired. Ask your admin to resend.' });
    }
    if (decoded.type !== 'team_invite') {
      return res.status(400).json({ success: false, message: 'Invalid invitation token.' });
    }

    const { data: member } = await supabase
      .from('store_team_members')
      .select('id, store_id, name, email, role, status')
      .eq('id', decoded.memberId)
      .maybeSingle();

    if (!member || member.status === 'DISABLED') {
      return res.status(404).json({ success: false, message: 'Invitation was revoked or not found.' });
    }

    const cleanEmail = String(member.email).trim().toLowerCase();
    const cleanName = String(name || member.name || 'Team Member').trim();
    let user = await findUserByEmail(cleanEmail);

    if (!user || !user.password_hash) {
      if (!password || String(password).length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Please set a password (at least 8 characters) to activate your account.',
        });
      }
      const pwHash = await bcrypt.hash(String(password), 10);
      user = await upsertUser(
        {
          name: cleanName,
          email: cleanEmail,
          password_hash: pwHash,
          role: member.role,
          is_verified: true,
          two_factor_enabled: true,
        },
        String(password)
      );
    } else if (password && String(password).length > 0) {
      const match = await bcrypt.compare(String(password), user.password_hash);
      if (!match) {
        return res.status(401).json({ success: false, message: 'Incorrect password for existing account.' });
      }
    }

    await supabase
      .from('store_team_members')
      .update({
        user_id: user.id,
        status: 'ACTIVE',
        name: cleanName,
      })
      .eq('id', member.id);

    await supabase.from('store_logs').insert({
      store_id: member.store_id,
      log_type: 'activity',
      event_name: `Team member joined (${cleanEmail} • ${member.role})`,
      actor_email: cleanEmail,
      status_code: 200,
      payload: { memberId: member.id, role: member.role },
    });

    const sessionToken = signSessionToken(user, true);
    setSessionCookie(res, sessionToken, true);

    return res.json({
      success: true,
      token: sessionToken,
      user: sanitizeUser(user),
      message: 'Invitation accepted! Redirecting to store cockpit...',
    });
  } catch (err) {
    console.error('[auth/accept-invite] Error:', err);
    return res.status(500).json({ success: false, message: 'Failed to accept invitation.' });
  }
});

export default router;
