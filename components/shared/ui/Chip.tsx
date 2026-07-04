import { cn } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

/**
 * Pill chip used for the Google-Maps-style filter controls on /courts.
 * `active` highlights it with the soft-lime selected state. Set `dropdown` to
 * append a chevron for chips that open a popover.
 */
export function Chip({
  active,
  dropdown,
  icon,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  dropdown?: boolean;
  icon?: string;
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-4 py-2 font-label-bold text-label-bold uppercase whitespace-nowrap transition-colors",
        active
          ? "bg-lime-soft text-court-green border-court-green"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-deep-ink hover:text-deep-ink",
        className
      )}
      {...props}
    >
      {icon && <Icon name={icon} className="text-base" />}
      {children}
      {dropdown && <Icon name="expand_more" className="text-base" />}
    </button>
  );
}
