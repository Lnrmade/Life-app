"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DotMap } from "@/components/DotMap";
import type { DotMapHandle, MapCountry, MapData } from "@/components/DotMap";
import { PixelIcon } from "@/components/PixelIcon";
import { Sheet } from "@/components/Sheet";
import { Label, PrimaryButton, TextInput } from "@/components/ui";
import { prettyDate, todayKey } from "@/lib/dates";
import { useT } from "@/lib/i18n";
import { useLife } from "@/lib/store";
import type { Trip } from "@/lib/types";

const ROW_H = Math.sqrt(3) / 2;

const flag = (a2: string) =>
  a2.length === 2 ? String.fromCodePoint(...[...a2.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65)) : "";

interface Draft {
  id?: string;
  country: string;
  from: string;
  to: string;
  note: string;
  cities: string[];
}

export default function TripsPage() {
  const { t, lang, locale } = useT();
  const trips = useLife((s) => s.trips);
  const saveTrip = useLife((s) => s.saveTrip);
  const removeTrip = useLife((s) => s.removeTrip);

  const [data, setData] = useState<MapData | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const map = useRef<DotMapHandle>(null);

  useEffect(() => {
    void import("@/data/world-dots.json").then((m) => setData(m.default as MapData));
  }, []);

  // Country names in the reader's language, with the English name as fallback.
  const nameOf = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([lang], { type: "region" });
    } catch { /* very old browser */ }
    return (c: MapCountry) => {
      if (!names || c.a2.length !== 2) return c.name;
      try {
        const n = names.of(c.a2);
        return n && n !== c.a2 ? n : c.name;
      } catch {
        return c.name;
      }
    };
  }, [lang]);

  const countries = useMemo(
    () => (data?.countries ?? []).map((c) => ({ c, label: nameOf(c) })).sort((a, b) => a.label.localeCompare(b.label, locale)),
    [data, nameOf, locale],
  );
  const byId = useMemo(() => new Map((data?.countries ?? []).map((c) => [c.id, c])), [data]);
  const visited = useMemo(() => new Set(trips.map((tr) => tr.country)), [trips]);
  const sorted = useMemo(() => [...trips].sort((a, b) => ((b.from ?? b.to ?? "") > (a.from ?? a.to ?? "") ? 1 : -1)), [trips]);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(({ c, label }) => label.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  }, [countries, query]);

  const tripDates = (tr: Trip) => {
    const long: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
    if (tr.from && tr.to && tr.from !== tr.to) return t("trips.range", { from: prettyDate(tr.from, undefined, locale), to: prettyDate(tr.to, long, locale) });
    if (tr.from || tr.to) return prettyDate((tr.from || tr.to)!, long, locale);
    return t("trips.noDates");
  };

  const openPicker = () => {
    // The search is cleared when the list opens, not when a country is picked, so the list does not jump while it closes.
    setQuery("");
    setPicking(true);
  };
  const startFor = (c: MapCountry) => {
    setPicking(false);
    setCity("");
    setDraft({ country: c.id, from: "", to: "", note: "", cities: [] });
  };
  const edit = (tr: Trip) => {
    setCity("");
    setDraft({ id: tr.id, country: tr.country, from: tr.from ?? "", to: tr.to ?? "", note: tr.note ?? "", cities: tr.cities });
  };
  const addCity = () => {
    const name = city.trim();
    if (!name || !draft) return;
    if (!draft.cities.some((c) => c.toLowerCase() === name.toLowerCase())) setDraft({ ...draft, cities: [...draft.cities, name] });
    setCity("");
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const pending = city.trim();
    const cities = pending && !draft.cities.includes(pending) ? [...draft.cities, pending] : draft.cities;
    const from = draft.from || draft.to;
    const to = draft.to || draft.from;
    saveTrip({
      id: draft.id,
      country: draft.country,
      from: from ? (from <= to ? from : to) : undefined,
      to: to ? (from <= to ? to : from) : undefined,
      note: draft.note.trim() || undefined,
      cities,
    });
    setDraft(null);
  };

  const draftCountry = draft ? byId.get(draft.country) : null;
  const total = data?.countries.length ?? 0;
  const aspect = data ? `${data.cols} / ${(data.rows * ROW_H).toFixed(2)}` : "16 / 10";

  return (
    <main style={{ "--tc": "var(--color-trip)" } as React.CSSProperties}>
      <header className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-pixel text-[34px] leading-none">{t("trips.title")}</h1>
          <p className="mt-1.5 text-[14px] text-ash">{visited.size === 0 ? t("trips.start") : t("trips.count", { n: visited.size, total })}</p>
        </div>
        <button type="button" onClick={openPicker} className="px-corners flex h-11 shrink-0 items-center gap-2 bg-trip px-4 font-pixel text-[22px] text-ink active:scale-95">
          <PixelIcon name="plus" size={12} />
          {t("trips.log")}
        </button>
      </header>

      <section className="relative overflow-hidden rounded-[20px] bg-coal" aria-label={t("trips.mapLabel")}>
        {/* Sized to the shape of the world, so the whole map fits: nothing cut off at the top or bottom. */}
        <div className="mx-auto w-full" style={{ aspectRatio: aspect, maxHeight: "72dvh", maxWidth: data ? `calc(72dvh * ${data.cols} / ${(data.rows * ROW_H).toFixed(2)})` : undefined }}>
          {data ? (
            <DotMap
              ref={map}
              data={data}
              visited={visited}
              selected={draft?.country ?? null}
              onPick={startFor}
              nameOf={nameOf}
              labels={{ map: t("trips.mapAria", { n: visited.size }), zoomIn: t("trips.zoomIn"), zoomOut: t("trips.zoomOut") }}
            />
          ) : (
            <div className="grid h-full place-items-center text-ash">{t("trips.drawing")}</div>
          )}
        </div>
      </section>
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="font-pixel text-[21px]">
          <span className="text-trip">{visited.size}</span>
          <span className="text-ash"> / {total}</span>
        </div>
        <div className="flex overflow-hidden rounded-xl border border-line bg-coal text-[13px]">
          <button type="button" onClick={() => map.current?.showWorld()} className="h-10 px-3 hover:bg-pit">
            {t("trips.wholeWorld")}
          </button>
          {visited.size > 0 && (
            <button type="button" onClick={() => map.current?.showCountries([...visited])} className="h-10 border-l border-line px-3 hover:bg-pit">
              {t("trips.myTrips")}
            </button>
          )}
        </div>
      </div>

      <section className="mt-4" aria-label={t("trips.yourTrips")}>
        {sorted.length === 0 ? (
          <p className="rounded-[20px] bg-coal p-4 text-[14px] text-ash">{t("trips.emptyNote")}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {sorted.map((tr) => {
              const c = byId.get(tr.country);
              return (
                <li key={tr.id}>
                  <button type="button" onClick={() => edit(tr)} className="flex w-full items-center gap-3 rounded-[16px] bg-coal p-3 text-left hover:bg-pit">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-pit text-[22px]" aria-hidden="true">
                      {c ? flag(c.a2) || "•" : "•"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-pixel text-[23px] leading-tight">{c ? nameOf(c) : t("trips.unknown")}</span>
                      <span className="block truncate text-[13px] text-ash">
                        {tripDates(tr)}
                        {tr.cities.length ? `, ${tr.cities.join(", ")}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pick a country */}
      <Sheet open={picking} onClose={() => setPicking(false)} title={t("trips.where")} color="var(--color-trip)">
        <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("trips.search")} aria-label={t("trips.search")} type="search" enterKeyHint="search" />
        <ul className="mt-3 h-[52dvh] overflow-y-auto overscroll-contain">
          {matches.map(({ c, label }) => (
            <li key={c.id}>
              <button type="button" onClick={() => startFor(c)} className="flex h-12 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-pit">
                <span className="w-7 text-center text-[20px]" aria-hidden="true">{flag(c.a2)}</span>
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {visited.has(c.id) && <span className="shrink-0 text-[13px] text-trip">{t("trips.visited")}</span>}
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="px-2 py-3 text-ash">{t("trips.noMatch", { q: query })}</li>}
        </ul>
      </Sheet>

      {/* Log or edit a trip */}
      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draftCountry ? `${flag(draftCountry.a2)} ${nameOf(draftCountry)}`.trim() : t("trips.title")} color="var(--color-trip)">
        {draft && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Label htmlFor="from">{t("trips.from")}</Label>
                <TextInput id="from" type="date" max={todayKey()} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} className="px-3" />
              </div>
              <div className="min-w-0">
                <Label htmlFor="to">{t("trips.until")}</Label>
                <TextInput id="to" type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} className="px-3" />
              </div>
            </div>
            <div>
              <Label htmlFor="note">{t("trips.note")}</Label>
              <TextInput id="note" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t("trips.notePlaceholder")} />
            </div>
            <div>
              <Label htmlFor="city">{t("trips.cities")}</Label>
              {draft.cities.length > 0 && (
                <ul className="mb-2 flex flex-wrap gap-2">
                  {draft.cities.map((c) => (
                    <li key={c}>
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, cities: draft.cities.filter((x) => x !== c) })}
                        aria-label={t("trips.removeCity", { c })}
                        className="flex h-10 items-center gap-2 rounded-full border border-trip px-3 text-[14px] text-trip"
                      >
                        {c}
                        <PixelIcon name="close" size={8} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex gap-2">
                <TextInput
                  id="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCity();
                    }
                  }}
                  enterKeyHint="enter"
                  placeholder={t("trips.cityPlaceholder")}
                />
                <button type="button" onClick={addCity} className="h-12 shrink-0 rounded-xl bg-pit px-4 font-medium hover:bg-line">
                  {t("trips.add")}
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              {draft.id && (
                <button
                  type="button"
                  onClick={() => {
                    removeTrip(draft.id!);
                    setDraft(null);
                  }}
                  aria-label={t("common.delete")}
                  className="flex h-13 shrink-0 items-center gap-2 rounded-xl bg-pit px-4 text-bad hover:bg-line"
                >
                  <PixelIcon name="trash" size={13} />
                </button>
              )}
              <PrimaryButton type="submit">{draft.id ? t("trips.save") : t("trips.log")}</PrimaryButton>
            </div>
          </form>
        )}
      </Sheet>
    </main>
  );
}
