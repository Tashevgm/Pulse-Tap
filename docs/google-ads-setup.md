# Google Ads installation

The approved production branch loads container `GTM-PC7ZZ2KS`. Its published configuration currently connects to Google Ads destination `AW-18600673770`. This does not install GA4, replace Microsoft Clarity, or create a paid-order conversion action.

## Visitor controls

- The bootstrap is present in server-rendered HTML. The third-party GTM script stays blocked until an explicit, current **marketing** choice is saved. Analytics consent alone does not load Ads. Existing version-1 preferences require a new choice because advertising is a new use.
- Clarity continues to use the independent analytics choice. Marketing-only consent does not start Clarity.
- Consent is queued before GTM's startup event. `ad_storage` follows marketing consent; `analytics_storage` follows analytics consent. `ad_user_data` and `ad_personalization` stay denied: this installation does not enable enhanced conversions using customer-provided personal data or personalised audiences. The published container includes automatic user-data configuration, so these restrictions are intentional.
- Withdrawing marketing consent denies storage and reloads the page to remove loaded advertising listeners. A choice changed in another tab is also applied.
- The container runs on public shopping and information pages. Initial visits to returns, account, activation, redirect-token, checkout or tool-input pages do not load it. While Ads is loaded, internal clicks into those pages use a full document navigation to avoid carrying advertising code into private forms. No unconditional noscript iframe is used, because it would bypass cookie choices.

## Verify the installation

1. Open `https://www.pulse-tap.com/` in a browser without an advertising blocker. Open Cookie settings and allow marketing cookies (or choose Accept all).
2. Use Google Tag Assistant to confirm container `GTM-PC7ZZ2KS` and destination `AW-18600673770` load. The browser should request `https://www.googletagmanager.com/gtm.js?id=GTM-PC7ZZ2KS` with HTTP 200.
3. In the Google setup screen, retry detection. An automated checker that does not consent may still report no tag; do not bypass the visitor's choice to satisfy that checker. Tag Assistant after consent is the meaningful runtime check.
4. Repeat in a fresh browser context with Reject optional and with analytics-only consent. Neither may request the advertising container. Check that Clarity still loads only for analytics consent.

Automated tests use synthetic browser preferences or intercept Google measurement requests. They do not create conversions, spend an advertising budget, submit real returns or issue payments.

## Purchase conversions are a separate configuration

The inspected published container contains a base Google Ads destination, not a paid-order conversion tag. Do not count visits to `/checkout/success` as confirmed purchases: that page can be opened directly. To implement sales conversions, obtain the actual Google Ads conversion action ID/label, verify paid Stripe sessions on the server, attach the real transaction ID/value/currency, deduplicate the event, and honour the visitor's marketing choice. No conversion label is guessed and no fake test conversions are sent by this installation.

## Rollback

Revert the dedicated Google Ads installation commit to remove this integration while preserving the approved shop and returns commits. Keep work on `main`; do not promote `seo/uk-product-pages`, which lacks the production shop and returns changes.
