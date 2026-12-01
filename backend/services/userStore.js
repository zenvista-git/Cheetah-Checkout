import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { supabase, isSupabaseConfigured, hasServiceRoleKey } from '../config/supabase.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const FALLBACK_FILE = path.join(DATA_DIR, 'local_auth_store.json');

function ensureFallbackStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(FALLBACK_FILE)) {
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify({ users: [], otps: [] }, null, 2));
  }
  try {
    return JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
  } catch {
    return { users: [], otps: [] };
  }
}

function saveFallbackStore(store) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(FALLBACK_FILE, JSON.stringify(store, null, 2));
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function toE164Phone(phone) {
  const digitsOnly = String(phone || '').replace(/[^\d+]/g, '');
  if (digitsOnly.startsWith('+')) return digitsOnly;
  if (digitsOnly.length === 10) return `+91${digitsOnly}`;
  if (digitsOnly.length >= 11) return `+${digitsOnly}`;
  return '';
}

function shouldFallbackFromSupabaseError(error) {
  if (!error) return false;
  const msg = String(error.message || error.details || '').toLowerCase();
  return (
    msg.includes('relation') ||
    msg.includes('does not exist') ||
    msg.includes('schema cache') ||
    msg.includes('fetch failed') ||
    msg.includes('invalid api key')
  );
}

export async function findUserByEmail(email) {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('cheetah_users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (!error) return data || null;
    if (!shouldFallbackFromSupabaseError(error)) {
      throw new Error(error.message);
    }
    console.warn('[userStore] Supabase query fallback:', error.message);
  }

  const store = ensureFallbackStore();
  return store.users.find((u) => u.email === cleanEmail) || null;
}

export async function findUserById(id) {
  if (!id) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('cheetah_users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!error) return data || null;
    if (!shouldFallbackFromSupabaseError(error)) {
      throw new Error(error.message);
    }
  }

  const store = ensureFallbackStore();
  return store.users.find((u) => u.id === id) || null;
}

async function ensureAuthUserRecord(userInput, rawPassword = null) {
  if (!hasServiceRoleKey || !supabase || !userInput?.email) return null;

  const cleanEmail = normalizeEmail(userInput.email);
  const metadata = {
    full_name: userInput.name || 'Merchant Admin',
    name: userInput.name || 'Merchant Admin',
    phone: userInput.phone || '',
    plan: userInput.plan || 'STARTER',
    store_domain: userInput.store_domain || '',
  };

  try {
    const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listErr) {
      console.warn('[userStore] auth.admin.listUsers warning:', listErr.message);
      return null;
    }

    const existingAuthUser = (listData?.users || []).find(
      (u) => normalizeEmail(u.email) === cleanEmail
    );

    if (existingAuthUser) {
      const { data: updData, error: updErr } = await supabase.auth.admin.updateUserById(
        existingAuthUser.id,
        {
          ...(userInput.is_verified !== undefined
            ? { email_confirm: Boolean(userInput.is_verified) }
            : {}),
          user_metadata: { ...(existingAuthUser.user_metadata || {}), ...metadata },
          ...(rawPassword ? { password: rawPassword } : {}),
        }
      );
      if (updErr) {
        console.warn('[userStore] auth.admin.updateUserById warning:', updErr.message);
      }
      return updData?.user || existingAuthUser;
    }

    const e164Phone = toE164Phone(userInput.phone);
    let { data: createdData, error: crtErr } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      email_confirm: Boolean(userInput.is_verified),
      ...(rawPassword ? { password: rawPassword } : {}),
      ...(e164Phone ? { phone: e164Phone, phone_confirm: Boolean(userInput.is_verified) } : {}),
      user_metadata: metadata,
    });

    if (crtErr && e164Phone) {
      const retry = await supabase.auth.admin.createUser({
        email: cleanEmail,
        email_confirm: Boolean(userInput.is_verified),
        ...(rawPassword ? { password: rawPassword } : {}),
        user_metadata: metadata,
      });
      createdData = retry.data;
      crtErr = retry.error;
    }

    if (crtErr) {
      console.warn('[userStore] auth.admin.createUser warning:', crtErr.message);
      return null;
    }
    return createdData?.user || null;
  } catch (err) {
    console.warn('[userStore] ensureAuthUserRecord warning:', err.message);
    return null;
  }
}

export async function syncToSupabaseAuth(userRecord, rawPassword = null) {
  return ensureAuthUserRecord(userRecord, rawPassword);
}

