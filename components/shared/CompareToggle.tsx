"use client";

import { useEffect, useState } from "react";
import { useCompareStore } from "@/store/bookmarks";
import { toast } from "sonner";
import { Icon } from "./Icon";
import { cn } from "@/lib/utils";

export function CompareToggle({ courtId, className }: { courtId: string; className?: string }) {
  const { compared, toggle } = useCompareStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = mounted && compared.includes(courtId);

  return (
    <button
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!active && compared.length >= 3) {
          toast.error("You can compare up to 3 courts.");
          return;
        }
        toggle(courtId);
      }}
      className={cn(
        "inline-flex items-center gap-1.5 font-label-bold text-label-bold uppercase text-deep-ink",
        className
      )}
    >
      <span
        className={cn(
          "w-4 h-4 border-2 border-deep-ink flex items-center justify-center",
          active && "bg-pickle-volt"
        )}
      >
        {active && <Icon name="check" className="text-[10px]" />}
      </span>
      Compare
    </button>
  );
}
