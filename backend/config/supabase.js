import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

function isRealValue(val) {
  const s = String(val || '').trim();
  return Boolean(s) && !s.startsWith('your_supabase_') && !s.startsWith('your_');
}

const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

const activeKey = isRealValue(serviceRoleKey)
  ? serviceRoleKey
  : isRealValue(anonKey)
  ? anonKey
  : '';

export const isSupabaseConfigured = Boolean(
  isRealValue(supabaseUrl) && supabaseUrl.startsWith('http') && activeKey
);

export const hasServiceRoleKey = Boolean(
  isRealValue(supabaseUrl) && isRealValue(serviceRoleKey)
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, activeKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;
