-- ============================================================================
-- CheetahCheckout Modular 4NF Extension: Order Details, Items, Addresses,
-- UTM Attribution & Order Timeline Events
--
-- Run AFTER supabase_4nf_dashboard.sql in Supabase Dashboard -> SQL Editor.
-- Designed so each order sub-domain is isolated & easy to ALTER independently.
-- ============================================================================

-- 1. Extend public.orders with Tax, Shipping & Fulfillment summary columns
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_status TEXT NOT NULL DEFAULT 'Unfulfilled',
  ADD COLUMN IF NOT EXISTS shipping_method TEXT NOT NULL DEFAULT 'Standard',
  ADD COLUMN IF NOT EXISTS shipping_fee_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_label TEXT NOT NULL DEFAULT 'IGST 18%',
  ADD COLUMN IF NOT EXISTS tax_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'INR';

-- Optional: Allow 'Paid' as an order_status alongside 'Settled' & 'RTO Shielded'
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_order_status_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_order_status_check
  CHECK (order_status IN ('Paid', 'Settled', 'RTO Shielded', 'Pending', 'Cancelled', 'Refunded'));

-- 2. Extend public.payment_transactions with Gateway Reference ID (e.g. CFREORD5...)
ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS gateway_tx_ref TEXT DEFAULT '';

-- 3. Order Line Items Table (4NF: snapshot of purchased product, variant & photo)
--    Stored at checkout time so future catalog edits never mutate past orders.
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  shopify_product_id TEXT,
  shopify_variant_id TEXT,
  sku TEXT DEFAULT '',
  product_title TEXT NOT NULL,
  variant_title TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  unit_price_inr NUMERIC(12,2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  line_total_inr NUMERIC(12,2) NOT NULL,
  fulfillment_status TEXT NOT NULL DEFAULT 'Unfulfilled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Order Addresses Table (4NF: eliminates repeating shipping/billing cols in orders)
CREATE TABLE IF NOT EXISTS public.order_addresses (
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  address_type TEXT NOT NULL CHECK (address_type IN ('shipping', 'billing')),
  same_as_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  full_name TEXT NOT NULL,
  address_line1 TEXT NOT NULL,
  address_line2 TEXT DEFAULT '',
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'India',
  PRIMARY KEY (order_id, address_type)
);

-- 5. Order Attribution / Additional Details (4NF 1:1 UTM & Landing Page facts)
CREATE TABLE IF NOT EXISTS public.order_attribution (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  landing_page TEXT DEFAULT '/',
  orig_referrer TEXT DEFAULT 'direct',
  utm_source TEXT DEFAULT '',
  utm_medium TEXT DEFAULT '',
  utm_campaign TEXT DEFAULT '',
  utm_content TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Order Timeline & Staff Comments Table (4NF 1:N append-only audit log)
CREATE TABLE IF NOT EXISTS public.order_timeline_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('system', 'comment')),
  author_initials TEXT DEFAULT 'SYS',
  author_name TEXT DEFAULT 'System',
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast Order Details lookup
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_order_timeline_order ON public.order_timeline_events (order_id, created_at DESC);
