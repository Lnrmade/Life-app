"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useAuth } from "@/components/AuthContext";
import { Character } from "@/components/Character";
import { PixelIcon } from "@/components/PixelIcon";
import { Label, Stepper, TextInput } from "@/components/ui";
import { requestWipe, syncNow, useSyncStatus } from "@/lib/cloud";
import { todayKey } from "@/lib/dates";
import { demoData } from "@/lib/demo";
import { hoursLabel, parseAmount } from "@/lib/format";
import { gameState } from "@/lib/game";
import { rememberLang, useT } from "@/lib/i18n";
import { snapshot, useLife } from "@/lib/store";
import { cloudEnabled, supabase } from "@/lib/supabase";
import { EMPTY_DATA } from "@/lib/types";
import type { Language, LifeData, Settings } from "@/lib/types";

const SKINS = ["#f2c9a4", "#e0a676", "#c0875a", "#8a583a"];
const HAIRS = ["#1c1b20", "#4b2e1c", "#b78338", "#8a8a90"];

type EuroKey = "openingCash" | "openingSavings" | "savingsGoal" | "openingInvestments" | "investGoal" | "richTarget";

function EuroField({ id, label, hint, field }: { id: string; label: string; hint?: string; field: EuroKey }) {
  const stored = useLife((s) => s.settings[field]) ?? 0;
  const setSettings = useLife((s) => s.setSettings);
  const [text, setText] = useState(String(stored).replace(".", ","));
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ash">€</span>
        <TextInput
          id={id}
          inputMode="decimal"
          className="pl-9"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseAmount(e.target.value);
            if (Number.isFinite(v)) setSettings({ [field]: v } as Partial<Settings>);
          }}
        />
      </div>
      {hint && <p className="mt-1.5 text-[13px] text-ash">{hint}</p>}
    </div>
  );
}

