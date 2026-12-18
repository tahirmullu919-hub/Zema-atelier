-- =============================================================================
-- Zema Atelier — Production PostgreSQL Schema, RLS Policies & Storage Buckets
-- Tables: users, seller_profiles, products, orders, custom_measurements,
--         payments, payouts, agency_settings
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Agency Global Settings (Commission %)
CREATE TABLE IF NOT EXISTS public.agency_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  global_commission_rate NUMERIC(4,2) NOT NULL DEFAULT 10.00 CHECK (global_commission_rate BETWEEN 1 AND 30),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.agency_settings (id, global_commission_rate)
VALUES (1, 10.00)
ON CONFLICT (id) DO NOTHING;

-- 2. Users (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'seller', 'admin')),
  full_name VARCHAR(120) NOT NULL,
  phone_e164 VARCHAR(20) UNIQUE,
  email VARCHAR(160) UNIQUE,
  preferred_lang VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'am')),
  saved_addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Seller Profiles (Boutiques & Tailors)
CREATE TABLE IF NOT EXISTS public.seller_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  shop_name VARCHAR(140) NOT NULL,
  shop_name_am VARCHAR(140),
  city VARCHAR(60) NOT NULL DEFAULT 'Addis Ababa',
  sub_city VARCHAR(100),
  specialty VARCHAR(160),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  completed_orders INTEGER NOT NULL DEFAULT 0,
  payout_bank VARCHAR(80) NOT NULL DEFAULT 'Telebirr',
  payout_account VARCHAR(60) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Products (Habesha Chiffon, Tibeb, Coats/Kaba)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  title_am VARCHAR(180),
  category VARCHAR(20) NOT NULL CHECK (category IN ('chiffon', 'tibeb', 'coats')),
  price_etb INTEGER NOT NULL CHECK (price_etb > 0),
  delivery_fee_etb INTEGER NOT NULL DEFAULT 350 CHECK (delivery_fee_etb >= 0),
  fulfillment_type VARCHAR(20) NOT NULL CHECK (fulfillment_type IN ('ready_to_wear', 'made_to_order')),
  available_sizes TEXT[] NOT NULL DEFAULT ARRAY['XS','S','M','L','XL'],
  allow_custom_fit BOOLEAN NOT NULL DEFAULT TRUE,
  lead_time_days INTEGER NOT NULL DEFAULT 7 CHECK (lead_time_days >= 1),
  city VARCHAR(60) NOT NULL DEFAULT 'Addis Ababa',
  fabric_details TEXT NOT NULL DEFAULT '',
  tibeb_origin VARCHAR(120) NOT NULL DEFAULT 'Ethiopian Hand-Loomed',
  image_urls TEXT[] NOT NULL DEFAULT ARRAY['/images/chiffon-champagne.jpg'],
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code VARCHAR(32) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.users(id),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id),
  product_id UUID NOT NULL REFERENCES public.products(id),
  size_type VARCHAR(15) NOT NULL CHECK (size_type IN ('standard', 'custom')),
  standard_size VARCHAR(10),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  item_price_etb INTEGER NOT NULL,
  delivery_fee_etb INTEGER NOT NULL,
  total_etb INTEGER NOT NULL,
  commission_rate NUMERIC(4,2) NOT NULL DEFAULT 10.00,
  delivery_address JSONB NOT NULL,
  status VARCHAR(35) NOT NULL DEFAULT 'PENDING_PAYMENT_VERIFICATION' CHECK (
    status IN (
      'PENDING_PAYMENT_VERIFICATION',
      'PAYMENT_VERIFIED_ESCROW',
      'CONFIRMED_BY_SELLER',
      'IN_TAILORING',
      'OUT_FOR_DELIVERY',
      'COMPLETED',
      'DISPUTED',
      'REJECTED'
    )
  ),
  dispute_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Custom Measurements
CREATE TABLE IF NOT EXISTS public.custom_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  bust_cm NUMERIC(5,1) NOT NULL,
  waist_cm NUMERIC(5,1) NOT NULL,
  hip_cm NUMERIC(5,1) NOT NULL,
  height_cm NUMERIC(5,1) NOT NULL,
  sleeve_cm NUMERIC(5,1) NOT NULL,
  notes TEXT
);

-- 7. Payments (Ethiopian Bank / Telebirr Proof Submissions)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  method VARCHAR(25) NOT NULL CHECK (method IN ('telebirr', 'cbe', 'awash', 'abyssinia', 'dashen')),
  tx_reference VARCHAR(80) UNIQUE NOT NULL,
  receipt_path TEXT NOT NULL,
  amount_etb INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by UUID REFERENCES public.users(id),
  reviewed_at TIMESTAMPTZ,
  rejection_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Payouts (Escrow Ledger)
