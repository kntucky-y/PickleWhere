"use client";

import { useEffect, useState } from "react";
import { useBookmarkStore } from "@/store/bookmarks";
import { Icon } from "./Icon";
import { cn } from "@/lib/utils";

export function BookmarkButton({
  courtId,
  withLabel = false,
  className,
}: {
  courtId: string;
  withLabel?: boolean;
  className?: string;
}) {
  const toggle = useBookmarkStore((s) => s.toggle);
  const bookmarked = useBookmarkStore((s) => s.bookmarked);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const active = mounted && bookmarked.includes(courtId);

  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(courtId);
      }}
      aria-label={active ? "Remove bookmark" : "Save court"}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-outline-variant px-2.5 py-1.5 font-label-bold text-label-bold uppercase shadow-hard-sm transition-colors",
        active ? "bg-pickle-volt text-deep-ink-fixed border-court-green" : "bg-surface-container-lowest text-deep-ink-fixed hover:bg-surface-container",
        className
      )}
    >
      <Icon name="favorite" fill={active} className="text-sm" />
      {withLabel && (active ? "Saved" : "Save")}
    </button>
  );
}
