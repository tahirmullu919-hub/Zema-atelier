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
3. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Install dependencies and run `npm run dev`.
5. Deploy the repository to Vercel with the same public Supabase environment variables.

## Environment
Copy `.env.example` to `.env.local` and set the Supabase URL and publishable/anon key.

## Notes
Seller payment details are public on the corresponding product listing because buyers need them to pay the seller. Never put service-role keys or private credentials in `NEXT_PUBLIC_` variables.
