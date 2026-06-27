import { cn } from "@/lib/utils";

/**
 * Icon renderer. Uses Material Symbols by name, with one custom glyph:
 * `name="pickleball"` draws a paddle + ball SVG (Material Symbols has no
 * pickleball icon, and its tennis racket reads as badminton). The SVG inherits
 * font-size (1em) and `currentColor`, so the same text-size / text-color
 * utility classes work as on the font icons.
 */
export function Icon({
  name,
  className,
  fill = false,
}: {
  name: string;
  className?: string;
  fill?: boolean;
}) {
  if (name === "pickleball") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={cn("inline-block", className)}
        style={{ width: "1em", height: "1em", verticalAlign: "-0.15em" }}
      >
        {/* paddle head */}
        <ellipse cx="9.5" cy="8.6" rx="7" ry="7.3" />
        {/* handle */}
        <rect x="7.5" y="14.5" width="4" height="7.5" rx="2" />
        {/* ball */}
        <circle cx="19" cy="5.6" r="2.7" />
      </svg>
    );
  }

  return (
    <span className={cn("material-symbols-outlined", fill && "fill-icon", className)}>
      {name}
    </span>
  );
}
