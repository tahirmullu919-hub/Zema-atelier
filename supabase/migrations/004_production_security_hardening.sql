-- Production security hardening for the direct-seller marketplace.
-- Never allow account owners to change their own authorization role.

DROP POLICY IF EXISTS "Users update own profile" ON public.users;
REVOKE UPDATE ON public.users FROM anon, authenticated;

-- Buyers can create orders only for themselves. The trigger derives seller,
-- price, delivery fee, total, commission and initial status from the product.
DROP POLICY IF EXISTS "Customer insert own orders" ON public.orders;
CREATE POLICY "Customer insert own orders"
  ON public.orders FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS "Seller or admin update orders" ON public.orders;
DROP POLICY IF EXISTS "Seller update own orders" ON public.orders;
CREATE POLICY "Seller update own orders"
  ON public.orders FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
      WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
      WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid()
    )
  );

REVOKE UPDATE, DELETE ON public.orders FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;

-- Measurements can be added only to an order belonging to the current buyer.
REVOKE UPDATE, DELETE ON public.custom_measurements FROM anon, authenticated;
GRANT SELECT, INSERT ON public.custom_measurements TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_direct_seller_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $
DECLARE
  v_seller_id UUID;
  v_price INTEGER;
  v_delivery INTEGER;
  v_buyer_seller_id UUID;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL OR NEW.customer_id <> auth.uid() THEN
      RAISE EXCEPTION 'Orders must be created by the authenticated buyer';
    END IF;

    SELECT p.seller_id, p.price_etb, p.delivery_fee_etb
      INTO v_seller_id, v_price, v_delivery
    FROM public.products p
    WHERE p.id = NEW.product_id AND p.is_active = TRUE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product is unavailable';
    END IF;

    SELECT sp.id INTO v_buyer_seller_id
    FROM public.seller_profiles sp
    WHERE sp.user_id = auth.uid();

    IF v_buyer_seller_id = v_seller_id THEN
      RAISE EXCEPTION 'Sellers cannot order their own listings';
    END IF;

    NEW.seller_id := v_seller_id;
    NEW.item_price_etb := v_price;
    NEW.delivery_fee_etb := v_delivery;
    NEW.total_etb := (v_price * NEW.quantity) + v_delivery;
    NEW.commission_rate := 0;
    NEW.status := 'PENDING_SELLER_CONFIRMATION';
  ELSE
    IF NEW.customer_id IS DISTINCT FROM OLD.customer_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.product_id IS DISTINCT FROM OLD.product_id
       OR NEW.quantity IS DISTINCT FROM OLD.quantity
       OR NEW.item_price_etb IS DISTINCT FROM OLD.item_price_etb
       OR NEW.delivery_fee_etb IS DISTINCT FROM OLD.delivery_fee_etb
       OR NEW.total_etb IS DISTINCT FROM OLD.total_etb
       OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
       OR NEW.delivery_address IS DISTINCT FROM OLD.delivery_address
       OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
       OR NEW.order_code IS DISTINCT FROM OLD.order_code THEN
      RAISE EXCEPTION 'Order identity and pricing fields cannot be changed';
    END IF;
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

-- Some existing deployments already have an equivalent private validation
-- trigger. Avoid installing a second order-validation trigger there.
DROP TRIGGER IF EXISTS enforce_direct_seller_order_trigger ON public.orders;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.orders'::regclass
      AND tgname = 'validate_marketplace_order'
      AND NOT tgisinternal
  ) THEN
    CREATE TRIGGER enforce_direct_seller_order_trigger
      BEFORE INSERT OR UPDATE ON public.orders
      FOR EACH ROW EXECUTE FUNCTION public.enforce_direct_seller_order();
  END IF;
END;
$$;
