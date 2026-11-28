# Activation verification

The masked Clarity replays do not establish which destination values were rejected. Confirmed code defects were a client check that mixed activation-code and URL errors, different client/server URL rules, account errors below the mobile form, and loss of manually entered codes through Google sign-in.

The client and API now share destination/account validation. Destination whitespace is trimmed and missing HTTPS is supplied. Invalid fields have inline descriptions, stable accessible labels, focus and scrolling. Google return URLs retain either the claim token or manual code and the entered destination, including on callback errors. Confirmation-email errors cannot turn a saved activation into a failed response.

Clarity events (analytics consent required, no field values):

- `card_detected`: a claim resolves to a card.
- `activation_attempted`: the activation form is submitted, including rejected submissions.
- `activation_succeeded`: a successful API response includes the saved card destination.

Use `activation_succeeded`, rather than form submissions, for completed activations. Direct/manual entry has no detected-card event until a card is known; its attempts and successes are still recorded.

## Automated checks

Run `node --test tests/activation-validation.cjs` and `npx tsc --noEmit`.

`tests/activation-smoke.cjs` requires Playwright with Chromium and WebKit. Run against an **isolated copy** of the app without `.env.local` or Supabase credentials. The server must use a fresh local JSON store. The script activates seed cards PTG007–PTG010, so do not point it at production or shared data. Set `ACTIVATION_TEST_ORIGIN` (default `http://127.0.0.1:3107`) and optionally `PLAYWRIGHT_MODULE` to the installed Playwright module path, then run `node tests/activation-smoke.cjs`.

The smoke check uses fresh private contexts with iPhone 13/WebKit and Pixel 5/Chromium emulation. It checks direct and claim entry, blank/malformed/trimmed Google review links, signup field focus, Google return parameters and cancellation callback, local destination persistence, both card redirect endpoints, and the consented analytics sequence. Its real review-link fixture is from the published BTM Google Business Profile guide linked in the test.

## Remaining device/integration checks

Browser emulation is not physical iPhone Safari or Android Chrome. Live Supabase signup and successful Google OAuth are not exercised by the isolated local tests.

On iPhone Safari Private Browsing and Android Chrome Incognito, use an unactivated test card via NFC and QR, then test direct `/activate` with its manual code. Paste the business owner's Get more reviews link with surrounding spaces. Submit blank/malformed URLs and invalid account fields; confirm the error and keyboard focus are visible. Complete Google sign-in in the same private browser context; confirm the same card/code and destination return. Activate, verify the saved destination in the dashboard, then tap/scan again and confirm the destination opens. Confirm one success event after saving, with no success for rejected submits. Also cancel Google sign-in and confirm that the entered destination remains available.
