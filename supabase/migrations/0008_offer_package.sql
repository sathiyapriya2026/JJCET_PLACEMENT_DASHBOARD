-- Package (salary) of an offer entered by hand, in lakhs per annum (LPA).
-- Nullable only so the offers that already exist keep working; the app requires it for every new offer.
alter table public.student_offers add column if not exists package_lpa numeric(6,2) check (package_lpa > 0);
