export type ActivationField = "activationCode" | "redirectUrl" | "name" | "email" | "password";

export function validateDestination(value: string): { url: string; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) return { url: "", error: "Paste the link you want your card to open, such as your Google review link." };
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password || /\s/.test(trimmed) || !parsed.hostname.includes(".") || parsed.hostname.startsWith(".") || parsed.hostname.endsWith(".")) throw new Error();
    return { url: parsed.href };
  } catch {
    return { url: "", error: "Enter a complete website or Google review link, for example https://g.page/r/your-business/review." };
  }
}

export function validateAccount(account: { name?: string; email?: string; password?: string }): Partial<Record<ActivationField, string>> {
  const errors: Partial<Record<ActivationField, string>> = {};
  if (!account.name?.trim()) errors.name = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email?.trim() ?? "")) errors.email = "Enter a valid email address.";
  if ((account.password?.length ?? 0) < 8) errors.password = "Use a password with at least 8 characters.";
  return errors;
}