CREATE TABLE IF NOT EXISTS public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id),
  gross_etb INTEGER NOT NULL,
  commission_rate NUMERIC(4,2) NOT NULL,
  commission_etb INTEGER NOT NULL,
  net_etb INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'HELD_IN_ESCROW' CHECK (status IN ('HELD_IN_ESCROW', 'RELEASED', 'REFUNDED')),
  payout_ref VARCHAR(80),
  released_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_city ON public.products(city);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON public.orders(seller_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payouts_seller ON public.payouts(seller_id);

-- Auto-create public.users row when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role VARCHAR(20);
  v_name VARCHAR(120);
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  IF v_role NOT IN ('customer', 'seller') THEN
    v_role := 'customer';
  END IF;
  v_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, 'User'), '@', 1));

  INSERT INTO public.users (id, role, full_name, phone_e164, email)
  VALUES (NEW.id, v_role, v_name, NEW.raw_user_meta_data->>'phone_e164', NEW.email)
  ON CONFLICT (id) DO NOTHING;

  IF v_role = 'seller' THEN
    INSERT INTO public.seller_profiles (user_id, shop_name, city, specialty, payout_bank, payout_account)
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'shop_name', v_name || ' Atelier'),
      COALESCE(NEW.raw_user_meta_data->>'city', 'Addis Ababa'),
      'Habesha Chiffon & Tibeb',
      COALESCE(NEW.raw_user_meta_data->>'payout_bank', 'Telebirr'),
      COALESCE(NEW.raw_user_meta_data->>'phone_e164', '')
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper function to check if current authenticated user is an Agency Admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================
ALTER TABLE public.agency_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

-- Agency Settings: public read, admin write
CREATE POLICY "Read agency settings" ON public.agency_settings FOR SELECT USING (TRUE);
CREATE POLICY "Admin update agency settings" ON public.agency_settings FOR UPDATE USING (public.is_admin());

-- Users: self read/update, admin read all
CREATE POLICY "Users read own profile" ON public.users FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users update own profile" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Seller Profiles: public read, owner update, admin update
CREATE POLICY "Public read sellers" ON public.seller_profiles FOR SELECT USING (TRUE);
CREATE POLICY "Sellers update own shop" ON public.seller_profiles FOR UPDATE USING (auth.uid() = user_id OR public.is_admin());

-- Products: public read active, seller CRUD own, admin all
CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Seller manage own products" ON public.products FOR ALL USING (
  EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = products.seller_id AND sp.user_id = auth.uid())
  OR public.is_admin()
);

-- Orders: customer sees own, seller sees assigned, admin sees all
CREATE POLICY "Read scoped orders" ON public.orders FOR SELECT USING (
  customer_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY "Customer insert own orders" ON public.orders FOR INSERT WITH CHECK (customer_id = auth.uid());
CREATE POLICY "Seller or admin update orders" ON public.orders FOR UPDATE USING (
  customer_id = auth.uid()
  OR EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid())
  OR public.is_admin()
);

-- Custom Measurements: follow order access
CREATE POLICY "Read scoped measurements" ON public.custom_measurements FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = custom_measurements.order_id
      AND (o.customer_id = auth.uid()
        OR EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = o.seller_id AND sp.user_id = auth.uid())
        OR public.is_admin())
  )
);
CREATE POLICY "Customer insert measurements" ON public.custom_measurements FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = custom_measurements.order_id AND o.customer_id = auth.uid())
);

-- Payments: customer sees/submits own, admin sees/updates all
CREATE POLICY "Read scoped payments" ON public.payments FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payments.order_id AND o.customer_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY "Customer submit payment" ON public.payments FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders o WHERE o.id = payments.order_id AND o.customer_id = auth.uid())
);
CREATE POLICY "Admin review payments" ON public.payments FOR UPDATE USING (public.is_admin());

-- Payouts: seller sees own, admin manages all
CREATE POLICY "Read scoped payouts" ON public.payouts FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = payouts.seller_id AND sp.user_id = auth.uid())
  OR public.is_admin()
);
CREATE POLICY "Admin manage payouts" ON public.payouts FOR ALL USING (public.is_admin());

-- =============================================================================
-- STORAGE BUCKETS (Private Receipts + Public Product Photos)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-receipts', 'payment-receipts', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated upload receipts" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-receipts' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Owner or admin read receipts" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'payment-receipts' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin()));

CREATE POLICY "Public read product images" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "Sellers upload product images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images');
