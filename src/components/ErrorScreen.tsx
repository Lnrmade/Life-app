"use client";

import { clearDeviceCopy, cloudEnabled } from "@/lib/supabase";

/** Shown instead of a blank page when something crashes, with enough detail to report it. */
export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof Error ? error.message : String(error);
  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: unknown }).digest) : "";
  return (
    <main style={{ maxWidth: 460, margin: "0 auto", minHeight: "100dvh", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 20px" }}>
      <h1 className="font-pixel" style={{ fontSize: 34, lineHeight: 1 }}>Something went wrong</h1>
      <p style={{ marginTop: 16 }}>The app ran into an error and stopped. Your saved data is not affected.</p>
      <pre style={{ marginTop: 16, whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 13, background: "#1f1f23", color: "#9a978f", padding: 12, borderRadius: 12 }}>
        {message}
        {digest ? `\nCode: ${digest}` : ""}
      </pre>
      <button type="button" onClick={() => retry()} style={{ marginTop: 16, height: 48, borderRadius: 12, background: "#ffd23f", color: "#0c0c0e", fontWeight: 600 }}>
        Try again
      </button>
      {cloudEnabled && (
        <button
          type="button"
          onClick={() => {
            if (!confirm("Remove the copy on this device and download it again from your account? Changes that were not uploaded yet are lost.")) return;
            clearDeviceCopy();
            location.reload();
          }}
          style={{ marginTop: 8, height: 48, borderRadius: 12, background: "#1f1f23", color: "#f3efe4" }}
        >
          Reload from my account
        </button>
      )}
    </main>
  );
}
