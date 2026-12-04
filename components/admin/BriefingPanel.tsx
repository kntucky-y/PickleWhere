import Link from "next/link";
import { Icon } from "@/components/shared/Icon";
import { BriefingDrawer } from "@/components/admin/BriefingDrawer";
import type { Briefing, BriefingGroup } from "@/lib/briefing";

const GROUPS: { group: BriefingGroup; label: string }[] = [
  { group: "action", label: "Needs you" },
  { group: "update", label: "What's new" },
];

// Formatted in Cebu time on the server, so it reads the same wherever it renders.
const clock = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });

/**
 * "Today at a glance" for the operator dashboard: a header button that opens
 * the briefing in a side panel (BriefingDrawer). Every row is a link to the page
 * where that thing is handled. The rows are counted and worded on the server;
 * only the headline and the row order may come from the AI (see lib/briefing.ts).
 */
export function BriefingPanel({ briefing }: { briefing: Briefing }) {
  const { headline, items, aiAt } = briefing;
  const actionCount = items.filter((i) => i.group === "action").length;

  return (
    <BriefingDrawer actionCount={actionCount}>
      <p className="rounded-2xl border border-court-green/20 bg-lime-soft/60 p-4 font-body-lg text-body-lg text-deep-ink">
        {headline}
      </p>

      {GROUPS.map(({ group, label }) => {
        const rows = items.filter((i) => i.group === group);
        if (!rows.length) return null;
        return (
          <div key={group} className="mt-6">
            <h3 className="mb-2 font-label-bold text-label-bold uppercase text-on-surface-variant">{label}</h3>
            <ul className="flex flex-col gap-2">
              {rows.map((item, i) => (
                <li key={item.key} className="animate-card-in" style={{ animationDelay: `${i * 70}ms` }}>
                  <Link
                    href={item.href}
                    className="group flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-3 transition duration-200 ease-soft hover:border-court-green motion-safe:hover:-translate-y-0.5"
                  >
                    {item.count === null ? (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay-orange/15 text-clay-orange">
                        <Icon name="warning" className="text-[20px]" />
                      </span>
                    ) : (
                      <span
                        className={
                          group === "action"
                            ? "grid h-9 min-w-9 shrink-0 place-items-center rounded-full bg-pickle-volt px-2 font-headline-md text-[16px] text-deep-ink-fixed"
                            : "grid h-9 min-w-9 shrink-0 place-items-center rounded-full bg-surface-container px-2 font-headline-md text-[16px] text-deep-ink"
                        }
                      >
                        {item.count}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block font-body-md text-[15px] leading-snug text-deep-ink">{item.text}</span>
                      <span className="mt-1 block font-label-bold text-[12px] uppercase text-court-green">{item.cta}</span>
                    </span>
                    <Icon
                      name="chevron_right"
                      className="shrink-0 text-on-surface-variant transition-transform duration-200 ease-soft group-hover:translate-x-0.5"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}

      {aiAt && (
        <p className="mt-6 font-body-md text-[12px] text-on-surface-variant">
          Headline and order by AI at {clock.format(new Date(aiAt))}. Each row is counted live from your records.
        </p>
      )}
    </BriefingDrawer>
  );
}
