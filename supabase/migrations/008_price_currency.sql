-- ============================================================
-- Let creators price projects in a currency other than cedis.
-- Existing prices were all entered in cedis, so 'GHS' is right for them.
-- The code list must match CURRENCIES in src/lib/currency.ts.
-- ============================================================

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS price_currency TEXT NOT NULL DEFAULT 'GHS'
  CONSTRAINT projects_price_currency_check
  CHECK (price_currency IN ('GHS', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'ZAR'));

-- Currency of adoptions.price_paid: the listed price at the time of adoption.
-- What was actually billed is in payments.amount_cents / payments.currency.
ALTER TABLE public.adoptions
  ADD COLUMN IF NOT EXISTS price_currency TEXT NOT NULL DEFAULT 'GHS'
  CONSTRAINT adoptions_price_currency_check
  CHECK (price_currency IN ('GHS', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'ZAR'));
