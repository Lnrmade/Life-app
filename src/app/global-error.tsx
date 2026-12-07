"use client";

import { useEffect } from "react";
import "@fontsource/jersey-25";
import "./globals.css";
import { ErrorScreen } from "@/components/ErrorScreen";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ background: "#0c0c0e", color: "#f3efe4" }}>
        <title>Life</title>
        <ErrorScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
