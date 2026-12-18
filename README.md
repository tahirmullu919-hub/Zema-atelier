# Zema Atelier — Direct Seller Marketplace

Next.js 14 + Supabase marketplace for Ethiopian traditional fashion.

## Marketplace model
- Sellers register, publish products, set their own ETB prices and delivery fees.
- Each listing displays the seller's own payment method, account name, account number and instructions.
- Buyers arrange payment directly with the seller and submit a transaction reference with their order.
- Sellers manage their own orders through Seller Studio.
- Zema Atelier does not collect, escrow, verify or distribute buyer payments.

## Setup
1. Create a Supabase project and run `supabase/migrations/001_init_schema.sql`.
2. Run `supabase/migrations/002_direct_seller_marketplace.sql`.
3. Run `supabase/migrations/003_order_payment_reference.sql`.
4. Run `supabase/migrations/004_production_security_hardening.sql`.
5. Run `supabase/migrations/005_restrict_public_seller_profile_columns.sql`.
6. Set the Vercel environment variables listed below.
7. Install dependencies and run `npm run dev`.
8. Deploy the repository to Vercel.

## Environment
Set these environment variables in Vercel (and in `.env.local` for local development):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Notes
Seller payment details are public on the corresponding product listing because buyers need them to pay the seller. The application uses the publishable/anon key with Supabase Row Level Security; do not add service-role keys to the frontend.
