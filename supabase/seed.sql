-- Optional Seed Script: Run AFTER creating your first Seller user in Supabase Auth
-- Replace 'REPLACE_WITH_SELLER_USER_UUID' with the actual UUID from auth.users
-- and promote your admin account with:
--   UPDATE public.users SET role = 'admin' WHERE email = 'your-admin@example.com';

/*
INSERT INTO public.seller_profiles (id, user_id, shop_name, shop_name_am, city, sub_city, specialty, is_verified, rating_avg, completed_orders, payout_bank, payout_account)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'REPLACE_WITH_SELLER_USER_UUID',
  'Adey Tibeb Atelier',
  'አደይ ጥበብ አቴሊየር',
  'Addis Ababa',
  'Bole Medhanialem',
  'Bridal Habesha Kemis & Chiffon',
  TRUE,
  4.9,
  142,
  'Commercial Bank of Ethiopia (CBE)',
  '1000294810293'
);

INSERT INTO public.products (seller_id, title, title_am, category, price_etb, delivery_fee_etb, fulfillment_type, available_sizes, allow_custom_fit, lead_time_days, city, fabric_details, tibeb_origin, image_urls, is_trending)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Entoto Champagne Gold Chiffon Dress', 'የእንጦጦ ሻምፔን ወርቃማ ሺፎን ቀሚስ', 'chiffon', 8900, 350, 'ready_to_wear', ARRAY['XS','S','M','L','XL'], TRUE, 3, 'Addis Ababa', 'Featherlight double-layered silk-blend chiffon with metallic gold woven tibeb trim and matching sheer netela.', 'Addis Ababa Hand-Loomed Trim', ARRAY['/images/chiffon-champagne.jpg', '/images/hero.jpg'], TRUE),
  ('11111111-1111-1111-1111-111111111111', 'Royal Meskel Handwoven Habesha Kemis', 'ሮያል መስቀል የእጅ ሽመና የሀበሻ ቀሚስ', 'tibeb', 16500, 400, 'made_to_order', ARRAY['XS','S','M','L','XL','XXL'], TRUE, 12, 'Addis Ababa', '100% handspun Ethiopian shemma cotton woven with crimson, emerald, and metallic gold diamond tibeb motifs.', 'Shiro Meda Master Weavers', ARRAY['/images/tibeb-royal.jpg', '/images/hero.jpg'], TRUE),
  ('11111111-1111-1111-1111-111111111111', 'Imperial Burgundy Velvet Kaba & Charcoal Coat', 'ኢምፔሪያል ቡርጋንዲ ቬልቬት ካባ እና ኮት', 'coats', 19800, 450, 'made_to_order', ARRAY['S','M','L','XL','XXL'], TRUE, 10, 'Bahir Dar', 'Two-piece ceremonial ensemble: deep burgundy velvet Kaba cape with gold filigree embroidery over a tailored charcoal Jano coat.', 'Bahir Dar Heritage Embroidery', ARRAY['/images/coat-burgundy.jpg', '/images/coat-emerald.jpg'], TRUE),
  ('11111111-1111-1111-1111-111111111111', 'Abay Emerald Flowing Habesha Chiffon', 'አባይ ኤመራልድ የሀበሻ ሺፎን', 'chiffon', 9400, 400, 'ready_to_wear', ARRAY['S','M','L','XL'], TRUE, 4, 'Hawassa', 'Deep emerald pleated chiffon with structured geometric gold-and-ivory tibeb waistband and draped shawl.', 'Southern Loom Cooperative', ARRAY['/images/chiffon-emerald.jpg', '/images/chiffon-rose.jpg'], TRUE),
  ('11111111-1111-1111-1111-111111111111', 'Gondar Ochre & Charcoal Heritage Kemis', 'የጎንደር ወርቃማ እና ጥቁር ባህላዊ ቀሚስ', 'tibeb', 14200, 450, 'made_to_order', ARRAY['XS','S','M','L','XL'], TRUE, 14, 'Gondar', 'Authentic Gondar-style cream handspun cotton kemis accented with ochre gold and obsidian diamond weave.', 'Gondar Historic Weavers Guild', ARRAY['/images/tibeb-gondar.jpg', '/images/tibeb-royal.jpg'], FALSE),
  ('11111111-1111-1111-1111-111111111111', 'Empress Emerald Velvet Jano Cape Coat', 'ኤመራልድ ቬልቬት የሴቶች ጃኖ ካባ ኮት', 'coats', 21500, 450, 'made_to_order', ARRAY['XS','S','M','L','XL'], TRUE, 9, 'Bahir Dar', 'Floor-length emerald silk-velvet ceremonial cape coat framed with ivory woven tibeb bands and gold scrollwork.', 'Amhara Royal Filigree Craft', ARRAY['/images/coat-emerald.jpg', '/images/coat-burgundy.jpg'], TRUE),
  ('11111111-1111-1111-1111-111111111111', 'Addis Rose & Ivory Chiffon Gown', 'አዲስ ሮዝ እና አይቮሪ ሺፎን ቀሚስ', 'chiffon', 7800, 350, 'ready_to_wear', ARRAY['XS','S','M','L','XL','XXL'], TRUE, 2, 'Addis Ababa', 'Soft dusty rose pleated chiffon with ivory contrast center panel and pearl-gold geometric tibeb embroidery.', 'Addis Ababa Modern Studio', ARRAY['/images/chiffon-rose.jpg', '/images/chiffon-champagne.jpg'], FALSE);
*/
