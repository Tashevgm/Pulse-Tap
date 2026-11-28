import { createSupabaseServerClient } from "@/lib/supabase/server";

export function isReturnsAdmin(user: { email?: string; email_confirmed_at?: string } | null) {
  const allowed = (process.env.RETURNS_ADMIN_EMAILS || "").split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  return Boolean(user?.email_confirmed_at && user.email && allowed.includes(user.email.toLowerCase()));
}

export async function getReturnsAdmin() {
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || !isReturnsAdmin(data.user)) return null;
  return { id: data.user.id, email: data.user.email! };
}
