import { cookieConsentVersion, cookieConsentStorageKey } from "@/lib/cookie-consent";

export const googleAdsContainerId = "GTM-PC7ZZ2KS";

// Self-contained so its production JavaScript can run before hydration. Do not
// add references to module-scope helpers inside this function.
export function initializeGoogleAds(containerId: string, version: number, storageKey: string) {
  const target = window as Window & {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __pulsetapGoogleAds?: boolean;
  };
  if (target.__pulsetapGoogleAds) return;
  target.__pulsetapGoogleAds = true;
  let loaded = false;
  let previousAnalytics = false;

  function isPublicPage(pathname: string) {
    return pathname === "/" || /^\/(shop|products)(\/|$)/.test(pathname) ||
      /^\/(tools|support|terms|privacy|cookies)\/?$/.test(pathname);
  }
  function preferences() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (stored?.version === version && stored.necessary === true &&
        typeof stored.analytics === "boolean" && typeof stored.marketing === "boolean" && typeof stored.savedAt === "string") return stored;
    } catch { /* Missing or invalid consent never grants advertising access. */ }
    return { analytics: false, marketing: false };
  }
  function consentState(analytics: boolean, marketing: boolean) {
    return {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: marketing ? "granted" : "denied",
      // This release installs basic Ads measurement, not enhanced conversions
      // or personalised audiences using customer-provided personal information.
      ad_user_data: "denied",
      ad_personalization: "denied"
    };
  }
  function applyPreferences() {
    const consent = preferences();
    if (loaded) {
      if (!consent.marketing) {
        target.gtag?.("consent", "update", consentState(false, false));
        // Unload all third-party listeners after consent is withdrawn.
        window.location.reload();
      } else if (consent.analytics !== previousAnalytics) {
        target.gtag?.("consent", "update", consentState(consent.analytics, true));
        previousAnalytics = consent.analytics;
      }
      return;
    }
    if (!consent.marketing || !isPublicPage(window.location.pathname)) return;
    target.dataLayer = target.dataLayer || [];
    target.gtag = target.gtag || function () { target.dataLayer!.push(arguments); };
    // Consent precedes the GTM startup event and any third-party request.
    target.gtag("consent", "default", consentState(consent.analytics, true));
    target.gtag("set", "ads_data_redaction", true);
    target.gtag("set", "url_passthrough", false);
    target.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const script = document.createElement("script");
    script.id = "pulsetap-google-ads-container";
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + containerId;
    script.onerror = () => { script.remove(); loaded = false; };
    loaded = true;
    previousAnalytics = consent.analytics;
    document.head.appendChild(script);
  }
  window.addEventListener("pulsetap-cookie-consent-changed", applyPreferences);
  window.addEventListener("storage", event => { if (event.key === storageKey) applyPreferences(); });
  // Marketing -> account/returns/setup navigation loads a fresh document so the
  // advertising container is not carried into pages with private forms or tokens.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const element = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(element instanceof HTMLAnchorElement) || element.hasAttribute("download") || (element.target && element.target !== "_self")) return;
    const destination = new URL(element.href, window.location.href);
    const enteringPrivatePage = loaded && !isPublicPage(destination.pathname);
    const returningToPublicPage = !isPublicPage(window.location.pathname) && isPublicPage(destination.pathname) && preferences().marketing;
    if (destination.origin === window.location.origin && (enteringPrivatePage || returningToPublicPage)) {
      event.preventDefault();
      window.location.assign(destination.href);
    }
  }, true);
  applyPreferences();
}

export const googleAdsBootstrap = `(${initializeGoogleAds.toString()})(${JSON.stringify(googleAdsContainerId)},${cookieConsentVersion},${JSON.stringify(cookieConsentStorageKey)});`;
