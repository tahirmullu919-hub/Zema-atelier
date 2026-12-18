-- Direct seller marketplace: buyers pay sellers using seller-provided instructions.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS payment_method VARCHAR(60) NOT NULL DEFAULT 'Telebirr',
  ADD COLUMN IF NOT EXISTS payment_account_name VARCHAR(140) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_account_number VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payment_instructions TEXT NOT NULL DEFAULT '';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(100);

ALTER TABLE public.orders
  ALTER COLUMN commission_rate SET DEFAULT 0;

-- Orders are managed directly by the assigned seller, not an agency escrow queue.
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (
  status IN (
    'PENDING_SELLER_CONFIRMATION',
    'CONFIRMED_BY_SELLER',
    'IN_TAILORING',
    'OUT_FOR_DELIVERY',
    'COMPLETED',
    'DISPUTED',
    'REJECTED',
    'PENDING_PAYMENT_VERIFICATION',
    'PAYMENT_VERIFIED_ESCROW'
  )
);
ALTER TABLE public.orders ALTER COLUMN status SET DEFAULT 'PENDING_SELLER_CONFIRMATION';

-- Legacy agency escrow tables are retained for historical compatibility but are not used by the app.
