# Google Ads installation

The approved production branch loads container `GTM-PC7ZZ2KS`. Its published configuration connects to Google Ads destination `AW-18600673770`. The purchase action supplied by the owner is `AW-18600673770/5CmQCMq2sMEdEOqDv6VF`. This does not install GA4 or replace Microsoft Clarity.

## Visitor controls

- The bootstrap is present in server-rendered HTML. The third-party GTM script stays blocked until an explicit, current **marketing** choice is saved. Analytics consent alone does not load Ads. Existing version-1 preferences require a new choice because advertising is a new use.
- Clarity continues to use the independent analytics choice. Marketing-only consent does not start Clarity.
- Consent is queued before GTM's startup event. `ad_storage` follows marketing consent; `analytics_storage` follows analytics consent. `ad_user_data` and `ad_personalization` stay denied: this installation does not enable enhanced conversions using customer-provided personal data or personalised audiences. The published container includes automatic user-data configuration, so these restrictions are intentional.
- The bootstrap also queues `gtag('js', ...)` and `gtag('config', 'AW-18600673770', { send_page_view: false })` after consent and before startup. The published container needs that destination configuration to process conversion events; merely appearing in Tag Assistant does not prove a purchase event is processed. The browser test uses the actual published JavaScript and intercepts the resulting request, checking its label, value, GBP currency and transaction ID.
- Withdrawing marketing consent denies storage and reloads the page to remove loaded advertising listeners. A choice changed in another tab is also applied.
- The container runs on public shopping and information pages and verified live order confirmations. Initial visits to returns, account, activation, redirect-token, unverified checkout or tool-input pages do not load it. While Ads is loaded, internal clicks into private pages use a full document navigation to avoid carrying advertising code into private forms. No unconditional noscript iframe is used, because it would bypass cookie choices.

## Verify the installation

1. Open `https://www.pulse-tap.com/` in a browser without an advertising blocker. Open Cookie settings and allow marketing cookies (or choose Accept all).
2. Use Google Tag Assistant to confirm container `GTM-PC7ZZ2KS` and destination `AW-18600673770` load. The browser should request `https://www.googletagmanager.com/gtm.js?id=GTM-PC7ZZ2KS` with HTTP 200.
3. In the Google setup screen, retry detection. An automated checker that does not consent may still report no tag; do not bypass the visitor's choice to satisfy that checker. Tag Assistant after consent is the meaningful runtime check.
4. Repeat in a fresh browser context with Reject optional and with analytics-only consent. Neither may request the advertising container. Check that Clarity still loads only for analytics consent.

Automated tests use synthetic browser preferences or intercept Google measurement requests. They do not create conversions, spend an advertising budget, submit real returns or issue payments.

## Verified purchase conversions

- Both checkout creation paths return through `/checkout/complete?session_id={CHECKOUT_SESSION_ID}`. This non-rendering route exchanges the session reference for a signed HttpOnly, SameSite=Lax cookie scoped to `/checkout`, then redirects to clean `/checkout/success`. Existing success URLs containing `session_id` also redirect through that exchange. Checkout responses are private/no-store, noindex and no-referrer. The cookie expires after 24 hours and contains a session reference, not proof of payment.
- On every receipt-page request, the server retrieves the Stripe session and matches its metadata order ID and session ID to the local order. Only completed payment-mode sessions with `paid` status (or a legitimate zero-total `no_payment_required` order) are confirmed. Unpaid, expired, invalid and provider-error cases never emit purchase data or clear the basket. Pending payments can be checked again. Webhook fulfilment and emails are unchanged; the page makes no order writes or payment operations.
- `transaction_id` is the local order UUID, not the Stripe session capability. `value` is Stripe's final `amount_total / 100`, including shipping/tax and after discounts. Currency is GBP; unexpected currencies fail closed. The pre-promotion database total and webhook timing do not override Stripe's final payment status. Test-mode sessions can show a confirmation but never emit a live advertising event.
- The receipt cookie is HMAC-signed using a domain-separated key derived server-side from the existing Stripe secret. No additional production secret is required; rotating the Stripe key expires existing receipt cookies. Cookie contents and keys never enter analytics.
- Only the minimal verified order reference, value and currency reach the purchase component. The bridge waits for marketing consent and a successfully loaded container. It also supports consent granted after arriving on the receipt page. Receipt measurement uses a clean page URL and sanitised referrer, without a raw session token or customer details.
- Repeated component events are suppressed in memory; the last 100 queued transaction IDs are saved in optional browser storage after marketing consent to suppress refreshes. The same stable transaction ID lets Google deduplicate across retries. A browser-side queue does not prove Google accepted a conversion: consent refusal, blockers, network failures and buyers not returning from Stripe can reduce observed conversions. No server-side conversion upload or enhanced conversions are enabled.
- Choose **Page load** in the Google Ads snippet workflow. Do not paste the fixed `value: 1.0` snippet on all pages or install a second purchase tag in GTM. No `new_customer` claim is sent because customer lifecycle classification is not implemented.

Tests in `tests/checkout-receipt.cjs`, `tests/google-ads.cjs`, `tests/cart-pricing.cjs` and `tests/google-ads-smoke.cjs` cover verification, both checkout paths, consent, amounts, deduplication and browser integration. The browser test dispatches a synthetic bridge event with all provider traffic intercepted; server tests mock all Stripe/database responses. No real conversion, order, email or charge is generated. Actual account attribution/delivery needs a legitimate consented purchase or an owner-run Stripe test-mode check with the live Ads event still suppressed.

Official references: [Stripe checkout fulfilment](https://docs.stripe.com/checkout/fulfillment), [Google transaction IDs](https://support.google.com/google-ads/answer/6386790?hl=en-GB), [transaction-specific values](https://support.google.com/google-ads/answer/6095947?hl=en).

## Rollback

Revert the dedicated Google Ads installation commit to remove this integration while preserving the approved shop and returns commits. Keep work on `main`; do not promote `seo/uk-product-pages`, which lacks the production shop and returns changes.
