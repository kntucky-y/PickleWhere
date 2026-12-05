"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/shared/Icon";
import { cn } from "@/lib/utils";

const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";

/**
 * A panel that slides in from the right over a dimmed page: full width on
 * phones, 448px from `sm`. Used by the operator briefing and the chat assistant.
 *
 * It stays mounted while closed (invisible + inert) so it can slide both ways
 * and keep its children's state. Escape, the backdrop and the close button shut
 * it; Tab stays inside while it's open; focus starts on `initialFocus` and goes
 * back to whatever opened it. Following a link inside closes it, so it isn't
 * still sliding over the page that loads.
 */
export function SidePanel({
  open,
  onClose,
  title,
  icon = "auto_awesome",
  initialFocus = "[data-close]",
  id,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: string;
  /** Selector for the element to focus on open; the close button by default. */
  initialFocus?: string;
  id?: string;
  /** Laid out in a flex column that fills the panel below the header. */
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(initialFocus)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Tab" && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open, onClose, initialFocus]);

  return (
    <>
      <div
        aria-hidden
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-40 bg-deep-ink-fixed/40 duration-300 ease-soft motion-reduce:transition-none",
          open ? "visible opacity-100 transition-opacity" : "invisible opacity-0 transition-[opacity,visibility]"
        )}
      />

      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        inert={!open}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) onClose();
        }}
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-outline-variant bg-background shadow-hard sm:max-w-md sm:rounded-l-2xl",
          "duration-300 ease-soft motion-reduce:transition-none",
          // Visibility flips at once on open (so focus can land) but waits for
          // the slide to finish on close: only the closing state transitions it.
          open ? "visible translate-x-0 transition-transform" : "invisible translate-x-full transition-[transform,visibility]"
        )}
      >
        <div className="flex items-center gap-3 border-b border-outline-variant px-4 py-3 sm:px-6">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pickle-volt text-deep-ink-fixed">
            <Icon name={icon} className="text-[20px]" />
          </span>
          <h2 id={titleId} className="flex-1 font-headline-md text-headline-md uppercase leading-tight text-deep-ink max-sm:text-[20px]">
            {title}
          </h2>
          <button
            type="button"
            data-close
            onClick={onClose}
            aria-label="Close"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-on-surface-variant transition-colors duration-200 hover:bg-surface-container hover:text-deep-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
    </>
  );
}
