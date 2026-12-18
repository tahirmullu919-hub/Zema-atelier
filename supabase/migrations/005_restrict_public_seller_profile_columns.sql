-- Do not expose legacy seller payout fields (which may contain phone/account data) through the public seller profile API.
REVOKE SELECT ON TABLE public.seller_profiles FROM anon, authenticated;
GRANT SELECT (
  id,
  shop_name,
  shop_name_am,
  city,
  sub_city,
  specialty,
  is_verified,
  rating_avg
) ON TABLE public.seller_profiles TO anon, authenticated;
