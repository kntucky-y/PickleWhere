import { Skeleton, SkeletonCard } from "@/components/shared/ui/Skeleton";

/**
 * Shown while an operator page's server render is in flight (each one is
 * force-dynamic and runs several Atlas queries). The public routes already have
 * their own loading boundary; the admin group had none, so switching pages left
 * the old one frozen with no feedback. The sidebar lives inside each page's
 * AdminShell, not this group's layout, so the fallback is a centred content
 * placeholder — a heading plus a few card rows, which read as either the mobile
 * cards or the desktop table while the real page loads.
 */
export default function AdminLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className="max-w-container-max mx-auto p-margin-mobile md:p-margin-desktop flex flex-col gap-8"
    >
      <div className="space-y-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-56" />
      </div>
      <div className="flex flex-col gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} media={false} lines={2} />
        ))}
      </div>
    </div>
  );
}
