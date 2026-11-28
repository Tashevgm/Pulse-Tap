# Returns: setup and daily use

The website can launch before the optional saved-returns migration is installed: a definite missing returns table or RPC uses email delivery instead. In that mode support delivery must succeed before the customer sees success; the screen says "sent", not "saved". Failed confirmation emails are disclosed and are not described as queued. Email-only requests are not listed in the private workspace and are not automatically backfilled after migration. Generic database failures do not enable this fallback. No real test emails, carrier bookings or refunds were performed during implementation.

## Activate storage

Apply `supabase/returns-migration.sql` in the SQL editor of the **same Supabase project** used by this site's `NEXT_PUBLIC_SUPABASE_URL`. It is additive and safe to run again. It adds three private tables and three service-only functions. It does not change existing orders, cards or accounts. Local row-level Supabase credentials cannot execute DDL; the SQL editor or an enabled Supabase integration with migration access is needed.

The migration was exercised twice in an isolated PostgreSQL database, including permission denial for both `anon` and `authenticated`, duplicate submissions, failed transactions, concurrent-claim guards and private-note isolation. This is not evidence that it has been applied to production.

For a new Supabase project, run `supabase/schema.sql` and the existing required migrations first, then this returns migration. `checkout_orders` must exist.

Set these **server-side** hosting environment variables before deploying:

- `RETURNS_ADMIN_EMAILS=info@pulse-tap.com`. Access requires a server-verified Supabase user with a confirmed email. This does not create an account; sign up and verify this address if it is not already a PulseTap login.
- `RETURNS_LINK_SECRET`: at least 32 random bytes encoded as base64url (43 characters). Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Keep it stable; changing it invalidates old emailed links. Never use a `NEXT_PUBLIC_` variable for it.
- `CRON_SECRET`: a separate random secret. Vercel sends this as the daily cron's Bearer token. A caller-supplied `x-vercel-cron` header alone is deliberately insufficient.
- Existing Supabase service-role, Stripe and Resend server credentials, and `NEXT_PUBLIC_SITE_URL` set to the real HTTPS origin.

The local review worktree has the chosen admin address and generated local secrets in its ignored `.env.local`. Those secrets have not been printed or committed and do not configure production hosting.

## Customer flow

1. Customers use `/returns` without signing in. Once storage is installed, requests and both initial email jobs commit in one transaction before any delivery is attempted. Until then, the email-only launch path described above applies.
2. New order-confirmation emails include an HMAC-signed order link. It is valid for one year from order creation. Older confirmations retain their existing links; this change does not send replacement emails.
3. Opening a valid link exchanges it for a one-hour HttpOnly, SameSite cookie and redirects to the clean `/returns` URL. Completed order details and Stripe-purchased line items prefill the form. The token itself never enters the form or client props. Treat the email link as private; avoid sharing it and redact `/returns/start/*` paths in any hosting/request logs or analytics.
4. If a link expires, customers can still use the guest form or email support. Stripe outages retain the free-text product field. The form never claims a request is saved if database storage fails or is not installed.
5. Packs are selectable purchased line items. Customers can explain a partial-pack return in their message; refunds are not calculated automatically from current list prices.

## Merchant flow

Open `/admin/returns` and sign in as the verified allowed account. Requests are paginated and filterable. Open a request to add a private note, update status or send an email. Customer messages and tracking can be emailed; private notes cannot.

For guests who did not use an order link, look up the actual completed checkout order and paste its full UUID into the linked order field. Its email must match the request. A customer-supplied order-reference field is not proof of ownership. The linked order cannot be changed once saved.

Arrange a suitable label manually with Royal Mail when PulseTap pays postage, and email the label or carrier QR code to the customer. This implementation stores the tracking number; it does not purchase postage, upload photos/labels or track carrier scans. Customers pay return postage when they change their mind; PulseTap covers faulty, damaged-on-arrival and incorrect items. The policy is shown in the cart before checkout and on the returns and terms pages. It must be published before applying it to new orders. For earlier orders, check what was disclosed at purchase; do not impose this charge retrospectively on consumers who were not informed.

Use Stripe to issue any appropriate refund against the actual paid order, considering pack discounts, partial returns and any applicable original delivery refund. Then select **Refund confirmed** and paste Stripe's `re_...` refund ID. The server reads Stripe to verify a succeeded refund for that order's payment and currency. It records the actual refunded amount; a partial refund remains identifiable as partial. This screen never calls Stripe's refund-creation API. `replaced` means you have arranged the replacement manually.

## Email reliability

Emails are attempted immediately, then retried by the existing daily `/api/automations/emails` cron (09:00 UTC, up to ten due jobs per run), or by **Retry queued emails** in the private list. Failed jobs have a delay of 2 minutes up to 1 hour and stop after eight attempts. Investigate exhausted jobs before deliberately resetting attempts in the SQL editor. The retry button respects the delay; it does not bypass it. A low-volume daily cron can leave a backlog after a large provider outage; use the private retry control to process additional batches.

`sent` means accepted by Resend, not guaranteed inbox delivery. Provider idempotency uses an immutable stored payload and job ID. Leases prevent two workers from sending the same job at once. Resend retains idempotency keys for 24 hours; a crash after provider acceptance but before saving the sent state may still cause a duplicate on a later retry. Provider bounce webhooks are not implemented.

The public POST has a same-origin check, bounded/validated fields, honeypot and per-instance IP attempt limit. This is not distributed spam protection. Monitor volume and add a deployment-level rate limit or challenge if abuse appears. Guest confirmations do not echo free-form submissions into emails to unverified recipients.

## Validation and rollback

Run the Node unit tests, `npm run build`, and `tests/returns-smoke.cjs` against the local preview. Browser smoke tests intercept every return POST and block external browser requests. Additional workflow tests mock Supabase, Stripe and delivery. `tests/returns-db.cjs` uses an external `@electric-sql/pglite` installation through `RETURNS_TEST_PGLITE`; it never connects to Supabase.

Before production activation, verify one controlled test order and email delivery after the migration and environment setup. No such real email test has been performed by this change. Check the actual merchant login; there is no development bypass.

Code rollback: revert the dedicated returns-workflow commit on this branch. Keep the additive returns tables and their RLS protections so submitted requests are preserved. Do not drop the tables or erase customer records as part of a normal rollback. Order links from reverted code can fall back to the guest returns page. Restrict database backups and decide a documented retention period for completed requests and notes.
