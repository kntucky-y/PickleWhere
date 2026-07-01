import { cn } from "@/lib/utils";

/**
 * Card primitive — replaces the old neo-brutalist `border-2 border-deep-ink … shadow-hard`
 * idiom with a soft, rounded, paper-white surface. No built-in padding so it can wrap
 * edge-to-edge media; add padding on inner content. `cardClass` is exported for cases
 * that can't use the component (e.g. <article>, <section>).
 */
export const cardClass =
  "bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard overflow-hidden";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn(cardClass, className)} {...props} />;
}