export async function upsertUser(userInput, rawPassword = null) {
  const cleanEmail = normalizeEmail(userInput.email);
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    const authUser = await ensureAuthUserRecord(userInput, rawPassword);
    const existing = await findUserByEmail(cleanEmail);

    if (existing) {
      const updates = {
        ...userInput,
        email: cleanEmail,
        updated_at: now,
      };
      const { data, error } = await supabase
        .from('cheetah_users')
        .update(updates)
        .eq('id', existing.id)
        .select('*')
        .single();

      if (!error) return data;
      if (!shouldFallbackFromSupabaseError(error)) {
        throw new Error(error.message);
      }
    } else {
      const record = {
        id: authUser?.id || crypto.randomUUID(),
        name: userInput.name || 'Merchant Admin',
        email: cleanEmail,
        phone: userInput.phone || '',
        password_hash: userInput.password_hash || null,
        google_id: userInput.google_id || null,
        avatar_url: userInput.avatar_url || '',
        company_name: userInput.company_name || '',
        store_domain: userInput.store_domain || '',
        plan: userInput.plan || 'STARTER',
        billing_cycle: userInput.billing_cycle || 'ANNUAL',
        role: userInput.role || 'OWNER',
        is_verified: Boolean(userInput.is_verified),
        two_factor_enabled: userInput.two_factor_enabled ?? true,
        last_login: userInput.last_login || null,
        created_at: now,
        updated_at: now,
      };

      const { data, error } = await supabase
        .from('cheetah_users')
        .upsert(record, { onConflict: 'id' })
        .select('*')
        .single();

      if (!error) return data;
      if (!shouldFallbackFromSupabaseError(error)) {
        throw new Error(error.message);
      }
    }
  }

  const store = ensureFallbackStore();
  const idx = store.users.findIndex((u) => u.email === cleanEmail);
  if (idx >= 0) {
    store.users[idx] = {
      ...store.users[idx],
      ...userInput,
      email: cleanEmail,
      updated_at: now,
    };
    saveFallbackStore(store);
    return store.users[idx];
  }

  const created = {
    id: crypto.randomUUID(),
    name: userInput.name || 'Merchant Admin',
    email: cleanEmail,
    phone: userInput.phone || '',
    password_hash: userInput.password_hash || null,
    google_id: userInput.google_id || null,
    avatar_url: userInput.avatar_url || '',
    company_name: userInput.company_name || '',
    store_domain: userInput.store_domain || '',
    plan: userInput.plan || 'STARTER',
    billing_cycle: userInput.billing_cycle || 'ANNUAL',
    role: userInput.role || 'OWNER',
    is_verified: Boolean(userInput.is_verified),
    two_factor_enabled: userInput.two_factor_enabled ?? true,
    last_login: userInput.last_login || null,
    created_at: now,
    updated_at: now,
  };
  store.users.push(created);
  saveFallbackStore(store);
  return created;
}

export async function createOtpRecord({ userId = null, email, purpose, otpHash, expiresAt }) {
  const cleanEmail = normalizeEmail(email);
  const now = new Date().toISOString();

  if (isSupabaseConfigured && supabase) {
    let resolvedUserId = userId;
    if (!resolvedUserId) {
      const user = await findUserByEmail(cleanEmail);
      resolvedUserId = user?.id || null;
    }

    await supabase
      .from('cheetah_otps')
      .update({ consumed: true })
      .eq('email', cleanEmail)
      .eq('purpose', purpose)
      .eq('consumed', false);

    const payloadWithUserId = {
      id: crypto.randomUUID(),
      ...(resolvedUserId ? { user_id: resolvedUserId } : {}),
      email: cleanEmail,
      purpose,
      otp_hash: otpHash,
      attempts: 0,
      expires_at: expiresAt,
      consumed: false,
      created_at: now,
    };

    let { data, error } = await supabase
      .from('cheetah_otps')
      .insert(payloadWithUserId)
      .select('*')
      .single();

    if (error && String(error.message || '').toLowerCase().includes('user_id')) {
      const { user_id, ...legacyPayload } = payloadWithUserId;
      const retry = await supabase
        .from('cheetah_otps')
        .insert(legacyPayload)
        .select('*')
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (!error) return data;
    if (!shouldFallbackFromSupabaseError(error)) {
      throw new Error(error.message);
    }
  }

  const store = ensureFallbackStore();
  store.otps = store.otps.map((item) =>
    item.email === cleanEmail && item.purpose === purpose && !item.consumed
      ? { ...item, consumed: true }
      : item
  );
  const record = {
    id: crypto.randomUUID(),
    user_id: userId,
    email: cleanEmail,
    purpose,
    otp_hash: otpHash,
    attempts: 0,
    expires_at: expiresAt,
    consumed: false,
    created_at: now,
  };
  store.otps.push(record);
  saveFallbackStore(store);
  return record;
}

export async function getLatestOtpRecord(email, purpose) {
  const cleanEmail = normalizeEmail(email);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('cheetah_otps')
      .select('*')
      .eq('email', cleanEmail)
      .eq('purpose', purpose)
      .eq('consumed', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error) return data || null;
    if (!shouldFallbackFromSupabaseError(error)) {
      throw new Error(error.message);
    }
  }

  const store = ensureFallbackStore();
  const matching = store.otps.filter(
    (item) => item.email === cleanEmail && item.purpose === purpose && !item.consumed
  );
  return matching.length ? matching[matching.length - 1] : null;
}

export async function updateOtpRecord(id, updates) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('cheetah_otps')
      .update(updates)
      .eq('id', id);

    if (!error) return;
    if (!shouldFallbackFromSupabaseError(error)) {
      throw new Error(error.message);
    }
  }

  const store = ensureFallbackStore();
  store.otps = store.otps.map((item) => (item.id === id ? { ...item, ...updates } : item));
  saveFallbackStore(store);
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}
