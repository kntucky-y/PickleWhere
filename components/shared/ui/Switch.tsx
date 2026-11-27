import { cn } from "@/lib/utils";

/**
 * An on/off switch that looks and behaves like one — never a status pill that
 * secretly flips state when clicked (the admin used to do that, which read as a
 * label, not a control). It says "On"/"Off" beside the track so the state isn't
 * carried by colour or knob position alone, and announces as role="switch".
 * The knob slides with a transform; reduced motion snaps it.
 */
export function Switch({
  checked,
  onChange,
  label,
  showState = true,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name; visible text usually sits beside it (see SwitchRow). */
  label: string;
  showState?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full py-1 disabled:opacity-50 disabled:pointer-events-none",
        className
      )}
    >
      {showState && (
        <span className="w-7 text-right font-label-bold text-label-bold text-on-surface-variant">{checked ? "On" : "Off"}</span>
      )}
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ease-soft",
          checked ? "bg-court-green-fixed border-court-green-fixed" : "bg-surface-variant border-outline"
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-hard-sm motion-safe:transition-transform motion-safe:duration-200 ease-soft",
            checked ? "translate-x-5" : "translate-x-0"
          )}
        />
      </span>
    </button>
  );
}

/** A labelled setting: what it is, one sentence on what it does, and the switch. */
export function SwitchRow({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="font-body-md text-body-md font-bold text-deep-ink">{title}</div>
        <p className="font-body-md text-sm text-on-surface-variant">{description}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} className="shrink-0" />
    </div>
  );
}
