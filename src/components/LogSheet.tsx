"use client";

import { useMemo, useState } from "react";
import { addDays, relativeDay, todayKey } from "@/lib/dates";
import { hoursLabel, parseAmount } from "@/lib/format";
import { gameState, xpForEntry } from "@/lib/game";
import { useT } from "@/lib/i18n";
import { snapshot, useLife } from "@/lib/store";
import type { CharacterEffect } from "@/lib/store";
import type { TrackerId } from "@/lib/types";
import { Sheet } from "./Sheet";
import { Chips, Label, PrimaryButton, Stepper, TextInput } from "./ui";

const GYM_KINDS = ["Push", "Pull", "Legs", "Upper", "Lower", "Full body", "Cardio"] as const;
const MINUTES = [30, 45, 60, 75, 90, 120] as const;
const EXPENSE_CATS = ["Groceries", "Rent", "Eating out", "Transport", "Subscriptions", "Clothes", "Fun", "Other"] as const;
const INCOME_CATS = ["Salary", "Client", "Side job", "Gift", "Refund", "Other"] as const;
const TRACKER_COLORS: Record<TrackerId, string> = {
  gym: "var(--color-gym)",
  sport: "var(--color-sport)",
  sleep: "var(--color-sleep)",
  work: "var(--color-work)",
  finance: "var(--color-finance)",
  savings: "var(--color-savings)",
  invest: "var(--color-invest)",
};

function DateChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t, locale } = useT();
  const today = todayKey();
  const quick = [today, addDays(today, -1), addDays(today, -2)];
  const words = { today: t("common.today"), yesterday: t("common.yesterday") };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Chips label={t("log.day")} options={quick} value={quick.includes(value) ? value : null} onChange={onChange} format={(k) => relativeDay(k, today, words, locale)} />
      <input
        type="date"
        aria-label={t("log.otherDay")}
        max={today}
        value={value}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="h-10 rounded-full border border-line bg-ink px-3 text-[15px] text-ash"
      />
    </div>
  );
}

function MoneyInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useT();
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-ink px-4 focus-within:border-(--tc)">
      <span className="font-pixel text-[34px] text-ash">€</span>
      <input
        inputMode="decimal"
        aria-label={t("log.amount")}
        placeholder="0"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-16 w-full bg-transparent font-pixel text-[41px] text-bone placeholder:text-dim focus:outline-none"
      />
    </div>
  );
}

export function LogSheet({ tracker, onClose }: { tracker: TrackerId | null; onClose: () => void }) {
  const { t } = useT();
  return (
    <Sheet open={!!tracker} onClose={onClose} title={tracker ? t(`verb.${tracker}`) : ""} color={tracker ? TRACKER_COLORS[tracker] : undefined}>
      {tracker && <LogForm key={tracker} tracker={tracker} onDone={onClose} />}
    </Sheet>
  );
}

type InvestMode = "in" | "out" | "result";

