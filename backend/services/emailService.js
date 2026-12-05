import nodemailer from 'nodemailer';

function maskEmail(email) {
  if (!email || !email.includes('@')) return '***';
  const [user, domain] = email.split('@');
  const prefix = user.slice(0, Math.min(2, user.length));
  return `${prefix}***@${domain}`;
}

export function isSmtpConfigured() {
  return Boolean((process.env.SMTP_USER || '').trim() && (process.env.SMTP_PASS || '').trim());
}

function createTransporter() {
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure,
    auth: {
      user: (process.env.SMTP_USER || '').trim(),
      pass: (process.env.SMTP_PASS || '').trim(),
    },
  });
}

function buildOtpHtml({ title, subtitle, otpCode, recipientName, expiryMinutes, badgeText }) {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:24px;background-color:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B1600;">
    <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid rgba(43,22,0,0.12);box-shadow:0 20px 45px rgba(43,22,0,0.10);">
      <div style="background:linear-gradient(135deg,#2B1600 0%,#3F2204 100%);padding:32px 28px;text-align:left;">
        <div style="font-size:26px;font-weight:800;color:#FCF9F2;letter-spacing:-0.4px;">
          Cheetah<span style="color:#CFB37F;">Checkout</span>
        </div>
        <div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:9999px;background:rgba(207,179,127,0.16);border:1px solid rgba(207,179,127,0.4);color:#CFB37F;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">
          ${badgeText}
        </div>
      </div>

      <div style="padding:32px 28px;">
        <h2 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:#2B1600;">${title}</h2>
        <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:rgba(43,22,0,0.75);">
          Hello <strong>${recipientName || 'Merchant'}</strong>,<br />
          ${subtitle}
        </p>

        <div style="background:#FAF8F4;border:2px dashed #A76F2E;border-radius:16px;padding:22px;text-align:center;margin-bottom:22px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.6px;color:#A76F2E;margin-bottom:8px;">
            One-Time Verification Code
          </div>
          <div style="font-family:'Courier New',Courier,monospace;font-size:36px;font-weight:900;letter-spacing:10px;color:#2B1600;margin:0;">
            ${otpCode}
          </div>
        </div>

        <div style="background:#F3ECE0;border-left:4px solid #CFB37F;padding:14px 16px;border-radius:0 10px 10px 0;font-size:13px;line-height:1.5;color:rgba(43,22,0,0.8);">
          This verification code expires in <strong>${expiryMinutes} minutes</strong>. Never share this OTP with anyone. If you did not request this, you can safely ignore this email.
        </div>
      </div>

      <div style="background:#FAF8F4;border-top:1px solid rgba(43,22,0,0.08);padding:18px 28px;text-align:center;font-size:12px;color:rgba(43,22,0,0.55);">
        CheetahCheckout • Sub-Second 1-Click Checkout &amp; Admin Cockpit
      </div>
    </div>
  </body>
  </html>`;
}

export async function sendOtpEmail({ toEmail, otpCode, recipientName = 'Merchant', purpose = 'login_2fa' }) {
  const expiryMinutes = parseInt(process.env.OTP_EXPIRY_MINUTES || '10', 10);

  const meta =
    purpose === 'password_reset'
      ? {
          subject: `${otpCode} is your CheetahCheckout Password Reset OTP`,
          title: 'Reset Your Admin Password',
          subtitle:
            'We received a request to reset your CheetahCheckout Admin Dashboard password. Enter the OTP below to verify your identity and set a new password.',
          badgeText: 'Password Recovery OTP',
        }
      : purpose === 'signup_2fa'
      ? {
          subject: `${otpCode} — Verify your CheetahCheckout Account`,
          title: 'Complete Your 2-Step Verification',
          subtitle:
            'Welcome to CheetahCheckout! Enter this 6-digit verification code to verify your email and activate your merchant admin dashboard.',
          badgeText: 'Account Activation • 2FA',
        }
      : purpose === 'checkout_otp'
      ? {
          subject: `${otpCode} is your 1-Click Checkout Verification Code`,
          title: '1-Click Checkout Verification',
          subtitle:
            'Enter the 6-digit OTP below to verify your contact details and unlock your saved delivery addresses.',
          badgeText: '1-Click Storefront OTP',
        }
      : {
          subject: `${otpCode} is your CheetahCheckout 2-Step Login Code`,
          title: '2-Step Sign-In Verification',
          subtitle:
            'A sign-in attempt was initiated for your CheetahCheckout Admin Dashboard. Enter the 6-digit OTP below to continue.',
          badgeText: '2-Step Verification Gate',
        };

  if (!isSmtpConfigured()) {
    console.warn(`[OTP EMAIL SKIPPED - SMTP NOT CONFIGURED] Purpose=${purpose} To=${maskEmail(toEmail)} OTP=${otpCode}`);
    return { success: false, emailSent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    const transporter = createTransporter();
    const fromAddress =
      process.env.MAIL_FROM ||
      process.env.EMAIL_FROM ||
      `"CheetahCheckout Security" <${process.env.SMTP_USER}>`;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: meta.subject,
      text: `Your CheetahCheckout OTP is ${otpCode}. Valid for ${expiryMinutes} minutes.`,
      html: buildOtpHtml({
        title: meta.title,
        subtitle: meta.subtitle,
        otpCode,
        recipientName,
        expiryMinutes,
        badgeText: meta.badgeText,
      }),
    });

    console.log(`[OTP Email Sent] id=${info.messageId} to=${maskEmail(toEmail)} purpose=${purpose}`);
    return { success: true, emailSent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[OTP Email Failed] to=${maskEmail(toEmail)}:`, err.message);
    return { success: false, emailSent: false, reason: err.message };
  }
}

