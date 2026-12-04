"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/shared/Icon";
import { cn } from "@/lib/utils";

const FOCUSABLE = "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])";

/**
 * The "Today at a glance" button and the panel it slides in from the right.
 * Owners found the briefing pushed the dashboard down when it sat inline, so it
 * waits behind a button that shows how many things need them.
 *
 * The panel stays mounted while closed (invisible + inert) so it can slide both
 * ways, and AutoRefresh/RefreshSoon swap in the server-rendered `children`
 * without closing it. Escape, the backdrop and the close button shut it, Tab
 * stays inside while open, and focus goes back to the button afterwards.
 */
export function BriefingDrawer({ actionCount, children }: { actionCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Bumped on each open to remount the rows, so their stagger plays as the panel arrives.
  const [opens, setOpens] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    panel?.querySelector<HTMLElement>("[data-close]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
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
      trigger?.focus();
    };
  }, [open]);

  const label = actionCount === 1 ? "1 thing needs you" : `${actionCount} things need you`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={() => {
          setOpens((n) => n + 1);
          setOpen(true);
        }}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-court-green/30 bg-lime-soft py-1.5 pl-1.5 pr-4 font-button-text text-button-text uppercase text-deep-ink shadow-hard-sm transition duration-200 ease-soft hover:border-court-green motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.97]"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-pickle-volt text-deep-ink-fixed">
          <Icon name="auto_awesome" className="text-[18px]" />
        </span>
        Today at a glance
        {actionCount > 0 && (
          <>
            <span
              aria-hidden
              className="grid h-6 min-w-6 place-items-center rounded-full bg-court-green-fixed px-1.5 font-label-bold text-[12px] text-white"
            >
              {actionCount}
            </span>
            <span className="sr-only">, {label}</span>
          </>
        )}
      </button>

      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-deep-ink-fixed/40 duration-300 ease-soft motion-reduce:transition-none",
          open ? "visible opacity-100 transition-opacity" : "invisible opacity-0 transition-[opacity,visibility]"
        )}
      />

      <div
        ref={panelRef}
        id={panelId}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        inert={!open}
        // A row is a link to another page: close as it's followed, so the panel
        // isn't still sliding over the page that loads.
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) setOpen(false);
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
            <Icon name="auto_awesome" className="text-[20px]" />
          </span>
          <h2 id={titleId} className="flex-1 font-headline-md text-headline-md uppercase leading-tight text-deep-ink max-sm:text-[20px]">
            Today at a glance
          </h2>
          <button
            type="button"
            data-close
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-on-surface-variant transition-colors duration-200 hover:bg-surface-container hover:text-deep-ink"
          >
            <Icon name="close" />
          </button>
        </div>
        <div key={opens} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {children}
        </div>
      </div>
    </>
  );
}
