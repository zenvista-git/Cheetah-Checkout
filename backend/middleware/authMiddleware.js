import jwt from 'jsonwebtoken';
import { findUserById, sanitizeUser } from '../services/userStore.js';

export function getJwtSecret() {
  return process.env.JWT_SECRET || 'cheetahcheckout_dev_secret_change_in_env';
}

export function parseCookies(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rest] = part.split('=');
    const key = rawKey?.trim();
    if (!key) continue;
    cookies[key] = decodeURIComponent(rest.join('=').trim());
  }
  return cookies;
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    let token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token && req.headers.cookie) {
      const cookies = parseCookies(req.headers.cookie);
      token = cookies.cheetah_admin_sid || '';
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
    }

    const decoded = jwt.verify(token, getJwtSecret());
    if (decoded.tokenType && decoded.tokenType !== 'session') {
      return res.status(401).json({ success: false, message: 'Invalid session token.' });
    }

    const user = await findUserById(decoded.userId);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account no longer exists.' });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: err.name === 'TokenExpiredError' ? 'Session expired. Please sign in again.' : 'Invalid session token.',
    });
  }
}
