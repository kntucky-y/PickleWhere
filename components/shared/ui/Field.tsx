/**
 * Form field primitives. `inputClass` is the canonical input/select/textarea style
 * for the redesign (rounded, hairline border, green focus ring) — replaces the old
 * `rounded-none border-2 border-deep-ink` inputs. `Field` wraps a label + control.
 */
export const inputClass =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

export function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
      {error && <p className="text-error font-label-bold text-label-bold mt-1.5">{error}</p>}
    </div>
  );
}
