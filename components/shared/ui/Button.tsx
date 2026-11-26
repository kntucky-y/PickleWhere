import { cn } from "@/lib/utils";

/**
 * Button primitive for the redesigned UI. Pill-shaped, soft elevation, uppercase
 * label type. `buttonClass()` is exported so existing `<Link>`/`<a>` elements can
 * adopt the exact same styling without wrapping.
 */
export type ButtonVariant = "primary" | "accent" | "blue" | "outline" | "ghost" | "danger" | "dangerOutline";
export type ButtonSize = "sm" | "md" | "lg";

// `transition` (not `transition-colors`) so the lift and press animate too.
// Lift on hover, sink and shrink a touch on press; both drop out under
// prefers-reduced-motion, leaving the colour change.
const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-button-text text-button-text uppercase select-none transition duration-200 ease-soft motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-court-green-fixed text-white shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed",
  accent: "bg-pickle-volt text-deep-ink-fixed shadow-hard-sm hover:bg-court-green-fixed hover:text-white",
  blue: "bg-royal-blue text-white shadow-hard-sm hover:bg-royal-blue-dark",
  outline: "border border-deep-ink text-deep-ink bg-transparent hover:bg-surface-container",
  ghost: "text-court-green hover:bg-surface-container",
  // Destructive: filled to confirm it, outlined to offer it (Remove, Reject).
  // Red backgrounds use the non-flipping error-fixed so white text stays readable.
  danger: "bg-error-fixed text-white shadow-hard-sm hover:bg-error-fixed/90",
  dangerOutline: "border border-error text-error bg-transparent hover:bg-error-fixed hover:text-white hover:border-error-fixed",
};

const sizes: Record<ButtonSize, string> = {
  // 36px is fine for a mouse; on phones small buttons grow to a 44px tap target.
  sm: "px-4 py-2 max-md:min-h-11",
  md: "px-6 py-3",
  lg: "px-8 py-4",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}
