-- ============================================================================
-- CheetahCheckout Multi-Tenant Shopify SaaS Schema (Clean Reset + Final DB)
-- ============================================================================
-- KYA KARTA HAI YEH SCRIPT:
-- 1. Purane saare extra/demo tables (Orders, Order Items, Coupons, Shoppers,
--    Addresses, Lookup tables) DROP karta hai — kyunki live data Shopify se aayega.
-- 2. Auth tables (cheetah_users, cheetah_otps) ko SAFE rakhta hai (no data loss).
-- 3. Sirf 7 clean, accurate Shopify-SaaS tables create karta hai.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PART 1: DROP OLD EXTRA / DEMO TABLES (Auth tables cheetah_users & cheetah_otps untouched)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS public.order_timeline_events CASCADE;
DROP TABLE IF EXISTS public.order_attribution CASCADE;
DROP TABLE IF EXISTS public.order_addresses CASCADE;
DROP TABLE IF EXISTS public.order_items CASCADE;
DROP TABLE IF EXISTS public.order_coupons CASCADE;
DROP TABLE IF EXISTS public.payment_transactions CASCADE;
DROP TABLE IF EXISTS public.orders CASCADE;
DROP TABLE IF EXISTS public.coupons CASCADE;
DROP TABLE IF EXISTS public.checkout_funnel_events CASCADE;
DROP TABLE IF EXISTS public.checkout_sessions CASCADE;
DROP TABLE IF EXISTS public.store_gateways CASCADE;
DROP TABLE IF EXISTS public.shoppers CASCADE;
DROP TABLE IF EXISTS public.stores CASCADE;
DROP TABLE IF EXISTS public.payment_gateways CASCADE;
DROP TABLE IF EXISTS public.payment_methods CASCADE;
DROP TABLE IF EXISTS public.sales_channels CASCADE;
DROP TABLE IF EXISTS public.funnel_stages CASCADE;

-- Drop new tables too if re-running this script cleanly
DROP TABLE IF EXISTS public.payment_transactions CASCADE;
DROP TABLE IF EXISTS public.store_billing_ledger CASCADE;
DROP TABLE IF EXISTS public.store_logs CASCADE;
DROP TABLE IF EXISTS public.store_team_members CASCADE;
DROP TABLE IF EXISTS public.store_api_keys CASCADE;
DROP TABLE IF EXISTS public.store_module_configs CASCADE;

-- Helper trigger for updated_at columns
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- PART 2: ACCURATE SHOPIFY-FIRST MULTI-TENANT TABLES (7 Core Tables)
-- ----------------------------------------------------------------------------

-- 1. STORES: Har signed-in merchant user ke connected Shopify store & tokens
CREATE TABLE public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.cheetah_users(id) ON DELETE CASCADE,
  store_name TEXT NOT NULL DEFAULT 'My Shopify Store',
  shopify_domain TEXT NOT NULL DEFAULT '',
  custom_domain TEXT NOT NULL DEFAULT '',
  shopify_connected BOOLEAN NOT NULL DEFAULT FALSE,
  shopify_access_token_enc TEXT NOT NULL DEFAULT '',
  shopify_storefront_token_enc TEXT NOT NULL DEFAULT '',
  shopify_scopes TEXT NOT NULL DEFAULT '',
  shopify_connected_at TIMESTAMPTZ,
  origin_state TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'INR',
  taxes_included BOOLEAN NOT NULL DEFAULT TRUE,
  tax_on_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  plan_tier TEXT NOT NULL DEFAULT 'TIER_1',
  credits_balance_inr NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 2. STORE MODULE CONFIGS: Sirf CheetahCheckout-only settings (jo Shopify mein nahi hoti)
--    Modules: customization, rto_suite, payment_gateways, payment_offers,
--    upsell_rules, shipping_rules, coupon_overrides, tax_overrides, business_details, integrations
CREATE TABLE public.store_module_configs (
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  module_key TEXT NOT NULL CHECK (
    module_key IN (
      'customization',
      'rto_suite',
      'payment_gateways',
      'payment_offers',
      'upsell_rules',
      'shipping_rules',
      'coupon_overrides',
      'tax_overrides',
      'business_details',
      'integrations'
    )
  ),
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, module_key)
);

CREATE TRIGGER trg_store_module_configs_updated_at
  BEFORE UPDATE ON public.store_module_configs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3. CHECKOUT SESSIONS: 1-Click Checkout Funnel, OTP Abandoned Carts & PG Latency Telemetry
