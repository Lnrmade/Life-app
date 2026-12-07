import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Forgives the usual paste mistakes: spaces, quotes around the value. */
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']+|["']+$/g, "").trim();

const rawUrl = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
const rawKey = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

function jwtRole(token: string): string | null {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(part)) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

/** Checks the two Vercel variables and says in plain words what is wrong with them. */
function readConfig(): { url: string; key: string } | { error: string } | null {
  if (!rawUrl && !rawKey) return null;
  if (!rawUrl) return { error: "NEXT_PUBLIC_SUPABASE_URL is missing in Vercel." };
  if (!rawKey) return { error: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing in Vercel." };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return { error: "NEXT_PUBLIC_SUPABASE_URL is not a web address. It should look like https://abcdefgh.supabase.co" };
  }
  if (rawKey.startsWith("sb_secret_") || (rawKey.startsWith("eyJ") && jwtRole(rawKey) === "service_role")) {
    return {
      error:
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds the secret key. Put the publishable key (sb_publishable_...) there instead, and create a new secret key in Supabase, because this one is now public.",
    };
  }
  if (!rawKey.startsWith("sb_publishable_") && !rawKey.startsWith("eyJ")) {
    return { error: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY does not look like a Supabase key. It should start with sb_publishable_" };
  }
  // Only the address of the project counts; a pasted "/rest/v1/" or similar is dropped.
  return { url: url.origin, key: rawKey };
}

const config = readConfig();

/**
 * What the address said when the app opened. Read before Supabase handles it, because Supabase may
 * finish signing in from a reset link before the app is listening, and then the "reset" part is lost.
 */
const openingHash = typeof window !== "undefined" ? window.location.hash : "";
const hashParams = new URLSearchParams(openingHash.replace(/^#/, ""));
export const openedFromResetLink = hashParams.get("type") === "recovery" && hashParams.has("access_token");
export const openingLinkError: string | null = hashParams.get("error_code") || hashParams.get("error")
  ? (hashParams.get("error_code") === "otp_expired" || /expired|invalid/i.test(hashParams.get("error_description") ?? "")
      ? "That link has expired or was already used. Request a new one."
      : (hashParams.get("error_description") ?? "That link did not work. Request a new one."))
  : null;

/** Set when the variables are filled in but wrong. The app shows this instead of starting. */
export const configError: string | null = config && "error" in config ? config.error : null;

/** True when both variables are set and valid. Without them the app runs as before: no accounts, data stays on the device. */
export const cloudEnabled = Boolean(config && "url" in config);

export const supabase: SupabaseClient | null =
  config && "url" in config
    ? createClient(config.url, config.key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          // Links in emails (reset password) must work in whichever browser opens them. On an iPhone
          // that is Safari, not the installed app, so the sign-in cannot depend on state stored in the app.
          flowType: "implicit",
        },
      })
    : null;

export const supabaseHost = config && "url" in config ? new URL(config.url).host : null;

/** Header that proves to our own API routes who is asking. Empty when accounts are off. */
export async function authHeaders(): Promise<Record<string, string>> {
  if (!supabase) return {};
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

/** Removes this device's saved copies (not the account). Used to recover from a broken local state. */
export function clearDeviceCopy() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith("life-app-v1:u:") || k.startsWith("life-sync:")) localStorage.removeItem(k);
    }
  } catch { /* ignore */ }
}
