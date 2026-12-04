import Link from "next/link";
import { after } from "next/server";
import { getAdminSession } from "@/lib/session";
import { getBriefing, type BriefingUser } from "@/lib/briefing";
import { BriefingPanel } from "@/components/admin/BriefingPanel";
import {
  getAdminStats,
  getPendingPayments,
  getCourtBookings,
  getPlatformStats,
  getAllCourts,
  getPendingApplicationCount,
} from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { AutoRefresh } from "@/components/shared/AutoRefresh";
import { RefreshSoon } from "@/components/shared/RefreshSoon";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";
import { StatusBadge, bookingStatus } from "@/components/admin/StatusBadge";
import { cn, formatDate, formatTime, peso, todayStr } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** A populated payment's status, read inline: `proofOf` lives in a client module, which a server page can't call. */
const paymentOf = (p: unknown): string | undefined =>
  p && typeof p === "object" && "status" in p ? String((p as { status: unknown }).status) : undefined;

export default async function AdminDashboard() {
  const session = await getAdminSession();
  if (session!.user.role === "ADMIN") return <PlatformDashboard user={session!.user} />;

  const courtId = session!.user.courtId!;
  const today = todayStr();

  const [stats, pending, todayBookings, brief] = await Promise.all([
    getAdminStats(courtId),
    getPendingPayments(courtId),
    getCourtBookings(courtId, { date: today }),
    getBriefing(session!.user),
  ]);
  // Rewording runs after the response; AutoRefresh shows it on the next poll.
  if (brief?.refresh) after(brief.refresh);
  // First come, first served: show the earliest-placed booking first.
  pending.sort(
    (a, b) =>
      new Date(a.bookingId?.createdAt ?? 0).getTime() - new Date(b.bookingId?.createdAt ?? 0).getTime()
  );

  return (
    <AdminShell>
      <AutoRefresh />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Dashboard</h1>
        {brief && <BriefingPanel briefing={brief.briefing} />}
      </header>

      {/* Compact stats. On phones they come last: what needs doing (payments to
          verify, today's bookings) matters more there than the totals. */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-md:order-last">
        <StatTile label="Payments to review" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" href="/admin/bookings" />
        <StatTile label="Today's bookings" value={stats.todayBookings} icon="pickleball" accentClass="text-court-green" href="/admin/bookings" />
        <StatTile label="Utilization" value={`${stats.utilization}%`} icon="analytics" highlight />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
        {/* Payments awaiting verification — a summary only. Approving/rejecting
            now lives on the Bookings tab (verifying a payment confirms the
            booking), so this points there instead of duplicating the action. */}
        <section className="lg:col-span-8 flex flex-col gap-4">
          <div className="flex flex-col gap-1 border-b-2 border-court-green pb-2">
            <div className="flex justify-between items-end gap-3">
              <h2 className="font-headline-md text-headline-md text-deep-ink uppercase">Payments to review</h2>
              {pending.length > 0 && (
                <span className="bg-clay-orange/15 text-deep-ink font-label-bold text-label-bold rounded-full px-3 py-1 whitespace-nowrap">
                  {pending.length} to review
                </span>
              )}
            </div>
            <p className="font-body-md text-sm text-on-surface-variant">
              Players who&apos;ve sent payment. Each booking is confirmed only once you approve it, first come, first served.
            </p>
          </div>
          {pending.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-outline-variant p-10 text-center">
              <Icon name="task_alt" className="text-5xl text-court-green mb-2" />
              <p className="font-body-md text-on-surface-variant">Nothing to review — you&apos;re all caught up.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {pending.map((p) => (
                  <div
                    key={p._id}
                    className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-headline-md text-[16px] text-deep-ink truncate">
                        {p.bookingId?.playerName ?? "—"}
                      </p>
                      <p className="font-body-md text-sm text-on-surface-variant truncate">
                        {p.bookingId?.bookingRef}
                        {p.bookingId?.date ? ` · ${formatDate(p.bookingId.date)}` : ""}
                        {p.bookingId?.startTime
                          ? ` · ${formatTime(p.bookingId.startTime)}–${formatTime(p.bookingId.endTime)}`
                          : ""}
                      </p>
                    </div>
                    <span className="font-headline-md text-[16px] text-court-green whitespace-nowrap">
                      {peso(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <Link href="/admin/bookings" className={buttonClass("primary", "sm", "self-start")}>
                <Icon name="payments" className="text-base" /> Review payments
              </Link>
            </>
          )}
        </section>

        {/* Today's bookings */}
        <section className="lg:col-span-4 flex flex-col gap-4">
          <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2">
            Today&apos;s Bookings
          </h2>
          {todayBookings.length === 0 ? (
            <p className="font-body-md text-on-surface-variant rounded-2xl border-2 border-dashed border-outline-variant p-6 text-center">
              No bookings today yet.
            </p>
          ) : (
            todayBookings.map((b) => (
              <div key={b._id} className="bg-surface-container-lowest border border-outline-variant rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <b className="font-headline-md text-[18px] shrink-0">{formatTime(b.startTime)}</b>
                  <span className="font-body-md text-sm text-on-surface-variant truncate">{b.playerName}</span>
                </div>
                <StatusBadge status={bookingStatus(b.status, paymentOf(b.paymentId))} className="shrink-0" />
              </div>
            ))
          )}
          <Link href="/admin/bookings" className={buttonClass("outline", "sm")}>
            View all bookings
          </Link>
        </section>
      </div>
    </AdminShell>
  );
}

async function PlatformDashboard({ user }: { user: BriefingUser }) {
  const [stats, courts, pendingApplications, brief] = await Promise.all([
    getPlatformStats(),
    getAllCourts(),
    getPendingApplicationCount(),
    getBriefing(user),
  ]);
  if (brief?.refresh) after(brief.refresh);

  // "Listed" = visible on the platform (isActive); "Online booking" = accepting
  // bookings (isBookable).
  const byCity = courts.reduce<Record<string, number>>((acc, c) => {
    acc[c.city] = (acc[c.city] ?? 0) + 1;
    return acc;
  }, {});
  const maxCity = Math.max(1, ...Object.values(byCity));

  return (
    <AdminShell>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Admin Dashboard</h1>
        {brief && <BriefingPanel briefing={brief.briefing} />}
      </header>

      {/* No AutoRefresh here, so fetch once more to pick up the new wording. */}
      {brief?.refresh && <RefreshSoon />}

      <section className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        <StatTile label="Listed courts" value={stats.totalCourts} icon="stadium" accentClass="text-court-green" href="/admin/courts" />
        <StatTile label="Court owners" value={stats.totalOwners} icon="group" accentClass="text-clay-orange" href="/admin/owners" />
        <StatTile label="Total bookings" value={stats.totalBookings} icon="event_note" highlight href="/admin/bookings" />
        <StatTile label="Online booking on" value={stats.bookableCourts} icon="pickleball" accentClass="text-court-green" href="/admin/courts" />
        <StatTile label="Payments to review" value={stats.pendingPayments} icon="payments" accentClass="text-clay-orange" href="/admin/payments" />
        <StatTile label="New applications" value={pendingApplications} icon="inbox" accentClass="text-clay-orange" href="/admin/applications" />
      </section>

      {/* Analytics — lives here at the bottom of the dashboard, not a separate tab. */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6">
        <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-6">
          Courts by City
        </h2>
        <div className="space-y-3">
          {Object.entries(byCity)
            .sort((a, b) => b[1] - a[1])
            .map(([city, count]) => (
              <div key={city} className="flex items-center gap-3">
                <span className="w-40 font-label-bold text-label-bold uppercase text-deep-ink">{city}</span>
                <div className="flex-1 bg-surface-variant rounded-full h-6 overflow-hidden">
                  <div
                    className="bg-pickle-volt h-full rounded-full"
                    style={{ width: `${(count / maxCity) * 100}%` }}
                  />
                </div>
                <span className="font-headline-md text-[16px] text-deep-ink w-8 text-right">{count}</span>
              </div>
            ))}
        </div>
      </section>
    </AdminShell>
  );
}

/**
 * A compact stat. It's a link when there's a page behind the number, and only
 * then does it lift on hover — a card that moves under the cursor but goes
 * nowhere reads as broken. The highlight tile sits on fixed lime in light mode
 * (with non-flipping ink); in dark mode it drops to the deep lime-soft with lime
 * text, since full lime glows on the charcoal background.
 */
function StatTile({
  label,
  value,
  icon,
  accentClass = "text-deep-ink",
  highlight,
  href,
}: {
  label: string;
  value: string | number;
  icon: string;
  accentClass?: string;
  highlight?: boolean;
  href?: string;
}) {
  // Phones: a short row (label left, number right) — three uppercase labels
  // side by side don't fit 375px. From `sm`: a small tile, number underneath.
  const className = cn(
    "rounded-2xl border p-4 flex items-center justify-between gap-3 sm:flex-col sm:items-stretch min-w-0",
    highlight
      ? "bg-pickle-volt text-deep-ink-fixed border-transparent dark:bg-lime-soft dark:text-pickle-volt dark:border-pickle-volt/30"
      : "bg-surface-container-lowest text-deep-ink border-outline-variant",
    href && "shadow-hard-sm transition duration-200 ease-soft motion-safe:hover:-translate-y-0.5 hover:border-court-green"
  );
  const body = (
    <>
      <div className="flex items-center gap-2 min-w-0 sm:justify-between sm:items-start">
        <span className={cn("font-label-bold text-label-bold uppercase", !highlight && "text-on-surface-variant")}>
          {label}
        </span>
        <Icon name={icon} className={cn("shrink-0 text-xl max-sm:order-first", !highlight && accentClass)} fill />
      </div>
      <span className="font-display-lg text-headline-lg-mobile md:text-headline-lg leading-none">{value}</span>
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
