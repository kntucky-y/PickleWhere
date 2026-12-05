"use client";

import { useCallback, useId, useState, type ReactNode } from "react";
import { Icon } from "@/components/shared/Icon";
import { SidePanel } from "@/components/shared/ui/SidePanel";

/**
 * The "Today at a glance" button and the side panel it opens. Owners found the
 * briefing pushed the dashboard down when it sat inline, so it waits behind a
 * button that shows how many things need them. The panel stays mounted while
 * closed, so AutoRefresh/RefreshSoon swap in the server-rendered `children`
 * without closing it.
 */
export function BriefingDrawer({ actionCount, children }: { actionCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Bumped on each open to remount the rows, so their stagger plays as the panel arrives.
  const [opens, setOpens] = useState(0);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);

  const label = actionCount === 1 ? "1 thing needs you" : `${actionCount} things need you`;

  return (
    <>
      <button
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

      <SidePanel open={open} onClose={close} title="Today at a glance" id={panelId}>
        <div key={opens} className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">
          {children}
        </div>
      </SidePanel>
    </>
  );
}
