import { cn } from "@/lib/utils";

/**
 * Skeleton placeholder — a pulsing surface block used while content loads, so a
 * wait reads as "content is coming" (shaped like the real thing) instead of a
 * blank gap or a spinner. Uses `surface-variant`, which flips with the theme, so
 * it reads correctly in light and dark. Scale the radius to the element it
 * stands in for (match the real card/control). Decorative, so it's hidden from
 * assistive tech — pair the containing region with its own `aria-busy`/label.
 */
export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-md bg-surface-variant", className)}
      {...props}
    />
  );
}

/**
 * A card-shaped skeleton matching the court/booking card silhouette (media band
 * + a few text lines + a pill action). `media` draws the image band on top for
 * court cards; booking cards leave it off.
 */
export function SkeletonCard({
  media = true,
  lines = 3,
  className,
}: {
  media?: boolean;
  lines?: number;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-outline-variant bg-surface-container-lowest overflow-hidden",
        className
      )}
    >
      {media && <Skeleton className="h-36 rounded-none" />}
      <div className="p-4 space-y-3">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-4"
            style={{ width: i === 0 ? "66%" : i === lines - 1 ? "40%" : "90%" }}
          />
        ))}
        <Skeleton className="h-9 rounded-full" />
      </div>
    </div>
  );
}
