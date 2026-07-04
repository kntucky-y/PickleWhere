import { cn } from "@/lib/utils";

const HOLES = [
  [19, 7],
  [11, 12],
  [27, 12],
  [9, 21],
  [29, 21],
  [19, 26],
  [19, 17],
];

/**
 * Branded loading indicator — a pickle-volt pickleball that bounces and spins
 * with a squashing shadow. Pass `label={null}` to hide the caption.
 */
export function Loader({
  label = "Loading",
  className,
}: {
  label?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-5 py-12", className)} role="status" aria-live="polite">
      <div className="relative flex h-16 w-14 items-end justify-center">
        <div className="animate-pickle-bounce">
          <svg width="38" height="38" viewBox="0 0 38 38" className="animate-pickle-spin" aria-hidden="true">
            <circle cx="19" cy="19" r="16.5" fill="#B5DD3F" stroke="#16223D" strokeWidth="2.5" />
            {HOLES.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="1.7" fill="#16223D" />
            ))}
          </svg>
        </div>
        <div className="absolute bottom-0 h-1.5 w-9 rounded-full bg-deep-ink-fixed animate-pickle-shadow" />
      </div>
      {label && (
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green">
          {label}
        </span>
      )}
      <span className="sr-only">Loading</span>
    </div>
  );
}
