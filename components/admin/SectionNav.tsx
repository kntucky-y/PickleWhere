"use client";

import { useEffect, useState } from "react";
import { Chip } from "@/components/shared/ui/Chip";

export type NavSection = {
  id: string;
  label: string;
  icon: string;
  /** Hidden from `lg` up, where the section sits beside the others and is always in view. */
  mobileOnly?: boolean;
};

/** How far below the viewport top a section must reach to count as "current": clears both sticky bars. */
const SPY_OFFSET = 140;

/** Smooth-scroll to a section (instantly under reduced motion). Targets carry `scroll-mt-32`. */
export function scrollToSection(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

/**
 * Sticky jump menu for a long admin page, highlighting the section in view.
 * The current section is the last one (in page order) that spans the line just
 * under the sticky bars — so a nested section (Location inside Details) wins
 * only while it's actually there, and Details takes over again below it. In a
 * gap between sections, the last one passed stays current. The last section
 * wins once the page bottoms out, since a short final one never reaches the top.
 */
export function SectionNav({ sections }: { sections: NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const shown = sections.filter((s) => !(s.mobileOnly && wide.matches));
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      let passed = shown[0]?.id;
      let spanning: string | undefined;
      for (const s of shown) {
        const r = document.getElementById(s.id)?.getBoundingClientRect();
        if (!r || r.top > SPY_OFFSET) continue;
        passed = s.id;
        if (r.bottom > SPY_OFFSET) spanning = s.id;
      }
      setActive(atBottom ? shown[shown.length - 1]?.id : (spanning ?? passed));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    // top-14 clears the mobile admin bar; on desktop the sidebar is separate.
    // Needs no `overflow` other than visible/clip on any ancestor, or sticky
    // silently stops working (see AdminShell's `overflow-x-clip`).
    <nav
      aria-label="Sections"
      className="sticky top-14 md:top-0 z-20 -mx-margin-mobile md:-mx-margin-desktop px-margin-mobile md:px-margin-desktop py-3 bg-surface-off-white/90 backdrop-blur border-b border-outline-variant"
    >
      <ul className="flex gap-2 overflow-x-auto scrollbar-hide">
        {sections.map((s) => (
          <li key={s.id} className={s.mobileOnly ? "lg:hidden" : undefined}>
            <Chip
              type="button"
              icon={s.icon}
              active={active === s.id}
              aria-current={active === s.id ? "location" : undefined}
              onClick={() => scrollToSection(s.id)}
            >
              {s.label}
            </Chip>
          </li>
        ))}
      </ul>
    </nav>
  );
}
