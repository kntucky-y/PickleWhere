import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/session";
import { getPlatformStats, getAllCourts } from "@/lib/data";
import { AdminShell } from "@/components/admin/AdminShell";
import { Icon } from "@/components/shared/Icon";
import { peso } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  const session = await getAdminSession();
  if (session!.user.role !== "ADMIN") redirect("/admin");

  const [stats, courts] = await Promise.all([getPlatformStats(), getAllCourts()]);

  // Courts grouped by city for a simple distribution view.
  const byCity = courts.reduce<Record<string, number>>((acc, c) => {
    acc[c.city] = (acc[c.city] ?? 0) + 1;
    return acc;
  }, {});
  const maxCity = Math.max(1, ...Object.values(byCity));

  return (
    <AdminShell>
      <header>
        <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
          Platform Insights
        </span>
        <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Analytics</h1>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter">
        <Stat label="Total Courts" value={stats.totalCourts} icon="stadium" />
        <Stat label="Bookable Courts" value={stats.bookableCourts} icon="sports_tennis" />
        <Stat label="Court Owners" value={stats.totalOwners} icon="group" />
        <Stat label="Total Bookings" value={stats.totalBookings} icon="event_note" />
        <Stat label="Pending Payments" value={stats.pendingPayments} icon="payments" />
        <Stat label="Verified Revenue" value={peso(stats.revenue)} icon="payments" highlight />
      </section>

      <section className="bg-surface border-2 border-deep-ink p-6">
        <h2 className="font-headline-md text-headline-md uppercase border-b-4 border-deep-ink pb-2 mb-6">
          Courts by City
        </h2>
        <div className="space-y-3">
          {Object.entries(byCity)
            .sort((a, b) => b[1] - a[1])
            .map(([city, count]) => (
              <div key={city} className="flex items-center gap-3">
                <span className="w-40 font-label-bold text-label-bold uppercase text-deep-ink">{city}</span>
                <div className="flex-1 bg-surface-variant border-2 border-deep-ink h-6">
                  <div
                    className="bg-pickle-volt h-full border-r-2 border-deep-ink"
                    style={{ width: `${(count / maxCity) * 100}%` }}
                  />
                </div>
                <span className="font-headline-md text-[16px] w-8 text-right">{count}</span>
              </div>
            ))}
        </div>
      </section>
    </AdminShell>
  );
}

function Stat({
  label,
  value,
  icon,
  highlight,
}: {
  label: string;
  value: string | number;
  icon: string;
  highlight?: boolean;
}) {
  return (
    <div className={`border-2 border-deep-ink p-6 flex flex-col justify-between min-h-[140px] relative ${highlight ? "bg-pickle-volt" : "bg-surface"}`}>
      <div className="absolute top-2 right-2">
        <Icon name={icon} className="text-court-green" fill />
      </div>
      <h2 className="font-label-bold text-label-bold uppercase tracking-widest text-deep-ink">{label}</h2>
      <div className="font-display-lg text-display-lg text-deep-ink leading-none">{value}</div>
    </div>
  );
}
