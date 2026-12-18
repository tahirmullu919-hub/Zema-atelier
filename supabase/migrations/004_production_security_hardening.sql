-- Production security hardening for direct-seller orders.
-- The browser must not be able to forge order totals/status or elevate user roles.

DROP POLICY IF EXISTS "Users update own profile" ON public.users;
REVOKE UPDATE ON public.users FROM anon, authenticated;

DROP POLICY IF EXISTS "Customer insert own orders" ON public.orders;
DROP POLICY IF EXISTS "Seller or admin update orders" ON public.orders;
REVOKE INSERT, UPDATE, DELETE ON public.orders FROM anon, authenticated;
GRANT SELECT ON public.orders TO authenticated;

-- Order creation and status changes are performed by server routes after
-- validating the signed-in user and seller ownership, using the server-only
-- SUPABASE_SERVICE_ROLE_KEY. Keep measurement writes server-side as well.
REVOKE INSERT, UPDATE, DELETE ON public.custom_measurements FROM anon, authenticated;
GRANT SELECT ON public.custom_measurements TO authenticated;

-- Prevent browser clients from changing user role, order totals, seller IDs,
-- payment references, or order status through direct PostgREST requests.
