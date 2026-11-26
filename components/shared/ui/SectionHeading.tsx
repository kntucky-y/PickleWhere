import { cn } from "@/lib/utils";

/**
 * Standard section heading: a small green eyebrow over an uppercase Sora title.
 * Keeps headings consistent across the marketing + app pages.
 */
export function SectionHeading({
  eyebrow,
  title,
  center,
  className,
}: {
  eyebrow?: string;
  title: string;
  center?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(center && "text-center", className)}>
      {eyebrow && (
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-2">
          {eyebrow}
        </span>
      )}
      <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">{title}</h2>
    </div>
  );
}
