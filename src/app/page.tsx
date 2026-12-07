"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Character } from "@/components/Character";
import { Heatmap } from "@/components/Heatmap";
import { LogSheet } from "@/components/LogSheet";
import { PixelIcon } from "@/components/PixelIcon";
import { Bar } from "@/components/ui";
import { prettyDate, todayKey } from "@/lib/dates";
import { money, n1 } from "@/lib/format";
import { DETRAIN_DAYS, TRACKERS, dayValues, gameState, summarize } from "@/lib/game";
import { useT } from "@/lib/i18n";
import { useLife } from "@/lib/store";
import type { TrackerId } from "@/lib/types";

export default function Home() {
  const logs = useLife((s) => s.logs);
  const settings = useLife((s) => s.settings);
  const event = useLife((s) => s.event);
  const [logging, setLogging] = useState<TrackerId | null>(null);
  const { t, locale } = useT();

  // After a log, bring the character into view so you see him react.
  useEffect(() => {
    if (event && Date.now() - event.at < 500) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [event]);

  const today = todayKey();
  const game = useMemo(() => gameState({ logs, settings }, today), [logs, settings, today]);
  const { level, body, money: wallet, wealth, sleep, streak, look } = game;
  const isNew = game.xp.total === 0 && wallet.total === 0;

  const bodyName = (i: number) => t(`body.${i}` as "body.0");
  const wealthName = (i: number) => t(`wealth.${i}` as "wealth.0");
  const bodyHint = body.lost > 0
    ? t("home.bodyLost", { n: body.idleDays })
    : body.nextAt !== null
      ? t("home.bodyNext", { xp: (body.nextAt - body.xp).toLocaleString("nl-NL"), stage: bodyName(body.earned + 1) })
      : t("home.bodyTop");
  const moneyHint = wealth.nextAt !== null
    ? t("home.moneyNext", { amount: money(Math.max(0, wealth.nextAt - wallet.total)), tier: wealthName(wealth.tier + 1) })
    : t("home.moneyTop");
  const sleepHint = sleep.avg === null ? t("home.sleepNone") : t("home.sleepAvg", { h: n1(sleep.avg) });
  const energyName = t(`energy.${look.energy}`);

  return (
    <main>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate font-pixel text-[27px] leading-none min-[400px]:text-[32px]">
          {t("home.today")}
          <span className="text-ash">, {prettyDate(today, undefined, locale)}</span>
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          {streak > 0 && (
            <div className="flex h-11 items-center gap-1.5 rounded-full bg-coal px-3 font-pixel text-[21px] text-cash" title={t("home.streak", { n: streak })}>
              <PixelIcon name="flame" size={14} />
              <span aria-hidden="true">{streak}</span>
              <span className="sr-only">{t("home.streak", { n: streak })}</span>
            </div>
          )}
          <Link href="/settings" aria-label={t("home.settings")} className="grid size-11 place-items-center rounded-full bg-coal text-ash hover:text-bone">
            <PixelIcon name="gear" size={16} />
          </Link>
        </div>
      </header>

      <div className="lg:grid lg:grid-cols-[400px_1fr] lg:items-start lg:gap-6">
        {/* The character */}
        <section aria-label={t("home.character")} className="mb-5 overflow-hidden rounded-[22px] bg-coal lg:sticky lg:top-4 lg:mb-0">
          <div className="stage-dots relative flex justify-center pt-2">
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
              style={{ background: "radial-gradient(60% 70% at 50% 100%, rgb(255 210 63 / 0.13), transparent 70%)" }}
            />
            <Character
              look={look}
              effect={event ? { kind: event.effect, at: event.at } : null}
              width={240}
              label={t("home.characterLabel", { body: bodyName(look.stage), wealth: wealthName(look.tier).toLowerCase(), energy: energyName.toLowerCase() })}
              className="relative"
            />
          </div>

          <div className="px-4 pb-4">
            <div className="mb-2 mt-1 flex items-end justify-between">
              <div className="font-pixel text-[27px] leading-none">
                {t("home.level", { n: level.level })} <span className="text-ash">{t(`title.${level.titleIndex}` as "title.0")}</span>
              </div>
              <div className="text-[13px] tabular-nums text-ash">
                {level.into.toLocaleString("nl-NL")} / {level.span.toLocaleString("nl-NL")} XP
              </div>
            </div>
            <Bar value={level.into / level.span} color="var(--color-cash)" height={10} />

            <dl className="mt-4 grid grid-cols-3 gap-2">
              <Stat term={t("home.body")} value={bodyName(look.stage)} hint={bodyHint} color="var(--color-gym)" warn={body.lost > 0} />
              <Stat term={t("home.money")} value={money(wallet.total)} hint={moneyHint} color="var(--color-cash)" />
              <Stat term={t("home.energy")} value={energyName} hint={sleepHint} color="var(--color-sleep)" warn={look.energy === "tired"} />
            </dl>

            {isNew && (
              <p className="mt-4 rounded-xl bg-pit p-3 text-[14px] text-ash">{t("home.intro", { n: DETRAIN_DAYS })}</p>
            )}
          </div>
        </section>

        {/* Trackers */}
        <section aria-label={t("home.trackers")} className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {TRACKERS.map((tr) => {
            const sum = summarize(tr.id, { logs, settings }, today, locale);
            return (
              <article key={tr.id} className="relative min-w-0 rounded-[18px] bg-coal p-3" style={{ "--tc": tr.color } as React.CSSProperties}>
                <div className="flex items-start justify-between gap-2">
                  <span className="pt-1 text-(--tc)">
                    <PixelIcon name={tr.id} size={18} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setLogging(tr.id)}
                    aria-label={t(`verb.${tr.id}`)}
                    className="relative z-10 -mr-0.5 -mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl bg-(--tc) text-ink transition-transform active:scale-90"
                  >
                    <PixelIcon name="plus" size={14} />
                  </button>
                </div>
                <Link href={`/track/${tr.id}`} className="block min-w-0 after:absolute after:inset-0 after:rounded-[18px]">
                  <h2 className="-mt-1 truncate font-pixel text-[23px] leading-none">{t(`tracker.${tr.id}`)}</h2>
                </Link>
                <p className="mb-2.5 mt-1 line-clamp-2 min-h-[2lh] text-[12.5px] leading-snug text-ash">{t(...sum.line)}</p>
                <Heatmap values={dayValues(tr.id, logs, settings)} today={today} weeks={12} color={tr.color} />
              </article>
            );
          })}
        </section>
      </div>

      <LogSheet tracker={logging} onClose={() => setLogging(null)} />
    </main>
  );
}

function Stat({ term, value, hint, color, warn }: { term: string; value: string; hint: string; color: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-pit p-2.5">
      <dt className="text-[12px] text-ash">{term}</dt>
      <dd>
        <div className="font-pixel text-[22px] leading-tight" style={{ color }}>
          {value}
        </div>
        <div className={`mt-1 text-[11.5px] leading-snug ${warn ? "text-bad" : "text-ash"}`}>{hint}</div>
      </dd>
    </div>
  );
}