function LogForm({ tracker, onDone }: { tracker: TrackerId; onDone: () => void }) {
  const { t, tMaybe } = useT();
  const addLog = useLife((s) => s.addLog);
  const fire = useLife((s) => s.fire);
  const settings = useLife((s) => s.settings);
  const pastSports = useLife((s) => s.logs.sport);

  const [date, setDate] = useState(todayKey());
  const [kind, setKind] = useState<string>("Push");
  const [sport, setSport] = useState("");
  const [minutes, setMinutes] = useState(60);
  const [km, setKm] = useState("");
  const [hours, setHours] = useState(tracker === "sleep" ? settings.sleepHours : 8);
  const [note, setNote] = useState("");
  const [txType, setTxType] = useState<"income" | "expense">("expense");
  const [category, setCategory] = useState<string>("Groceries");
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [investMode, setInvestMode] = useState<InvestMode>("in");
  const [rose, setRose] = useState<"up" | "down">("up");

  const switchType = (next: "income" | "expense") => {
    setTxType(next);
    setCategory(next === "expense" ? "Groceries" : "Salary");
  };

  // Sports you have logged before come first.
  const sportOptions = useMemo(() => {
    const seen = [...new Set(pastSports.map((l) => l.sport).reverse())];
    const defaults = t("sports.list").split(",");
    return [...seen, ...defaults.filter((s) => !seen.includes(s))].slice(0, 8);
  }, [pastSports, t]);

  const value = Math.abs(parseAmount(amount));
  const amountOk = Number.isFinite(value) && value > 0;
  const valid =
    tracker === "sport" ? sport.trim().length > 0 && minutes > 0
    : tracker === "gym" ? minutes > 0
    : tracker === "finance" || tracker === "savings" || tracker === "invest" ? amountOk
    : hours > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const before = gameState(snapshot(), todayKey()).level.level;
    let entry: Record<string, unknown>;
    let effect: CharacterEffect = "spark";
    switch (tracker) {
      case "gym":
        entry = { date, kind, minutes, note: note.trim() || undefined };
        addLog("gym", entry as never);
        effect = "flex";
        break;
      case "sport": {
        const dist = parseAmount(km);
        entry = { date, sport: sport.trim(), minutes, km: Number.isFinite(dist) && dist > 0 ? dist : undefined };
        addLog("sport", entry as never);
        effect = "flex";
        break;
      }
      case "sleep":
        entry = { date, hours };
        addLog("sleep", entry as never);
        effect = "zzz";
        break;
      case "work":
        entry = { date, hours, note: note.trim() || undefined };
        addLog("work", entry as never);
        break;
      case "finance":
        entry = { date, type: txType, amount: value, category, note: note.trim() || undefined };
        addLog("finance", entry as never);
        effect = txType === "income" ? "cash" : "spark";
        break;
      case "savings":
        entry = { date, amount: direction === "in" ? value : -value, note: note.trim() || undefined };
        addLog("savings", entry as never);
        effect = direction === "in" ? "cash" : "spark";
        break;
      case "invest": {
        const signed = investMode === "out" || (investMode === "result" && rose === "down") ? -value : value;
        entry = { date, amount: signed, type: investMode === "result" ? "result" : "move", note: note.trim() || undefined };
        addLog("invest", entry as never);
        effect = signed > 0 ? "cash" : "spark";
        break;
      }
    }
    const after = gameState(snapshot(), todayKey()).level.level;
    fire({
      effect,
      xp: xpForEntry(tracker, entry, settings),
      label: after > before ? t("toast.level", { n: after }) : t(`tracker.${tracker}`),
    });
    onDone();
  };

  const minuteLabel = (m: number) => t("log.minutes", { n: m });

  return (
    <form onSubmit={submit} className="space-y-5">
      {tracker === "gym" && (
        <>
          <div>
            <Label>{t("log.whatTrain")}</Label>
            <Chips label={t("log.whatTrain")} options={GYM_KINDS} value={kind} onChange={setKind} format={(k) => tMaybe("gymKind", k)} />
          </div>
          <div>
            <Label>{t("log.howLong")}</Label>
            <Chips label={t("log.howLong")} options={MINUTES} value={minutes} onChange={setMinutes} format={minuteLabel} />
          </div>
        </>
      )}

      {tracker === "sport" && (
        <>
          <div>
            <Label htmlFor="sport">{t("log.whichSport")}</Label>
            <TextInput id="sport" value={sport} onChange={(e) => setSport(e.target.value)} placeholder={t("log.sportPlaceholder")} autoComplete="off" />
            <div className="mt-2">
              <Chips label={t("log.whichSport")} options={sportOptions} value={sportOptions.includes(sport) ? sport : null} onChange={setSport} />
            </div>
          </div>
          <div>
            <Label>{t("log.howLong")}</Label>
            <Chips label={t("log.howLong")} options={MINUTES} value={minutes} onChange={setMinutes} format={minuteLabel} />
          </div>
          <div>
            <Label htmlFor="km">{t("log.distance")}</Label>
            <TextInput id="km" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="5,2" />
          </div>
        </>
      )}

      {tracker === "sleep" && (
        <div>
          <Label>{t("log.sleptHow")}</Label>
          <div className="flex flex-col items-center gap-4 rounded-xl bg-ink py-5">
            <Stepper label={t("log.hoursSlept")} value={hours} onChange={setHours} step={0.25} min={0.25} max={16} format={hoursLabel} />
            <input type="range" aria-label={t("log.hoursSlept")} min={2} max={12} step={0.25} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-[80%]" />
            <p className="text-[13px] text-ash">{t("log.sleepGoal", { h: hoursLabel(settings.sleepHours) })}</p>
          </div>
        </div>
      )}

      {tracker === "work" && (
        <>
          <div>
            <Label>{t("log.hoursWorked")}</Label>
            <div className="flex justify-center rounded-xl bg-ink py-5">
              <Stepper label={t("log.hoursWorkedLabel")} value={hours} onChange={setHours} step={0.5} min={0.5} max={18} format={hoursLabel} />
            </div>
          </div>
          <div>
            <Label htmlFor="note">{t("log.whatOn")}</Label>
            <TextInput id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("log.workPlaceholder")} />
          </div>
        </>
      )}

      {tracker === "finance" && (
        <>
          <Chips label={t("log.type")} options={["expense", "income"] as const} value={txType} onChange={switchType} format={(x) => (x === "expense" ? t("log.moneyOut") : t("log.moneyIn"))} />
          <MoneyInput value={amount} onChange={setAmount} />
          <div>
            <Label>{t("log.category")}</Label>
            <Chips label={t("log.category")} options={txType === "expense" ? EXPENSE_CATS : INCOME_CATS} value={category} onChange={setCategory} format={(c) => tMaybe("cat", c)} />
          </div>
          <div>
            <Label htmlFor="note">{t("log.note")}</Label>
            <TextInput id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("log.notePlaceholder")} />
          </div>
        </>
      )}

      {tracker === "savings" && (
        <>
          <Chips label={t("log.direction")} options={["in", "out"] as const} value={direction} onChange={setDirection} format={(d) => (d === "in" ? t("log.intoSavings") : t("log.outOfSavings"))} />
          <MoneyInput value={amount} onChange={setAmount} />
          <p className="text-[13px] text-ash">{direction === "in" ? t("log.intoSavingsHint") : t("log.outOfSavingsHint")}</p>
          <div>
            <Label htmlFor="note">{t("log.note")}</Label>
            <TextInput id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("log.savingsPlaceholder")} />
          </div>
        </>
      )}

      {tracker === "invest" && (
        <>
          <Chips
            label={t("log.type")}
            options={["in", "out", "result"] as const}
            value={investMode}
            onChange={setInvestMode}
            format={(m) => (m === "in" ? t("log.invest") : m === "out" ? t("log.withdraw") : t("log.valueChange"))}
          />
          {investMode === "result" && (
            <Chips label={t("log.valueChange")} options={["up", "down"] as const} value={rose} onChange={setRose} format={(r) => (r === "up" ? t("log.rose") : t("log.fell"))} />
          )}
          <MoneyInput value={amount} onChange={setAmount} />
          <p className="text-[13px] text-ash">
            {investMode === "in" ? t("log.investHint") : investMode === "out" ? t("log.withdrawHint") : t("log.valueChangeHint")}
          </p>
          <div>
            <Label htmlFor="note">{t("log.note")}</Label>
            <TextInput id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("log.investPlaceholder")} />
          </div>
        </>
      )}

      <div>
        <Label>{tracker === "sleep" ? t("log.wokeUp") : t("log.when")}</Label>
        <DateChips value={date} onChange={setDate} />
      </div>

      <PrimaryButton type="submit" disabled={!valid}>
        {t("common.save")}
      </PrimaryButton>
    </form>
  );
}
