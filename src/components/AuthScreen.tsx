"use client";

import { useState } from "react";
import { Character } from "./Character";
import { Label, PrimaryButton, TextInput } from "./ui";
import { rememberLang, useT } from "@/lib/i18n";
import type { T } from "@/lib/i18n";
import { useLife } from "@/lib/store";
import { supabase } from "@/lib/supabase";

type Tab = "login" | "signup" | "forgot";

const LOOK = { stage: 0, tier: 0, bills: 0, floor: 0, energy: "ok", aura: false, skin: 1, hair: 0 } as const;

/** Turns the server's English error text into something that says what to do. */
function explain(message: string, t: T): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return t("auth.errInvalid");
  if (m.includes("already registered") || m.includes("already been registered")) return t("auth.exists");
  if (m.includes("rate limit") || m.includes("too many")) return t("auth.errRate");
  if (m.includes("password") && (m.includes("weak") || m.includes("least"))) return t("auth.errWeak");
  if (m.includes("email not confirmed")) return t("auth.errUnconfirmed");
  if (m.includes("valid email") || m.includes("invalid email")) return t("auth.errEmail");
  if (m.includes("fetch") || m.includes("network")) return t("auth.errNetwork");
  return message;
}

export function AuthScreen({ mode, onRecovered, initialError = "" }: { mode: "login" | "recovery"; onRecovered: () => void; initialError?: string }) {
  const { t, lang } = useT();
  const setSettings = useLife((s) => s.setSettings);
  const [tab, setTab] = useState<Tab>(initialError ? "forgot" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [info, setInfo] = useState("");

  const sb = supabase;
  if (!sb) return null;

  const switchTab = (next: Tab) => {
    setTab(next);
    setError("");
    setInfo("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sb) return;
    setError("");
    setInfo("");
    const mail = email.trim();

    if (mode === "recovery") {
      if (password.length < 8) return setError(t("auth.shortPassword"));
      setBusy(true);
      const { error: err } = await sb.auth.updateUser({ password });
      setBusy(false);
      if (err) return setError(explain(err.message, t));
      onRecovered();
      return;
    }

    if (!mail) return setError(t("auth.enterEmail"));
    setBusy(true);
    try {
      if (tab === "login") {
        const { error: err } = await sb.auth.signInWithPassword({ email: mail, password });
        if (err) setError(explain(err.message, t));
      } else if (tab === "signup") {
        if (password.length < 8) return setError(t("auth.shortPassword"));
        const { data, error: err } = await sb.auth.signUp({ email: mail, password });
        if (err) setError(explain(err.message, t));
        else if (data.user && data.user.identities?.length === 0) setError(t("auth.exists"));
        else if (!data.session) setInfo(t("auth.confirmSent", { email: mail }));
      } else {
        const { error: err } = await sb.auth.resetPasswordForEmail(mail, { redirectTo: window.location.origin });
        if (err) setError(explain(err.message, t));
        else setInfo(t("auth.resetSent", { email: mail }));
      }
    } catch (err) {
      setError(explain(err instanceof Error ? err.message : t("auth.errGeneric"), t));
    } finally {
      setBusy(false);
    }
  };

  const recovery = mode === "recovery";
  const heading = recovery ? t("auth.newPassword") : tab === "login" ? t("auth.login") : tab === "signup" ? t("auth.signup") : t("auth.reset");
  const pickLang = (choice: "nl" | "en") => {
    rememberLang(choice);
    setSettings({ language: choice });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-[calc(24px+env(safe-area-inset-top))]">
      <div className="mb-4 flex justify-end gap-1" role="radiogroup" aria-label="Language / Taal">
        {(["nl", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={lang === l}
            onClick={() => pickLang(l)}
            className={`h-9 rounded-full px-3 text-[13px] font-medium ${lang === l ? "bg-pit text-bone" : "text-ash hover:text-bone"}`}
          >
            {l === "nl" ? "Nederlands" : "English"}
          </button>
        ))}
      </div>
      <div className="stage-dots mx-auto mb-6 rounded-[22px] bg-coal px-6 pt-3">
        <Character look={LOOK} width={150} still label={t("auth.characterLabel")} />
      </div>
      <h1 className="font-pixel text-[41px] leading-none">Life</h1>
      <p className="mb-6 mt-2 text-ash">{t("auth.tagline")}</p>

      {!recovery && (
        <div role="tablist" aria-label={t("auth.account")} className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-coal p-1">
          {(["login", "signup"] as const).map((k) => {
            const on = tab === k || (k === "login" && tab === "forgot");
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => switchTab(k)}
                className={`h-11 rounded-lg font-medium transition-colors ${on ? "bg-pit text-bone" : "text-ash hover:text-bone"}`}
              >
                {k === "login" ? t("auth.login") : t("auth.signup")}
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        <h2 className="sr-only">{heading}</h2>
        {!recovery && (
          <div>
            <Label htmlFor="email">{t("auth.email")}</Label>
            <TextInput id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" autoCorrect="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        )}
        {(recovery || tab !== "forgot") && (
          <div>
            <Label htmlFor="password">{recovery ? t("auth.choosePassword") : t("auth.password")}</Label>
            <TextInput
              id="password"
              type="password"
              autoComplete={recovery || tab === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {(tab === "signup" || recovery) && <p className="mt-1.5 text-[13px] text-ash">{t("auth.min8")}</p>}
          </div>
        )}

        <p role="alert" className="min-h-5 text-[14px] text-bad">{error}</p>
        {info && <p role="status" className="rounded-xl bg-coal p-3 text-[14px] text-bone">{info}</p>}

        <PrimaryButton type="submit" disabled={busy}>
          {busy ? t("auth.oneMoment") : recovery ? t("auth.savePassword") : tab === "login" ? t("auth.login") : tab === "signup" ? t("auth.signup") : t("auth.sendReset")}
        </PrimaryButton>

        {!recovery && tab === "login" && (
          <button type="button" onClick={() => switchTab("forgot")} className="h-11 w-full text-[14px] text-ash underline underline-offset-4 hover:text-bone">
            {t("auth.forgot")}
          </button>
        )}
        {!recovery && tab === "forgot" && (
          <button type="button" onClick={() => switchTab("login")} className="h-11 w-full text-[14px] text-ash underline underline-offset-4 hover:text-bone">
            {t("auth.backToLogin")}
          </button>
        )}
      </form>
    </main>
  );
}
