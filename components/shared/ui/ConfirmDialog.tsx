"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { buttonClass } from "./Button";

export type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  /** "danger" paints the confirm button red, for actions that remove or reject. */
  tone?: "danger" | "default";
  /** Adds an optional free-text field (a rejection reason, say) whose text is returned. */
  reason?: { label: string; placeholder?: string };
};

/**
 * In-app stand-in for window.confirm / window.prompt. The native dialogs are
 * blocked in sandboxed iframes (BookingsTable's reject threw there, so the
 * action never ran), can't be styled, and ignore dark mode.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if ((await confirm({ title: "Remove Court 3?", tone: "danger" })) === null) return;
 *   …
 *   return <>{…}{confirmDialog}</>;
 *
 * `confirm()` resolves to the reason text ("" when there's no reason field)
 * once confirmed, or `null` when cancelled.
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: string | null) => void) | null>(null);

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<string | null>((resolve) => {
        resolver.current?.(null); // a second ask cancels the first
        resolver.current = resolve;
        setOptions(next);
      }),
    []
  );

  const close = useCallback((value: string | null) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const dialog = options ? <ConfirmDialog options={options} onClose={close} /> : null;
  return [confirm, dialog] as const;
}

const FOCUSABLE = "button:not([disabled]), textarea, input, [href], [tabindex]:not([tabindex='-1'])";

function ConfirmDialog({
  options,
  onClose,
}: {
  options: ConfirmOptions;
  onClose: (value: string | null) => void;
}) {
  const { title, description, confirmLabel = "Confirm", tone = "default", reason } = options;
  const [text, setText] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();

  // Focus the reason field, else Cancel (the safe default for a destructive
  // ask); Escape cancels; Tab stays inside; focus returns to the trigger after.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>(reason ? "textarea" : "[data-cancel]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose(null);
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
  }, [onClose, reason]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-deep-ink-fixed/60 p-4 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      onClick={() => onClose(null)}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 flex flex-col gap-4 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 ease-soft"
      >
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="font-headline-md text-headline-md uppercase text-deep-ink leading-tight">
            {title}
          </h2>
          {description && (
            <p id={descId} className="font-body-md text-body-md text-on-surface-variant">
              {description}
            </p>
          )}
        </div>

        {reason && (
          <label className="flex flex-col gap-2">
            <span className="font-label-bold text-label-bold uppercase text-deep-ink">{reason.label}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={3}
              placeholder={reason.placeholder}
              className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors resize-none"
            />
          </label>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <button type="button" data-cancel onClick={() => onClose(null)} className={buttonClass("outline", "sm")}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onClose(text.trim())}
            className={buttonClass(tone === "danger" ? "danger" : "primary", "sm")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
