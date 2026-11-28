"use client";

import Script from "next/script";
import { useEffect } from "react";

type CookieConsentValue = {
  version: 1;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  savedAt: string;
};

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const containerId = "GTM-PC7ZZ2KS";

export function GoogleTagManager() {
  useEffect(() => {
    function updateConsent(event: Event) {
      const consent = (event as CustomEvent<CookieConsentValue>).detail;

      window.gtag?.("consent", "update", {
        analytics_storage: consent?.analytics ? "granted" : "denied",
        ad_storage: consent?.marketing ? "granted" : "denied",
        ad_user_data: consent?.marketing ? "granted" : "denied",
        ad_personalization: consent?.marketing ? "granted" : "denied"
      });
    }

    window.addEventListener("pulsetap-cookie-consent-changed", updateConsent);
    return () => window.removeEventListener("pulsetap-cookie-consent-changed", updateConsent);
  }, []);

  return (
    <>
      <Script id="google-tag-manager" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};

          (function(){
            var analytics = 'denied';
            var marketing = 'denied';

            try {
              var consent = JSON.parse(localStorage.getItem('pulsetap_cookie_consent'));
              analytics = consent && consent.analytics ? 'granted' : 'denied';
              marketing = consent && consent.marketing ? 'granted' : 'denied';
            } catch (error) {}

            window.gtag('consent', 'default', {
              analytics_storage: analytics,
              ad_storage: marketing,
              ad_user_data: marketing,
              ad_personalization: marketing,
              wait_for_update: 500
            });

            window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
            var firstScript = document.getElementsByTagName('script')[0];
            var script = document.createElement('script');
            script.async = true;
            script.src = 'https://www.googletagmanager.com/gtm.js?id=${containerId}';
            firstScript.parentNode.insertBefore(script, firstScript);
          })();
        `}
      </Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${containerId}`}
          height="0"
          width="0"
          className="hidden invisible"
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
