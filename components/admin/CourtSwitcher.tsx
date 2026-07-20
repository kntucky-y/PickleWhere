"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";

type Court = { _id: string; name: string; city?: string };

/**
 * Court switcher for an owner who holds more than one venue.
 *
 * Every operator page is scoped to the session's `courtId`, so switching is two
 * steps: persist the choice (so it survives a re-login) and refresh the token.
 * Both the API and the jwt callback verify the account really owns the court —
 * the client's claim is never taken on trust.
 */
export function CourtSwitcher({
  courts,
  activeId,
  onSwitched,
}: {
  courts: Court[];
  activeId?: string;
  onSwitched?: () => void;
}) {
  const router = useRouter();
  const { update } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const active = courts.find((c) => c._id === activeId) ?? courts[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  async function choose(court: Court) {
    setOpen(false);
    if (court._id === active?._id) return;
    setBusy(true);
    try {
      // 1. remember the choice on the account
      await axios.patch("/api/owners/active-court", { courtId: court._id });
      // 2. refresh the JWT so every server component re-reads the new scope
      await update({ courtId: court._id });
      toast.success(`Now managing ${court.name}.`);
      onSwitched?.();
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Couldn't switch court.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="w-full flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-left hover:border-deep-ink transition-colors disabled:opacity-60"
      >
        <Icon name="stadium" className="text-base text-court-green flex-shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-label-bold text-label-bold uppercase text-deep-ink truncate">
            {active?.name ?? "Select a court"}
          </span>
          <span className="block font-body-md text-[11px] text-on-surface-variant truncate">
            {courts.length} courts · tap to switch
          </span>
        </span>
        <Icon name="expand_more" className="text-base text-on-surface-variant flex-shrink-0" />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 w-full max-h-72 overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest shadow-hard-lg py-1"
        >
          {courts.map((c) => {
            const isActive = c._id === active?._id;
            return (
              <li key={c._id} role="option" aria-selected={isActive}>
                <button
                  onClick={() => choose(c)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-colors ${
                    isActive ? "bg-lime-soft" : "hover:bg-surface-container"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-label-bold text-label-bold uppercase text-deep-ink truncate">
                      {c.name}
                    </span>
                    {c.city && (
                      <span className="block font-body-md text-[11px] text-on-surface-variant truncate">
                        {c.city}
                      </span>
                    )}
                  </span>
                  {isActive && (
                    <Icon name="check" className="text-base text-court-green flex-shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
