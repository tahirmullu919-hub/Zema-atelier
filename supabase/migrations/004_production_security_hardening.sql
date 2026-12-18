-- Production security hardening for the direct-seller marketplace.
-- User-editable profile metadata must never grant admin rights.

DROP POLICY IF EXISTS "Users update own profile" ON public.users;
REVOKE UPDATE ON public.users FROM anon, authenticated;

-- Buyers may create orders only for themselves. The trigger below derives
-- seller and all financial/status fields from the active product row.
DROP POLICY IF EXISTS "Customer insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Seller or admin update orders" ON public.orders;
CREATE POLICY "Customer insert own orders"
  ON public.orders FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Seller or admin update orders"
  ON public.orders FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
      WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid()
    ) OR public.is_admin()
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.seller_profiles sp
      WHERE sp.id = orders.seller_id AND sp.user_id = auth.uid()
    ) OR public.is_admin()
  );

REVOKE UPDATE, DELETE ON public.orders FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.orders TO authenticated;

-- Measurements can be added only to an order belonging to the current buyer.
REVOKE UPDATE, DELETE ON public.custom_measurements FROM anon, authenticated;
GRANT SELECT, INSERT ON public.custom_measurements TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_direct_seller_order()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_seller_id UUID;
  v_price INTEGER;
  v_delivery INTEGER;
  v_buyer_seller_id UUID;
BEGIN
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
  NEW.total_etb := v_price + v_delivery;
  NEW.commission_rate := 0;
  NEW.status := 'PENDING_SELLER_CONFIRMATION';
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_direct_seller_order_trigger ON public.orders;
CREATE TRIGGER enforce_direct_seller_order_trigger
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_direct_seller_order();
