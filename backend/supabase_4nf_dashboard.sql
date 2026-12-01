-- ============================================================================
-- CheetahCheckout 4NF (Fourth Normal Form) Relational Dashboard Schema
-- Compatible with PostgreSQL / Supabase
--
-- Normalization guarantees:
--   1NF: Atomic columns, explicit primary keys, no repeating arrays.
--   2NF: Full functional dependency on entire primary key.
--   3NF: Zero transitive dependencies (channels, gateways, methods, stages,
--        and shoppers are separated into independent master/entity tables).
--   BCNF & 4NF: Zero non-trivial multi-valued dependencies (MVDs):
--        - Store <-> Gateway routing separated into store_gateways(store_id, gateway_id)
--        - Session <-> Funnel Stage events separated into checkout_funnel_events(session_id, stage_id)
--        - Order <-> Coupon usage separated into order_coupons(order_id, coupon_id)
-- ============================================================================

-- 1. Lookup / Master Entities (3NF / 4NF)
CREATE TABLE IF NOT EXISTS public.sales_channels (
  id SMALLINT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  brand_color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id SMALLINT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  brand_color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id SMALLINT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  uptime_pct NUMERIC(5,2) NOT NULL DEFAULT 99.95
);

CREATE TABLE IF NOT EXISTS public.funnel_stages (
  id SMALLINT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  label TEXT NOT NULL,
  step_order SMALLINT UNIQUE NOT NULL
);

-- Seed Lookup Master Rows Idempotently
INSERT INTO public.sales_channels (id, code, display_name, brand_color) VALUES
  (1, 'facebook', 'Facebook', '#1877F2'),
  (2, 'google', 'Google', '#EA4335'),
  (3, 'instagram', 'Instagram', '#E1306C'),
  (4, 'youtube', 'YouTube', '#FF0000'),
  (5, 'direct', 'Direct Store', '#2B1600')
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  brand_color = EXCLUDED.brand_color;

INSERT INTO public.payment_methods (id, code, display_name, brand_color) VALUES
  (1, 'upi', 'UPI', '#10B981'),
  (2, 'card', 'Card', '#2563EB'),
  (3, 'net_banking', 'Net Banking', '#F59E0B'),
  (4, 'cod', 'Partial COD', '#A76F2E')
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  brand_color = EXCLUDED.brand_color;

INSERT INTO public.payment_gateways (id, code, display_name, uptime_pct) VALUES
  (1, 'razorpay', 'Razorpay Smart UPI', 99.98),
  (2, 'cashfree', 'Cashfree Auto-Route', 99.94),
  (3, 'phonepe', 'PhonePe Switch PG', 99.91)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  uptime_pct = EXCLUDED.uptime_pct;

INSERT INTO public.funnel_stages (id, code, label, step_order) VALUES
  (1, 'checkout', 'Checkout', 1),
  (2, 'login', 'Login', 2),
  (3, 'address', 'Address', 3),
  (4, 'payment', 'Payment', 4),
  (5, 'processing', 'Processing', 5),
  (6, 'orders', 'Orders', 6)
ON CONFLICT (id) DO UPDATE SET
  label = EXCLUDED.label,
  step_order = EXCLUDED.step_order;

-- 2. Stores Entity (1:N from cheetah_users)
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.cheetah_users(id) ON DELETE CASCADE,
  store_name TEXT NOT NULL,
  store_domain TEXT UNIQUE NOT NULL,
  available_credits_inr NUMERIC(12,2) NOT NULL DEFAULT 3191.38,
  avg_auth_latency_ms INTEGER NOT NULL DEFAULT 180,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Store <-> Payment Gateways M:N Junction (4NF: eliminates Store ->> Gateway MVD)
CREATE TABLE IF NOT EXISTS public.store_gateways (
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  gateway_id SMALLINT NOT NULL REFERENCES public.payment_gateways(id) ON DELETE RESTRICT,
  traffic_share_pct NUMERIC(5,2) NOT NULL CHECK (traffic_share_pct >= 0 AND traffic_share_pct <= 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (store_id, gateway_id)
);

-- 4. Shoppers Entity (Normalized Customer Identity)
CREATE TABLE IF NOT EXISTS public.shoppers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Checkout Sessions (Tracks Funnel Starts, Duration & Abandoned Checkouts)
CREATE TABLE IF NOT EXISTS public.checkout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  shopper_id UUID REFERENCES public.shoppers(id) ON DELETE SET NULL,
  channel_id SMALLINT NOT NULL REFERENCES public.sales_channels(id) ON DELETE RESTRICT,
  cart_amount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 180,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'COMPLETED', 'ABANDONED')),
  drop_stage_id SMALLINT REFERENCES public.funnel_stages(id) ON DELETE SET NULL,
  recovery_status TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Session <-> Funnel Stages Junction (4NF: one atomic fact per stage reached)
CREATE TABLE IF NOT EXISTS public.checkout_funnel_events (
  session_id UUID NOT NULL REFERENCES public.checkout_sessions(id) ON DELETE CASCADE,
  stage_id SMALLINT NOT NULL REFERENCES public.funnel_stages(id) ON DELETE RESTRICT,
  reached_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (session_id, stage_id)
);

-- 7. Coupons Entity (Store-scoped Discount Rules)
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  offer_label TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('PERCENT', 'FLAT')),
  discount_value NUMERIC(10,2) NOT NULL,
  uplift_label TEXT DEFAULT '+15% Conversion',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, code)
);

-- 8. Orders Entity (1:1 to completed checkout_session)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  session_id UUID UNIQUE NOT NULL REFERENCES public.checkout_sessions(id) ON DELETE CASCADE,
  shopper_id UUID REFERENCES public.shoppers(id) ON DELETE SET NULL,
  order_number TEXT NOT NULL,
  subtotal_inr NUMERIC(12,2) NOT NULL,
  discount_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_amount_inr NUMERIC(12,2) NOT NULL,
  order_status TEXT NOT NULL CHECK (order_status IN ('Settled', 'RTO Shielded', 'Pending', 'Cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (store_id, order_number)
);

-- 9. Order <-> Coupon Junction (4NF: eliminates Order ->> Coupon MVD)
CREATE TABLE IF NOT EXISTS public.order_coupons (
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  discount_applied_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (order_id, coupon_id)
);

-- 10. Payment Transactions Entity (Separated from Orders for Multi-attempt / PG Routing)
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method_id SMALLINT NOT NULL REFERENCES public.payment_methods(id) ON DELETE RESTRICT,
  gateway_id SMALLINT NOT NULL REFERENCES public.payment_gateways(id) ON DELETE RESTRICT,
  provider_detail TEXT NOT NULL,
  amount_inr NUMERIC(12,2) NOT NULL,
  auth_latency_ms INTEGER NOT NULL DEFAULT 180,
  tx_status TEXT NOT NULL CHECK (tx_status IN ('SUCCESS', 'FAILED', 'REFUNDED')),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes for Time-Series & Dashboard Aggregations
CREATE INDEX IF NOT EXISTS idx_stores_owner ON public.stores (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_store_started ON public.checkout_sessions (store_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_funnel_stage ON public.checkout_funnel_events (stage_id, session_id);
CREATE INDEX IF NOT EXISTS idx_orders_store_created ON public.orders (store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_order ON public.payment_transactions (order_id, method_id);
