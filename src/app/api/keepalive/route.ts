/**
 * Called once a day by Vercel Cron (see vercel.json). The free Supabase plan pauses a project
 * after a week without activity; a small database call every day keeps it awake.
 */
export const dynamic = "force-dynamic";

const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']+|["']+$/g, "").trim();

export async function GET() {
  const raw = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!raw || !key) return Response.json({ ok: false, reason: "Accounts are not configured" }, { status: 200 });

  let base: string;
  try {
    base = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).origin;
  } catch {
    return Response.json({ ok: false, reason: "NEXT_PUBLIC_SUPABASE_URL is not valid" }, { status: 500 });
  }

  const headers = { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" };
  try {
    let res = await fetch(`${base}/rest/v1/rpc/keepalive`, { method: "POST", headers, body: "{}", signal: AbortSignal.timeout(10000), cache: "no-store" });
    // Before update 2 of the SQL is run there is no keepalive function; any query still counts as activity.
    if (res.status === 404) res = await fetch(`${base}/rest/v1/entries?select=id&limit=1`, { headers, signal: AbortSignal.timeout(10000), cache: "no-store" });
    return Response.json({ ok: res.status < 500, status: res.status, at: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ ok: false, reason: e instanceof Error ? e.message : "fetch failed" }, { status: 502 });
  }
}