export async function sendTeamInviteEmail({
  toEmail,
  inviteeName = 'Team Member',
  inviterName = 'Store Owner',
  storeName = 'CheetahCheckout Store',
  role = 'VIEWER',
  inviteUrl,
}) {
  if (!isSmtpConfigured()) {
    console.warn(`[TEAM INVITE EMAIL SKIPPED - SMTP NOT CONFIGURED] To=${maskEmail(toEmail)} Url=${inviteUrl}`);
    return { success: false, emailSent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const html = `
  <!DOCTYPE html>
  <html>
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
  <body style="margin:0;padding:24px;background-color:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B1600;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid rgba(43,22,0,0.12);box-shadow:0 20px 45px rgba(43,22,0,0.10);">
      <div style="background:linear-gradient(135deg,#2B1600 0%,#3F2204 100%);padding:30px 28px;">
        <div style="font-size:26px;font-weight:800;color:#FCF9F2;letter-spacing:-0.4px;">
          Cheetah<span style="color:#CFB37F;">Checkout</span>
        </div>
        <div style="display:inline-block;margin-top:10px;padding:4px 12px;border-radius:9999px;background:rgba(207,179,127,0.16);border:1px solid rgba(207,179,127,0.4);color:#CFB37F;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">
          Team Workspace Invitation
        </div>
      </div>

      <div style="padding:32px 28px;">
        <h2 style="margin:0 0 10px 0;font-size:22px;font-weight:800;color:#2B1600;">You're invited to ${storeName}</h2>
        <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:rgba(43,22,0,0.78);">
          Hi <strong>${inviteeName}</strong>,<br />
          <strong>${inviterName}</strong> invited you to join <strong>${storeName}</strong> on CheetahCheckout as <strong style="color:#A76F2E;">${role}</strong>.
        </p>

        <div style="text-align:center;margin:28px 0;">
          <a href="${inviteUrl}" style="display:inline-block;background:#2B1600;color:#CFB37F;text-decoration:none;font-weight:800;font-size:14px;padding:14px 28px;border-radius:12px;">
            Accept Invitation &amp; Open Cockpit →
          </a>
        </div>

        <div style="background:#FAF8F4;border-left:4px solid #CFB37F;padding:12px 16px;border-radius:0 10px 10px 0;font-size:12px;line-height:1.5;color:rgba(43,22,0,0.75);">
          This invitation link expires in <strong>7 days</strong>. If the button doesn't work, copy &amp; paste this URL:<br />
          <span style="word-break:break-all;color:#0284C7;">${inviteUrl}</span>
        </div>
      </div>

      <div style="background:#FAF8F4;border-top:1px solid rgba(43,22,0,0.08);padding:16px 28px;text-align:center;font-size:12px;color:rgba(43,22,0,0.55);">
        CheetahCheckout • Multi-Tenant 1-Click Checkout Cockpit
      </div>
    </div>
  </body>
  </html>`;

  try {
    const transporter = createTransporter();
    const fromAddress =
      process.env.MAIL_FROM ||
      process.env.EMAIL_FROM ||
      `"CheetahCheckout Team" <${process.env.SMTP_USER}>`;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `You're invited to ${storeName} on CheetahCheckout (${role})`,
      text: `Hi ${inviteeName}, ${inviterName} invited you to join ${storeName} on CheetahCheckout as ${role}. Accept your invite here: ${inviteUrl}`,
      html,
    });

    console.log(`[Team Invite Email Sent] id=${info.messageId} to=${maskEmail(toEmail)} role=${role}`);
    return { success: true, emailSent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Team Invite Email Failed] to=${maskEmail(toEmail)}:`, err.message);
    return { success: false, emailSent: false, reason: err.message };
  }
}

export async function sendAbandonedRecoveryEmail({
  toEmail,
  customerName = 'Shopper',
  storeName = 'CheetahCheckout Store',
  checkoutNumber = '',
  amountLabel = '',
  items = [],
  recoveryUrl = '',
  paymentLinkUrl = '',
}) {
  if (!isSmtpConfigured()) {
    console.warn(`[RECOVERY EMAIL SKIPPED - SMTP NOT CONFIGURED] To=${maskEmail(toEmail)}`);
    return { success: false, emailSent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  const itemRowsHtml = (items || [])
    .slice(0, 5)
    .map(
      (it) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid rgba(43,22,0,0.08);font-size:13px;color:#2B1600;">
          <strong>${it.title || 'Item'}</strong>
          ${it.variantTitle ? `<br/><span style="font-size:11px;color:rgba(43,22,0,0.55);">${it.variantTitle}</span>` : ''}
        </td>
        <td style="padding:8px 0;border-bottom:1px solid rgba(43,22,0,0.08);font-size:13px;text-align:right;color:#2B1600;">
          ×${it.quantity || 1}
        </td>
      </tr>`
    )
    .join('');

  const primaryCta = paymentLinkUrl || recoveryUrl;
  const primaryLabel = paymentLinkUrl ? 'Pay Instantly via Cashfree →' : 'Complete 1-Click Checkout →';

  const html = `
  <!DOCTYPE html>
  <html>
  <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
  <body style="margin:0;padding:24px;background-color:#FAF8F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2B1600;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid rgba(43,22,0,0.12);box-shadow:0 20px 45px rgba(43,22,0,0.10);">
      <div style="background:linear-gradient(135deg,#2B1600 0%,#3F2204 100%);padding:28px;">
        <div style="font-size:24px;font-weight:800;color:#FCF9F2;">
          ${storeName}
        </div>
        <div style="display:inline-block;margin-top:8px;padding:4px 12px;border-radius:9999px;background:rgba(207,179,127,0.16);border:1px solid rgba(207,179,127,0.4);color:#CFB37F;font-size:11px;font-weight:700;text-transform:uppercase;">
          Reserved Cart ${checkoutNumber || ''}
        </div>
      </div>

      <div style="padding:28px;">
        <h2 style="margin:0 0 10px 0;font-size:20px;font-weight:800;color:#2B1600;">Your cart is waiting, ${customerName}!</h2>
        <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:rgba(43,22,0,0.78);">
          Complete your checkout of <strong style="color:#2B1600;">${amountLabel}</strong> in one click before items sell out.
        </p>

        ${itemRowsHtml ? `<table style="width:100%;border-collapse:collapse;margin-bottom:20px;">${itemRowsHtml}</table>` : ''}

        <div style="text-align:center;margin:24px 0 14px 0;">
          <a href="${primaryCta}" style="display:inline-block;background:#2B1600;color:#CFB37F;text-decoration:none;font-weight:800;font-size:14px;padding:14px 26px;border-radius:12px;">
            ${primaryLabel}
          </a>
        </div>

        ${
          paymentLinkUrl && recoveryUrl
            ? `<div style="text-align:center;margin-bottom:18px;">
                <a href="${recoveryUrl}" style="font-size:12px;font-weight:700;color:#A76F2E;text-decoration:underline;">
                  Or reopen your pre-filled 1-Click Checkout Drawer →
                </a>
              </div>`
            : ''
        }
      </div>

      <div style="background:#FAF8F4;border-top:1px solid rgba(43,22,0,0.08);padding:14px 24px;text-align:center;font-size:11px;color:rgba(43,22,0,0.55);">
        Secured by CheetahCheckout &amp; Cashfree Payments
      </div>
    </div>
  </body>
  </html>`;

  try {
    const transporter = createTransporter();
    const fromAddress =
      process.env.MAIL_FROM ||
      process.env.EMAIL_FROM ||
      `"${storeName}" <${process.env.SMTP_USER}>`;

    const info = await transporter.sendMail({
      from: fromAddress,
      to: toEmail,
      subject: `Complete your ${amountLabel} order on ${storeName}`,
      text: `Hi ${customerName}, finish your ${amountLabel} order on ${storeName}: ${primaryCta}`,
      html,
    });
    console.log(`[Recovery Email Sent] id=${info.messageId} to=${maskEmail(toEmail)}`);
    return { success: true, emailSent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Recovery Email Failed] to=${maskEmail(toEmail)}:`, err.message);
    return { success: false, emailSent: false, reason: err.message };
  }
}
