import { cn } from "@/lib/utils";

/** Material Symbols Outlined icon. Pass `fill` for the filled variant. */
export function Icon({
  name,
  className,
  fill = false,
}: {
  name: string;
  className?: string;
  fill?: boolean;
}) {
  return (
    <span className={cn("material-symbols-outlined", fill && "fill-icon", className)}>
      {name}
    </span>
  );
}
