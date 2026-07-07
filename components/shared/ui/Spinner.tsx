import { cn } from "@/lib/utils";

/**
 * Small inline loading spinner for submit buttons. Inherits the button's text
 * color (`border-current`) so it works on any background, light or dark.
 */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block h-4 w-4 shrink-0 rounded-full border-2 border-current border-t-transparent animate-spin",
        className
      )}
    />
  );
}