export default function SettingsPage() {
  const { t, lang } = useT();
  const settings = useLife((s) => s.settings);
  const logs = useLife((s) => s.logs);
  const setSettings = useLife((s) => s.setSettings);
  const replaceAll = useLife((s) => s.replaceAll);
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const look = gameState({ logs, settings }, todayKey()).look;
  const { user, offline } = useAuth();
  const sync = useSyncStatus();
  const [busy, setBusy] = useState(false);

  const syncLine =
    offline || sync.state === "offline" ? t("settings.offline")
    : sync.state === "syncing" ? t("settings.syncing")
    : sync.state === "error" ? t("settings.syncError", { error: sync.error ?? "" })
    : sync.lastAt ? t("settings.synced", { time: new Date(sync.lastAt).toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" }) })
    : t("settings.notSynced");

  const chooseLanguage = (choice: Language) => {
    rememberLang(choice);
    setSettings({ language: choice });
  };

  const signOut = async () => {
    if (!supabase) return;
    setBusy(true);
    await syncNow();
    const unsent = useSyncStatus.getState().state !== "idle";
    if (unsent && !confirm(t("settings.confirmLogout"))) {
      setBusy(false);
      return;
    }
    await supabase.auth.signOut();
  };

  const deleteAccount = async () => {
    if (!supabase) return;
    if (!confirm(t("settings.confirmDelete"))) return;
    setBusy(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setBusy(false);
      setMessage(t("settings.deleteFailed", { error: error.message }));
      return;
    }
    requestWipe();
    await supabase.auth.signOut({ scope: "local" });
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `life-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMessage(t("settings.backupDownloaded"));
  };

  const importData = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as LifeData;
      if (!data || typeof data !== "object" || !data.logs) throw new Error("not a backup");
      replaceAll(data);
      setMessage(t("settings.backupRestored"));
    } catch {
      setMessage(t("settings.notBackup"));
    }
  };

  const languages: { value: Language; label: string }[] = [
    { value: "auto", label: t("settings.langAuto") },
    { value: "nl", label: "Nederlands" },
    { value: "en", label: "English" },
  ];

  return (
    <main className="mx-auto max-w-[640px]">
      <header className="mb-5 flex items-center gap-3">
        <Link href="/" aria-label={t("common.back")} className="grid size-11 shrink-0 place-items-center rounded-full bg-coal text-ash hover:text-bone">
          <PixelIcon name="back" size={14} />
        </Link>
        <h1 className="font-pixel text-[34px] leading-none">{t("settings.title")}</h1>
      </header>

      <section className="mb-4 rounded-[20px] bg-coal p-4">
        <h2 className="mb-3 font-pixel text-[23px] leading-none">{t("settings.language")}</h2>
        <div role="radiogroup" aria-label={t("settings.language")} className="grid grid-cols-3 gap-1 rounded-xl bg-ink p-1">
          {languages.map((l) => {
            const on = (settings.language ?? "auto") === l.value;
            return (
              <button
                key={l.value}
                type="button"
                role="radio"
                aria-checked={on}
                lang={l.value === "auto" ? lang : l.value}
                onClick={() => chooseLanguage(l.value)}
                className={`h-11 min-w-0 truncate rounded-lg px-2 text-[14px] font-medium transition-colors ${on ? "bg-pit text-bone" : "text-ash hover:text-bone"}`}
              >
                {l.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mb-4 rounded-[20px] bg-coal p-4">
        <h2 className="mb-3 font-pixel text-[23px] leading-none">{t("settings.account")}</h2>
        {cloudEnabled && user ? (
          <div className="space-y-3">
            <div className="min-w-0">
              <div className="truncate font-medium">{user.email}</div>
              <p role="status" className="text-[14px] text-ash">{syncLine}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void syncNow()} disabled={sync.state === "syncing"} className="h-12 rounded-xl bg-pit px-2 font-medium hover:bg-line disabled:opacity-40">
                {t("settings.syncNow")}
              </button>
              <button type="button" onClick={() => void signOut()} disabled={busy} className="h-12 rounded-xl bg-pit px-2 font-medium hover:bg-line disabled:opacity-40">
                {t("settings.logout")}
              </button>
            </div>
            <button type="button" onClick={() => void deleteAccount()} disabled={busy} className="h-11 w-full text-[14px] text-bad underline underline-offset-4 disabled:opacity-40">
              {t("settings.deleteAccount")}
            </button>
          </div>
        ) : (
          <p className="text-[14px] text-ash">{t("settings.noAccounts")}</p>
        )}
      </section>

      <section className="rounded-[20px] bg-coal p-4">
        <h2 className="mb-3 font-pixel text-[23px] leading-none">{t("settings.character")}</h2>
        <div className="flex items-center gap-4">
          <div className="stage-dots shrink-0 rounded-xl bg-ink">
            <Character look={look} width={110} />
          </div>
          <div className="min-w-0 space-y-4">
            <Swatches label={t("settings.skin")} colors={SKINS} value={settings.skin} onChange={(skin) => setSettings({ skin })} />
            <Swatches label={t("settings.hair")} colors={HAIRS} value={settings.hair} onChange={(hair) => setSettings({ hair })} />
            <Link href="/evolution" className="inline-block text-[14px] text-bone underline underline-offset-4">
              {t("settings.evolution")}
            </Link>
          </div>
        </div>
      </section>

      <section className="mt-4 space-y-4 rounded-[20px] bg-coal p-4">
        <h2 className="font-pixel text-[23px] leading-none">{t("settings.money")}</h2>
        <EuroField id="cash" field="openingCash" label={t("settings.cashStart")} hint={t("settings.cashHint")} />
        <EuroField id="saved" field="openingSavings" label={t("settings.savingsStart")} />
        <EuroField id="savingsGoal" field="savingsGoal" label={t("settings.savingsGoal")} />
        <EuroField id="invested" field="openingInvestments" label={t("settings.investStart")} hint={t("settings.investHint")} />
        <EuroField id="investGoal" field="investGoal" label={t("settings.investGoal")} />
        <EuroField id="rich" field="richTarget" label={t("settings.rich")} hint={t("settings.richHint")} />
      </section>

      <section className="mt-4 space-y-4 rounded-[20px] bg-coal p-4">
        <h2 className="font-pixel text-[23px] leading-none">{t("settings.goals")}</h2>
        <Row text={t("settings.gymWeek")}>
          <Stepper label={t("settings.gymWeek")} value={settings.gymPerWeek} min={1} max={14} onChange={(v) => setSettings({ gymPerWeek: v })} />
        </Row>
        <Row text={t("settings.sportWeek")}>
          <Stepper label={t("settings.sportWeek")} value={settings.sportPerWeek} min={1} max={14} onChange={(v) => setSettings({ sportPerWeek: v })} />
        </Row>
        <Row text={t("settings.sleepNight")}>
          <Stepper label={t("settings.sleepNight")} value={settings.sleepHours} min={5} max={10} step={0.5} format={hoursLabel} onChange={(v) => setSettings({ sleepHours: v })} />
        </Row>
        <Row text={t("settings.workWeek")}>
          <Stepper label={t("settings.workWeek")} value={settings.workHoursPerWeek} min={5} max={90} step={5} format={(v) => `${v}h`} onChange={(v) => setSettings({ workHoursPerWeek: v })} />
        </Row>
      </section>

      <section className="mt-4 rounded-[20px] bg-coal p-4">
        <h2 className="mb-2 font-pixel text-[23px] leading-none">{t("settings.data")}</h2>
        <p className="mb-4 text-[14px] text-ash">{user ? t("settings.dataCloud") : t("settings.dataLocal")}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={exportData} className="min-h-12 rounded-xl bg-pit px-2 py-2 font-medium hover:bg-line">
            {t("settings.download")}
          </button>
          <button type="button" onClick={() => file.current?.click()} className="min-h-12 rounded-xl bg-pit px-2 py-2 font-medium hover:bg-line">
            {t("settings.restore")}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm(user ? t("settings.confirmExampleCloud") : t("settings.confirmExampleLocal"))) {
                replaceAll({ ...demoData(), settings: { ...demoData().settings, language: settings.language } });
                setMessage(t("settings.exampleLoaded"));
              }
            }}
            className="min-h-12 rounded-xl bg-pit px-2 py-2 font-medium hover:bg-line"
          >
            {t("settings.example")}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm(user ? t("settings.confirmEraseCloud") : t("settings.confirmEraseLocal"))) {
                replaceAll({ ...EMPTY_DATA, settings: { ...EMPTY_DATA.settings, language: settings.language } });
                setMessage(t("settings.erased"));
              }
            }}
            className="min-h-12 rounded-xl bg-pit px-2 py-2 font-medium text-bad hover:bg-line"
          >
            {t("settings.erase")}
          </button>
        </div>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importData(f);
            e.target.value = "";
          }}
        />
        <p role="status" className="mt-3 min-h-5 text-[14px] text-cash">
          {message}
        </p>
      </section>
    </main>
  );
}

function Row({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <span className="text-[15px]">{text}</span>
      {children}
    </div>
  );
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div>
      <div className="mb-1.5 text-[13px] text-ash">{label}</div>
      <div className="flex gap-2" role="radiogroup" aria-label={label}>
        {colors.map((c, i) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${label} ${i + 1}`}
            onClick={() => onChange(i)}
            className={`size-9 rounded-lg ${value === i ? "ring-2 ring-bone ring-offset-2 ring-offset-coal" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
