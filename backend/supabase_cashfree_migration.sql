-- ============================================================================
-- CheetahCheckout Cashfree Payment Gateway + Abandoned Recovery Migration
-- Safe to run on an existing Supabase database (preserves all existing data)
-- ============================================================================

-- 1. Ensure touch_updated_at trigger helper exists
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Extend public.checkout_sessions for Cashfree sessions & abandoned recovery
ALTER TABLE public.checkout_sessions
  ADD COLUMN IF NOT EXISTS shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_session_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cashfree_payment_link_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cashfree_payment_link_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recovery_token TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recovery_channel TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recovery_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS recovered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS failure_reason TEXT NOT NULL DEFAULT '';

ALTER TABLE public.checkout_sessions
  DROP CONSTRAINT IF EXISTS checkout_sessions_status_check;

ALTER TABLE public.checkout_sessions
  ADD CONSTRAINT checkout_sessions_status_check
  CHECK (status IN ('ACTIVE', 'ABANDONED', 'CONVERTED', 'FAILED', 'RECOVERED'));

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_gateway_order
  ON public.checkout_sessions (gateway_order_id)
  WHERE gateway_order_id <> '';

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_recovery_token
  ON public.checkout_sessions (recovery_token)
  WHERE recovery_token <> '';

-- 3. Multi-Tenant Payment Transactions Ledger (Cashfree / Razorpay / PhonePe / COD)
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.checkout_sessions(id) ON DELETE SET NULL,
  abandoned_checkout_id TEXT NOT NULL DEFAULT '',
  gateway TEXT NOT NULL DEFAULT 'cashfree',
  environment TEXT NOT NULL DEFAULT 'SANDBOX' CHECK (environment IN ('SANDBOX', 'PRODUCTION')),
  gateway_order_id TEXT NOT NULL,
  payment_session_id TEXT NOT NULL DEFAULT '',
  gateway_payment_id TEXT NOT NULL DEFAULT '',
  payment_link_id TEXT NOT NULL DEFAULT '',
  payment_link_url TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT '',
  amount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'CREATED' CHECK (
    status IN ('CREATED', 'PENDING', 'PAID', 'FAILED', 'USER_DROPPED', 'REFUNDED')
  ),
  failure_reason TEXT NOT NULL DEFAULT '',
  shopify_order_id TEXT NOT NULL DEFAULT '',
  shopify_order_number TEXT NOT NULL DEFAULT '',
  customer_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  cart_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_webhook_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  webhook_verified BOOLEAN NOT NULL DEFAULT FALSE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, gateway_order_id)
);

DROP TRIGGER IF EXISTS trg_payment_transactions_updated_at ON public.payment_transactions;
CREATE TRIGGER trg_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS idx_payment_transactions_store_created
  ON public.payment_transactions (store_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_gateway_order
  ON public.payment_transactions (gateway_order_id);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_payment_link
  ON public.payment_transactions (payment_link_id)
  WHERE payment_link_id <> '';

CREATE INDEX IF NOT EXISTS idx_payment_transactions_abandoned
  ON public.payment_transactions (store_id, abandoned_checkout_id)
  WHERE abandoned_checkout_id <> '';

-- 4. Supabase Grants
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON TABLE public.payment_transactions TO postgres, service_role;
GRANT ALL ON TABLE public.checkout_sessions TO postgres, service_role;
