"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PixelIcon } from "./PixelIcon";
import { useT } from "@/lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** CSS colour used for accents inside the sheet. */
  color?: string;
}

/**
 * Freezes the page behind a sheet without letting it jump. Pinning the body in place
 * (instead of only hiding overflow) is what keeps iPhones from scrolling it to the top.
 * Counts open sheets, so one closing while the next opens does not unfreeze the page.
 */
let locks = 0;
let savedY = 0;
function lockPage() {
  if (locks++ > 0) return;
  savedY = window.scrollY;
  const b = document.body.style;
  b.position = "fixed";
  b.top = `-${savedY}px`;
  b.left = "0";
  b.right = "0";
  b.width = "100%";
}
function unlockPage() {
  if (--locks > 0) return;
  const b = document.body.style;
  b.position = "";
  b.top = "";
  b.left = "";
  b.right = "";
  b.width = "";
  window.scrollTo(0, savedY);
}

/** Bottom sheet on phones, centred dialog on wide screens. */
export function Sheet({ open, onClose, title, children, color }: Props) {
  const { t } = useT();
  // Kept in a ref so a new onClose function on every render does not re-run the lock.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    lockPage();
    return () => {
      window.removeEventListener("keydown", onKey);
      unlockPage();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={color ? ({ "--tc": color } as React.CSSProperties) : undefined}>
          <motion.div
            className="absolute inset-0 bg-black/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => close.current()}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
            className="relative max-h-[88dvh] w-full max-w-[520px] overflow-y-auto overscroll-contain rounded-t-[22px] border border-b-0 border-line bg-coal px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4 sm:rounded-[22px] sm:border-b"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-pixel text-[29px] leading-none">{title}</h2>
              <button
                type="button"
                onClick={() => close.current()}
                aria-label={t("common.close")}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-pit text-ash hover:text-bone"
              >
                <PixelIcon name="close" size={12} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
