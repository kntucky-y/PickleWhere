"use client";

import { useEffect, useState } from "react";
import { cn, peso } from "@/lib/utils";
import { buttonClass } from "./ui/Button";

/**
 * Below `lg` the court page stacks into one column and the booking box lands
 * last — on a phone about five screens down, under the reviews and the map.
 * This bar keeps the price and a jump to it on screen the whole way. It slides
 * away while the booking box is in view, so it never sits on top of the box's
 * own Book button, and it's `inert` while hidden so it can't be tabbed to.
 */
export function MobileBookBar({ targetId, price }: { targetId: string; price: number }) {
  const [targetInView, setTargetInView] = useState(false);

  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setTargetInView(entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [targetId]);

  function jump() {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(targetId)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  return (
    <div
      inert={targetInView}
      className={cn(
        "lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)] motion-safe:transition motion-safe:duration-300 ease-soft",
        targetInView ? "translate-y-full opacity-0" : "translate-y-0 opacity-100"
      )}
    >
      <div className="flex items-center justify-between gap-4 px-margin-mobile md:px-margin-desktop py-3">
        <div className="leading-tight">
          <span className="block font-label-bold text-label-bold uppercase text-on-surface-variant">From</span>
          <span className="font-headline-md text-[20px] text-deep-ink">
            {peso(price)}
            <span className="font-body-md text-body-md text-on-surface-variant">/hr</span>
          </span>
        </div>
        <button type="button" onClick={jump} className={buttonClass("accent", "md")}>
          Check availability
        </button>
      </div>
    </div>
  );
}
