"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PixelIcon } from "@/components/PixelIcon";
import { Sheet } from "@/components/Sheet";
import { Chips, PrimaryButton } from "@/components/ui";
import { GROCERY_CATEGORIES, categoryOf, guessCategory, parseGroceryText } from "@/lib/groceries";
import { useT } from "@/lib/i18n";
import { useLife } from "@/lib/store";
import type { GroceryCategory } from "@/lib/types";

const spring = { type: "spring", stiffness: 520, damping: 42, mass: 0.9 } as const;

type Filter = GroceryCategory | "all";

export default function GroceriesPage() {
  const { t } = useT();
  const groceries = useLife((s) => s.groceries);
  const addGroceries = useLife((s) => s.addGroceries);
  const toggle = useLife((s) => s.toggleGrocery);
  const remove = useLife((s) => s.removeGrocery);
  const setAll = useLife((s) => s.setAllGroceries);
  const setCategory = useLife((s) => s.setGroceryCategory);

  const [text, setText] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [arrived, setArrived] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [importing, setImporting] = useState(false);
  const [paste, setPaste] = useState("");
  const [mode, setMode] = useState<"buy" | "have">("buy");
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Categories with something in them, and how many of each are still to buy.
  const counts = useMemo(() => {
    const total = new Map<GroceryCategory, number>();
    const needed = new Map<GroceryCategory, number>();
    for (const g of groceries) {
      const c = categoryOf(g);
      total.set(c, (total.get(c) ?? 0) + 1);
      if (g.needed) needed.set(c, (needed.get(c) ?? 0) + 1);
    }
    return { total, needed };
  }, [groceries]);
  const shownFilters = GROCERY_CATEGORIES.filter((c) => counts.total.has(c));
  const activeFilter: Filter = filter !== "all" && !counts.total.has(filter) ? "all" : filter;

  // To buy: the one you unticked last is on top. At home: alphabetical, so things are easy to find.
  const { toBuy, atHome } = useMemo(() => {
    const inFilter = groceries.filter((g) => activeFilter === "all" || categoryOf(g) === activeFilter);
    const need = inFilter.filter((g) => g.needed).sort((a, b) => b.movedAt - a.movedAt);
    const have = inFilter.filter((g) => !g.needed).sort((a, b) => a.name.localeCompare(b.name, "nl"));
    return { toBuy: need, atHome: have };
  }, [groceries, activeFilter]);

  const totalToBuy = groceries.filter((g) => g.needed).length;
  const q = text.trim().toLowerCase();
  const homeShown = q ? atHome.filter((g) => g.name.toLowerCase().includes(q)) : atHome;
  const exact = q ? groceries.find((g) => g.name.toLowerCase() === q) : undefined;

  const flip = (id: string, becomesNeeded: boolean) => {
    toggle(id);
    if (becomesNeeded) {
      setArrived(id);
      setTimeout(() => setArrived((cur) => (cur === id ? null : cur)), 1000);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q) return;
    if (exact) {
      if (!exact.needed) flip(exact.id, true);
      if (activeFilter !== "all" && categoryOf(exact) !== activeFilter) setFilter("all");
    } else {
      const [item] = parseGroceryText(text, true);
      if (item) {
        addGroceries([{ ...item, needed: true }]);
        // Show it, even when it belongs to another category than the one being filtered.
        if (activeFilter !== "all" && guessCategory(item.name) !== activeFilter) setFilter("all");
      }
    }
    setText("");
    input.current?.focus();
  };

  const runImport = () => {
    const items = parseGroceryText(paste, mode === "buy");
    if (!items.length) return;
    const { added, updated } = addGroceries(items);
    setNotice(updated ? t("groc.addedUpdated", { n: added, m: updated }) : t("groc.added", { n: added }));
    setPaste("");
    setImporting(false);
  };

  const parsedCount = useMemo(() => parseGroceryText(paste, true).length, [paste]);

  const statusLine =
    notice ||
    (groceries.length === 0 ? t("groc.empty") : totalToBuy === 0 ? t("groc.nothing") : t("groc.toBuy", { n: totalToBuy }));

  return (
    <main className="mx-auto max-w-[640px]">
      <header className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-pixel text-[34px] leading-none">{t("groc.title")}</h1>
          <p className="mt-1.5 text-[14px] text-ash" role="status">
            {statusLine}
          </p>
        </div>
        <button type="button" onClick={() => setMenu(true)} aria-label={t("groc.options")} className="grid size-11 shrink-0 place-items-center rounded-full bg-coal text-ash hover:text-bone">
          <PixelIcon name="menu" size={16} />
        </button>
      </header>

      {/* Search, add and filters stay at hand while you scroll through the shop. */}
      <div className="sticky top-0 z-20 -mx-4 mb-3 bg-ink/95 px-4 pb-2 pt-[calc(8px+env(safe-area-inset-top))] backdrop-blur-md sm:-mx-6 sm:px-6">
        <form onSubmit={add} className="flex gap-2">
          <input
            ref={input}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setNotice("");
            }}
            placeholder={t("groc.addFind")}
            aria-label={t("groc.addFind")}
            autoComplete="off"
            enterKeyHint="done"
            className="h-13 min-w-0 flex-1 rounded-2xl border border-line bg-coal px-4 placeholder:text-dim focus:border-cash focus:outline-none"
          />
          <button type="submit" disabled={!q} aria-label={t("groc.addToList")} className="grid size-13 shrink-0 place-items-center rounded-2xl bg-cash text-ink disabled:opacity-40">
            <PixelIcon name="plus" size={16} />
          </button>
        </form>

        {shownFilters.length > 1 && (
          <div role="radiogroup" aria-label={t("groc.filter")} className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
            {(["all", ...shownFilters] as Filter[]).map((f) => {
              const on = activeFilter === f;
              const n = f === "all" ? totalToBuy : counts.needed.get(f) ?? 0;
              return (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setFilter(f)}
                  className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors ${
                    on ? "bg-cash text-ink" : "bg-coal text-bone hover:bg-pit"
                  }`}
                >
                  {f === "all" ? t("groc.all") : t(`gcat.${f}`)}
                  {n > 0 && <span className={`font-pixel text-[17px] leading-none ${on ? "text-ink/70" : "text-cash"}`}>{n}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {groceries.length === 0 ? (
        <div className="rounded-[20px] bg-coal p-5">
          <p className="mb-4 text-ash">{t("groc.intro")}</p>
          <PrimaryButton onClick={() => setImporting(true)}>{t("groc.importMine")}</PrimaryButton>
        </div>
      ) : (
        <>
          {/* One list, so an item can fly from the bottom group to the top. */}
          <ul className={`space-y-1.5 ${editing ? "pb-20" : ""}`} aria-label={t("groc.listLabel")}>
            <AnimatePresence initial={false}>
              {toBuy.map((g) => (
                <motion.li
                  key={g.id}
                  layout
                  transition={spring}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  className={`relative z-10 flex flex-wrap items-center rounded-2xl bg-coal ${arrived === g.id ? "arrive" : ""}`}
                >
                  <Row name={g.name} qty={g.qty} checked={false} onToggle={() => flip(g.id, false)} />
                  {editing && <EditControls id={g.id} name={g.name} category={categoryOf(g)} onCategory={setCategory} onRemove={remove} />}
                </motion.li>
              ))}
              {atHome.length > 0 && (
                <motion.li key="divider" layout transition={spring} className="flex items-baseline justify-between gap-3 px-1 pb-0.5 pt-4 text-[13px] text-ash">
                  <span>{q ? t("groc.atHomeMatching", { q: text.trim() }) : t("groc.atHome")}</span>
                  <span className="tabular-nums">{homeShown.length}</span>
                </motion.li>
              )}
              {homeShown.map((g) => (
                <motion.li
                  key={g.id}
                  layout
                  transition={spring}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  className="flex flex-wrap items-center rounded-2xl bg-coal/60"
                >
                  <Row
                    name={g.name}
                    qty={g.qty}
                    checked
                    onToggle={() => {
                      flip(g.id, true);
                      if (q) setText("");
                    }}
                  />
                  {editing && <EditControls id={g.id} name={g.name} category={categoryOf(g)} onCategory={setCategory} onRemove={remove} />}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {toBuy.length === 0 && atHome.length === 0 && <p className="px-1 py-3 text-[14px] text-ash">{t("groc.nothingInCategory")}</p>}
          {q && !exact && <p className="mt-3 px-1 text-[13px] text-ash">{t("groc.addNew", { q: text.trim() })}</p>}
        </>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)} title={t("groc.options")}>
        <div className="space-y-2">
          <MenuButton
            onClick={() => {
              setMenu(false);
              setImporting(true);
            }}
          >
            {t("groc.import")}
          </MenuButton>
          <MenuButton
            onClick={() => {
              setEditing((v) => !v);
              setMenu(false);
            }}
          >
            {editing ? t("groc.doneEditing") : t("groc.edit")}
          </MenuButton>
          <MenuButton
            onClick={() => {
              setAll(false);
              setMenu(false);
            }}
          >
            {t("groc.tickAll")}
          </MenuButton>
        </div>
      </Sheet>

      <Sheet open={importing} onClose={() => setImporting(false)} title={t("groc.import")}>
        <div className="space-y-4">
          <p className="text-[14px] text-ash">{t("groc.importHint")}</p>
          <textarea
            value={paste}
            onChange={(e) => setPaste(e.target.value)}
            rows={7}
            aria-label={t("groc.yourList")}
            placeholder={"Melk\n2x brood\nKipfilet 1 kg\nEieren"}
            className="w-full rounded-xl border border-line bg-ink p-3 placeholder:text-dim focus:border-cash focus:outline-none"
          />
          <div>
            <p className="mb-2 text-[13px] text-ash">{t("groc.theseAre")}</p>
            <Chips label={t("groc.theseAre")} options={["buy", "have"] as const} value={mode} onChange={setMode} format={(m) => (m === "buy" ? t("groc.needBuy") : t("groc.haveHome"))} />
          </div>
          <PrimaryButton onClick={runImport} disabled={parsedCount === 0}>
            {parsedCount === 0 ? t("groc.importBtn") : parsedCount === 1 ? t("groc.import1") : t("groc.importN", { n: parsedCount })}
          </PrimaryButton>
        </div>
      </Sheet>

      {editing && (
        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 flex justify-center px-4">
          <button type="button" onClick={() => setEditing(false)} className="px-corners h-12 bg-cash px-6 font-pixel text-[22px] text-ink shadow-lg">
            {t("groc.doneEditing")}
          </button>
        </div>
      )}
    </main>
  );
}

function Row({ name, qty, checked, onToggle }: { name: string; qty?: string; checked: boolean; onToggle: () => void }) {
  return (
    <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 px-3.5 py-2">
      <input type="checkbox" checked={checked} onChange={onToggle} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cash ${
          checked ? "border-cash bg-cash text-ink" : "border-dim text-transparent"
        }`}
      >
        <PixelIcon name="check" size={13} />
      </span>
      <span className={`min-w-0 flex-1 truncate text-[17px] ${checked ? "text-ash" : "text-bone"}`}>{name}</span>
      {qty && <span className={`shrink-0 rounded-md px-2 py-0.5 font-pixel text-[18px] ${checked ? "text-dim" : "bg-pit text-cash"}`}>{qty}</span>}
    </label>
  );
}

function EditControls({
  id,
  name,
  category,
  onCategory,
  onRemove,
}: {
  id: string;
  name: string;
  category: GroceryCategory;
  onCategory: (id: string, c: GroceryCategory) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useT();
  return (
    <div className="flex w-full items-center gap-2 px-3 pb-2.5">
      <select
        value={category}
        onChange={(e) => onCategory(id, e.target.value as GroceryCategory)}
        aria-label={t("groc.categoryOf", { name })}
        className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-ink px-2 text-[15px] text-bone"
      >
        {GROCERY_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {t(`gcat.${c}`)}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => onRemove(id)} aria-label={t("groc.remove", { name })} className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bad hover:bg-pit">
        <PixelIcon name="trash" size={13} />
      </button>
    </div>
  );
}

function MenuButton({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-13 w-full rounded-xl bg-pit px-4 text-left font-medium hover:bg-line">
      {children}
    </button>
  );
}