CREATE TABLE public.checkout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shopify_checkout_token TEXT NOT NULL DEFAULT '',
  shopify_order_id TEXT NOT NULL DEFAULT '',
  shopify_order_number TEXT NOT NULL DEFAULT '',
  shopper_phone TEXT NOT NULL DEFAULT '',
  shopper_email TEXT NOT NULL DEFAULT '',
  shopper_name TEXT NOT NULL DEFAULT '',
  cart_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  cart_total_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  coupon_code TEXT NOT NULL DEFAULT '',
  discount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT '',
  payment_gateway TEXT NOT NULL DEFAULT '',
  gateway_order_id TEXT NOT NULL DEFAULT '',
  gateway_payment_id TEXT NOT NULL DEFAULT '',
  payment_session_id TEXT NOT NULL DEFAULT '',
  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  cashfree_payment_link_id TEXT NOT NULL DEFAULT '',
  cashfree_payment_link_url TEXT NOT NULL DEFAULT '',
  recovery_token TEXT NOT NULL DEFAULT '',
  recovery_channel TEXT NOT NULL DEFAULT '',
  recovery_sent_at TIMESTAMPTZ,
  recovered_at TIMESTAMPTZ,
  failure_reason TEXT NOT NULL DEFAULT '',
  auth_latency_ms INTEGER NOT NULL DEFAULT 0,
  funnel_stage TEXT NOT NULL DEFAULT 'started' CHECK (
    funnel_stage IN ('started', 'login', 'address', 'payment', 'purchased')
  ),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'ABANDONED', 'CONVERTED', 'FAILED', 'RECOVERED')
  ),
  utm_source TEXT NOT NULL DEFAULT 'direct',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_checkout_sessions_updated_at
  BEFORE UPDATE ON public.checkout_sessions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4. STORE API KEYS: Settings -> API Keys tab
CREATE TABLE public.store_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. STORE TEAM MEMBERS: Settings -> Users & Permissions tab
CREATE TABLE public.store_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.cheetah_users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'VIEWER' CHECK (
    role IN ('OWNER', 'ADMIN', 'OPERATIONS', 'FINANCE', 'VIEWER')
  ),
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'INVITED', 'DISABLED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, email)
);

-- 6. STORE LOGS: Settings -> Activity Logs & Webhook Logs tabs
CREATE TABLE public.store_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  log_type TEXT NOT NULL CHECK (log_type IN ('activity', 'webhook')),
  event_name TEXT NOT NULL,
  actor_email TEXT NOT NULL DEFAULT 'system',
  status_code INTEGER NOT NULL DEFAULT 200,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. STORE BILLING LEDGER: Settings -> Billing & Usage tab
CREATE TABLE public.store_billing_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (
    entry_type IN ('CREDIT_TOPUP', 'DAILY_USAGE', 'FEE_DEDUCTION', 'ADJUSTMENT')
  ),
  orders_count INTEGER NOT NULL DEFAULT 0,
  gmv_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  amount_inr NUMERIC(12,2) NOT NULL,
  balance_after_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. PAYMENT TRANSACTIONS: Multi-Tenant PG Orders, Webhooks & Abandoned Payment Links
CREATE TABLE public.payment_transactions (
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

CREATE TRIGGER trg_payment_transactions_updated_at
  BEFORE UPDATE ON public.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- PART 3: PERFORMANCE INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX idx_stores_owner ON public.stores (owner_user_id);
CREATE INDEX idx_stores_shopify_domain ON public.stores (shopify_domain) WHERE shopify_domain <> '';
CREATE INDEX idx_checkout_sessions_store_created ON public.checkout_sessions (store_id, created_at DESC);
CREATE INDEX idx_checkout_sessions_status ON public.checkout_sessions (store_id, status);
CREATE INDEX idx_store_logs_lookup ON public.store_logs (store_id, log_type, created_at DESC);
CREATE INDEX idx_store_billing_lookup ON public.store_billing_ledger (store_id, created_at DESC);
CREATE INDEX idx_payment_transactions_store_created ON public.payment_transactions (store_id, created_at DESC);
CREATE INDEX idx_payment_transactions_gateway_order ON public.payment_transactions (gateway_order_id);
CREATE INDEX idx_payment_transactions_payment_link ON public.payment_transactions (payment_link_id) WHERE payment_link_id <> '';

-- ----------------------------------------------------------------------------
-- PART 4: SUPABASE ROLE GRANTS (Fixes 42501 permission denied for service_role)
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, service_role;
