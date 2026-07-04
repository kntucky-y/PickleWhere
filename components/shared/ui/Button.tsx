import { cn } from "@/lib/utils";

/**
 * Button primitive for the redesigned UI. Pill-shaped, soft elevation, uppercase
 * label type. `buttonClass()` is exported so existing `<Link>`/`<a>` elements can
 * adopt the exact same styling without wrapping.
 */
export type ButtonVariant = "primary" | "accent" | "blue" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-button-text text-button-text uppercase transition-colors disabled:opacity-50 disabled:pointer-events-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-court-green-fixed text-white shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed",
  accent: "bg-pickle-volt text-deep-ink-fixed shadow-hard-sm hover:bg-court-green-fixed hover:text-white",
  blue: "bg-royal-blue text-white shadow-hard-sm hover:bg-royal-blue-dark",
  outline: "border border-deep-ink text-deep-ink bg-transparent hover:bg-surface-container",
  ghost: "text-court-green hover:bg-surface-container",
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-4 py-2",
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
