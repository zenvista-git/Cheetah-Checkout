-- CheetahCheckout Relational Schema & Supabase Auth Integration
-- Run this in Supabase Dashboard -> SQL Editor -> New Query

-- 1. Create tables if starting fresh
CREATE TABLE IF NOT EXISTS public.cheetah_users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Merchant Admin',
  email TEXT UNIQUE NOT NULL,
  phone TEXT DEFAULT '',
  password_hash TEXT,
  google_id TEXT,
  avatar_url TEXT DEFAULT '',
  company_name TEXT DEFAULT '',
  store_domain TEXT DEFAULT '',
  plan TEXT DEFAULT 'STARTER',
  billing_cycle TEXT DEFAULT 'ANNUAL',
  role TEXT DEFAULT 'OWNER',
  is_verified BOOLEAN DEFAULT FALSE,
  two_factor_enabled BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cheetah_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL, -- 'signup_2fa' | 'login_2fa' | 'password_reset'
  otp_hash TEXT NOT NULL,
  attempts INTEGER DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Ensure user_id column exists if cheetah_otps was created earlier
ALTER TABLE public.cheetah_otps
  ADD COLUMN IF NOT EXISTS user_id UUID;

-- 3. Align any existing rows with auth.users by email before enforcing foreign keys
UPDATE public.cheetah_users u
SET id = a.id
FROM auth.users a
WHERE lower(a.email) = lower(u.email)
  AND u.id <> a.id;

UPDATE public.cheetah_otps o
SET user_id = u.id
FROM public.cheetah_users u
WHERE lower(o.email) = lower(u.email)
  AND o.user_id IS DISTINCT FROM u.id;

DELETE FROM public.cheetah_otps
WHERE user_id IS NULL
   OR user_id NOT IN (SELECT id FROM public.cheetah_users);

DELETE FROM public.cheetah_users
WHERE id NOT IN (SELECT id FROM auth.users);

-- 4. Foreign Key Relationships:
--    auth.users(id) <--- 1:1 ---> public.cheetah_users(id) <--- 1:N ---> public.cheetah_otps(user_id)
ALTER TABLE public.cheetah_users
  DROP CONSTRAINT IF EXISTS fk_cheetah_users_auth;

ALTER TABLE public.cheetah_users
  ADD CONSTRAINT fk_cheetah_users_auth
  FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.cheetah_otps
  DROP CONSTRAINT IF EXISTS fk_cheetah_otps_user;

ALTER TABLE public.cheetah_otps
  ADD CONSTRAINT fk_cheetah_otps_user
  FOREIGN KEY (user_id) REFERENCES public.cheetah_users(id) ON DELETE CASCADE;

-- 5. Indexes
CREATE INDEX IF NOT EXISTS idx_cheetah_users_email ON public.cheetah_users (email);
CREATE INDEX IF NOT EXISTS idx_cheetah_otps_user_id ON public.cheetah_otps (user_id);
CREATE INDEX IF NOT EXISTS idx_cheetah_otps_lookup ON public.cheetah_otps (email, purpose, consumed);

-- 6. Auto-create profile row if user is added directly via Supabase Auth Dashboard
CREATE OR REPLACE FUNCTION public.handle_new_cheetah_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.cheetah_users (
    id,
    name,
    email,
    phone,
    is_verified,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(COALESCE(NEW.email, 'admin'), '@', 1)),
    lower(COALESCE(NEW.email, '')),
    COALESCE(NEW.phone, NEW.raw_user_meta_data->>'phone', ''),
    (NEW.email_confirmed_at IS NOT NULL),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_cheetah ON auth.users;
CREATE TRIGGER on_auth_user_created_cheetah
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_cheetah_auth_user();
