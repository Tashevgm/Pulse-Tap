// New marketing use requires a fresh choice from visitors with older preferences.
export const cookieConsentVersion = 2;
export const cookieConsentStorageKey = "pulsetap_cookie_consent";
export type CookieConsentValue = {
  version: 2;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  savedAt: string;
};

export function parseCookieConsent(stored: string | null): CookieConsentValue | null {
  try {
    const value = stored ? JSON.parse(stored) : null;
    if (!value || value.version !== cookieConsentVersion || value.necessary !== true ||
      typeof value.analytics !== "boolean" || typeof value.marketing !== "boolean" || typeof value.savedAt !== "string") return null;
    return value;
  } catch { return null; }
}
