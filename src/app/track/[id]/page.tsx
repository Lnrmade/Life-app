"use client";

import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Heatmap } from "@/components/Heatmap";
import { LogSheet } from "@/components/LogSheet";
import { PixelIcon } from "@/components/PixelIcon";
import { Bar, PrimaryButton, Stepper, Tile } from "@/components/ui";
import { addDays, relativeDay, todayKey, weekStart } from "@/lib/dates";
import { hoursLabel, money, moneyTight, n1, parseAmount } from "@/lib/format";
import { TRACKERS, dayValues, moneyFrom, summarize } from "@/lib/game";
import { useT } from "@/lib/i18n";
import type { Key } from "@/lib/i18n";
import { useLife } from "@/lib/store";
import type { GymLog, InvestTx, MoneyTx, SavingsTx, Settings, SleepLog, SportLog, TrackerId, WorkLog } from "@/lib/types";

type AnyLog = GymLog | SportLog | SleepLog | WorkLog | MoneyTx | SavingsTx | InvestTx;

export default function TrackerPage() {
  const { id } = useParams<{ id: string }>();
  if (!TRACKERS.some((t) => t.id === id)) notFound();
  return <Tracker id={id as TrackerId} />;
}

function Tracker({ id }: { id: TrackerId }) {
  const meta = TRACKERS.find((t) => t.id === id)!;
  const { t, tMaybe, locale } = useT();
  const logs = useLife((s) => s.logs);
  const settings = useLife((s) => s.settings);
  const setSettings = useLife((s) => s.setSettings);
  const removeLog = useLife((s) => s.removeLog);
  const [logging, setLogging] = useState(false);
  const [shown, setShown] = useState(30);

  const today = todayKey();
  const words = { today: t("common.today"), yesterday: t("common.yesterday") };
  const sum = summarize(id, { logs, settings }, today, locale);
  const values = useMemo(() => dayValues(id, logs, settings), [id, logs, settings]);
  const history = useMemo(
    () => [...((logs[id] ?? []) as AnyLog[])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [logs, id],
  );

  const monday = weekStart(today);
  const last30 = addDays(today, -29);
  const wallet = moneyFrom(logs, settings, today);

  const tiles: { value: string; label: string }[] = (() => {
    switch (id) {
      case "gym": {
        const week = logs.gym.filter((l) => l.date >= monday).length;
        const mins = logs.gym.reduce((s, l) => s + l.minutes, 0);
        return [
          { value: `${week}/${settings.gymPerWeek}`, label: t("track.thisWeek") },
          { value: String(logs.gym.length), label: t("track.workouts") },
          { value: `${Math.round(mins / 60)}h`, label: t("track.underBar") },
        ];
      }
      case "sport": {
        const week = logs.sport.filter((l) => l.date >= monday).length;
        const km = logs.sport.reduce((s, l) => s + (l.km ?? 0), 0);
        return [
          { value: `${week}/${settings.sportPerWeek}`, label: t("track.thisWeek") },
          { value: String(logs.sport.length), label: t("track.sessions") },
          { value: `${n1(km)} km`, label: t("track.distance") },
        ];
      }
      case "sleep": {
        const avg = (rows: SleepLog[]) => (rows.length ? rows.reduce((s, l) => s + l.hours, 0) / rows.length : null);
        const a7 = avg(logs.sleep.filter((l) => l.date >= addDays(today, -6)));
        const a30 = avg(logs.sleep.filter((l) => l.date >= last30));
        const hit = logs.sleep.filter((l) => l.date >= last30 && l.hours >= settings.sleepHours - 0.25).length;
        return [
          { value: a7 === null ? "–" : hoursLabel(Math.round(a7 * 4) / 4), label: t("track.avg7") },
          { value: a30 === null ? "–" : hoursLabel(Math.round(a30 * 4) / 4), label: t("track.avg30") },
          { value: String(hit), label: t("track.nightsOnGoal") },
        ];
      }
      case "work": {
        const week = logs.work.filter((l) => l.date >= monday).reduce((s, l) => s + l.hours, 0);
        const month = logs.work.filter((l) => l.date >= last30).reduce((s, l) => s + l.hours, 0);
        const total = logs.work.reduce((s, l) => s + l.hours, 0);
        return [
          { value: `${n1(week)}h`, label: t("track.ofWeek", { h: settings.workHoursPerWeek }) },
          { value: `${n1(month)}h`, label: t("track.last30") },
          { value: `${Math.round(total)}h`, label: t("track.allTime") },
        ];
      }
      case "finance":
        return [
          { value: moneyTight(wallet.cash), label: t("track.cash") },
          { value: moneyTight(wallet.monthIn), label: t("track.inMonth") },
          { value: moneyTight(wallet.monthOut), label: t("track.outMonth") },
        ];
      case "savings":
        return [
          { value: moneyTight(wallet.saved), label: t("track.saved") },
          { value: `${Math.round(sum.progress * 100)}%`, label: t("track.ofGoal") },
          { value: moneyTight(Math.max(0, settings.savingsGoal - wallet.saved)), label: t("track.toGo") },
        ];
      case "invest":
        return [
          { value: moneyTight(wallet.invested), label: t("track.invested") },
          { value: moneyTight(wallet.putIn), label: t("track.putIn") },
          { value: `${wallet.investResult >= 0 ? "+" : "−"}${moneyTight(Math.abs(wallet.investResult))}`, label: t("track.result") },
        ];
    }
  })();

  const describe = (l: AnyLog): { main: string; sub?: string; amount?: { text: string; good: boolean } } => {
    const signed = (n: number) => `${n >= 0 ? "+" : "−"}${money(Math.abs(n))}`;
    switch (id) {
      case "gym": { const g = l as GymLog; return { main: tMaybe("gymKind", g.kind), sub: [t("log.minutes", { n: g.minutes }), g.note].filter(Boolean).join(", ") }; }
      case "sport": { const s = l as SportLog; return { main: s.sport, sub: [t("log.minutes", { n: s.minutes }), s.km ? `${n1(s.km)} km` : ""].filter(Boolean).join(", ") }; }
      case "sleep": return { main: hoursLabel((l as SleepLog).hours) };
      case "work": { const w = l as WorkLog; return { main: hoursLabel(w.hours), sub: w.note }; }
      case "finance": {
        const x = l as MoneyTx;
        return { main: tMaybe("cat", x.category), sub: x.note, amount: { text: signed(x.type === "income" ? x.amount : -x.amount), good: x.type === "income" } };
      }
      case "savings": {
        const x = l as SavingsTx;
        return { main: x.amount >= 0 ? t("track.intoSavings") : t("track.outOfSavings"), sub: x.note, amount: { text: signed(x.amount), good: x.amount >= 0 } };
      }
      case "invest": {
        const x = l as InvestTx;
        const main = x.type === "result" ? t("track.investResult") : x.amount >= 0 ? t("track.investIn") : t("track.investOut");
        return { main, sub: x.note, amount: { text: signed(x.amount), good: x.amount >= 0 } };
      }
    }
  };

  const goal = (() => {
    switch (id) {
      case "gym": return <GoalRow text={t("track.goalGym")}><Stepper label={t("track.goalGym")} value={settings.gymPerWeek} min={1} max={14} onChange={(v) => setSettings({ gymPerWeek: v })} /></GoalRow>;
      case "sport": return <GoalRow text={t("track.goalSport")}><Stepper label={t("track.goalSport")} value={settings.sportPerWeek} min={1} max={14} onChange={(v) => setSettings({ sportPerWeek: v })} /></GoalRow>;
      case "sleep": return <GoalRow text={t("track.goalSleep")}><Stepper label={t("track.goalSleep")} value={settings.sleepHours} min={5} max={10} step={0.5} format={hoursLabel} onChange={(v) => setSettings({ sleepHours: v })} /></GoalRow>;
      case "work": return <GoalRow text={t("track.goalWork")}><Stepper label={t("track.goalWork")} value={settings.workHoursPerWeek} min={5} max={90} step={5} format={(v) => `${v}h`} onChange={(v) => setSettings({ workHoursPerWeek: v })} /></GoalRow>;
      case "savings": return <EuroGoal field="savingsGoal" label={t("track.goalSavings")} />;
      case "invest": return <EuroGoal field="investGoal" label={t("track.goalInvest")} />;
      case "finance": return null;
    }
  })();

  return (
    <main className="mx-auto max-w-[640px]" style={{ "--tc": meta.color } as React.CSSProperties}>
      <header className="mb-5 flex items-center gap-3">
        <Link href="/" aria-label={t("common.back")} className="grid size-11 shrink-0 place-items-center rounded-full bg-coal text-ash hover:text-bone">
          <PixelIcon name="back" size={14} />
        </Link>
        <span className="shrink-0 text-(--tc)">
          <PixelIcon name={id} size={22} />
        </span>
        <div className="min-w-0">
          <h1 className="truncate font-pixel text-[34px] leading-none">{t(`tracker.${id}`)}</h1>
          <p className="mt-1 truncate text-[13px] text-ash">{t(...sum.line)}</p>
        </div>
      </header>

      <section className="rounded-[20px] bg-coal p-4">
        <div className="mb-4 grid grid-cols-3 gap-2">
          {tiles.map((tile) => (
            <Tile key={tile.label} value={tile.value} label={tile.label} />
          ))}
        </div>
        {(id === "savings" || id === "invest") && (
          <div className="mb-4">
            <Bar value={sum.progress} height={12} />
          </div>
        )}
        <Heatmap values={values} today={today} weeks={20} color={meta.color} labels gap={4} />
        <PrimaryButton className="mt-4" onClick={() => setLogging(true)}>
          {t(`verb.${id}`)}
        </PrimaryButton>
      </section>

      <section className="mt-4 rounded-[20px] bg-coal p-4">
        <h2 className="mb-3 font-pixel text-[23px] leading-none">{t("track.goal")}</h2>
        {goal}
        {(id === "finance" || id === "savings" || id === "invest") && (
          <p className={`text-[14px] text-ash ${goal ? "mt-3" : ""}`}>
            {t("track.moneyNote")}{" "}
            <Link href="/settings" className="text-bone underline underline-offset-4">
              {t("track.settingsLink")}
            </Link>
            .
          </p>
        )}
      </section>

      <section className="mt-4 rounded-[20px] bg-coal p-4">
        <h2 className="mb-1 font-pixel text-[23px] leading-none">{t("track.history")}</h2>
        {history.length === 0 ? (
          <p className="pt-2 text-[14px] text-ash">{t("track.empty")}</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.slice(0, shown).map((l) => {
              const d = describe(l);
              const day = relativeDay(l.date, today, words, locale);
              return (
                <li key={l.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{d.main}</div>
                    <div className="truncate text-[13px] text-ash">
                      {day}
                      {d.sub ? `, ${d.sub}` : ""}
                    </div>
                  </div>
                  {d.amount && (
                    <div className={`shrink-0 font-pixel text-[22px] tabular-nums ${d.amount.good ? "text-savings" : "text-bone"}`}>{d.amount.text}</div>
                  )}
                  <button
                    type="button"
                    aria-label={t("track.deleteEntry", { day })}
                    onClick={() => removeLog(id, l.id)}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-dim hover:bg-pit hover:text-bad"
                  >
                    <PixelIcon name="trash" size={13} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {history.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + 50)} className="mt-2 h-11 w-full rounded-xl bg-pit text-[14px] text-ash hover:text-bone">
            {t("track.older")}
          </button>
        )}
      </section>

      <LogSheet tracker={logging ? id : null} onClose={() => setLogging(false)} />
    </main>
  );
}

function GoalRow({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-[15px] text-ash">{text}</span>
      {children}
    </div>
  );
}

/** A euro goal you can type straight into, kept here so you do not have to go to settings. */
function EuroGoal({ field, label }: { field: keyof Pick<Settings, "savingsGoal" | "investGoal">; label: Key | string }) {
  const stored = useLife((s) => s.settings[field]);
  const setSettings = useLife((s) => s.setSettings);
  const [text, setText] = useState(String(stored).replace(".", ","));
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-[15px] text-ash">{label}</span>
      <span className="relative w-[150px]">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash">€</span>
        <input
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = parseAmount(e.target.value);
            if (Number.isFinite(v) && v >= 0) setSettings({ [field]: v });
          }}
          className="h-12 w-full rounded-xl border border-line bg-ink pl-8 pr-3 text-right font-pixel text-[22px] text-bone focus:border-(--tc) focus:outline-none"
        />
      </span>
    </label>
  );
}

export type { TrackerId };
