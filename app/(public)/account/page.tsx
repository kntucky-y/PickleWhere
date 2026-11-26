import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/session";
import { getPlayerBookings } from "@/lib/data";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";
import { AccountSignOut } from "./AccountSignOut";
import { AccountProfile } from "./AccountProfile";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error-fixed text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

export default async function AccountPage() {
  const session = await getAdminSession();
  if (!session?.user || session.user.userType !== "player") redirect("/account/login");

  const bookings = await getPlayerBookings(session.user.email);

  // Read name/phone from the DB rather than the session: the phone may be
  // missing there for accounts that registered without one (or signed in
  // before the token carried it).
  await connectDB();
  const profile = await User.findById(session.user.id).select("name phone").lean<{ name: string; phone?: string }>();

  return (
    <main className="flex-grow w-full max-w-3xl mx-auto px-margin-mobile py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block mb-1">
            My Account
          </span>
          <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">
            Hi, {session.user.name}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">{session.user.email}</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link href="/courts" className={buttonClass("accent", "sm", "whitespace-nowrap")}>
            Find Courts
          </Link>
          <AccountSignOut />
        </div>
      </div>

      <AccountProfile
        email={session.user.email}
        initialName={profile?.name ?? session.user.name ?? ""}
        initialPhone={profile?.phone ?? ""}
      />

      <h2 className="font-headline-md text-headline-md uppercase border-b-4 border-deep-ink pb-2 mb-6">
        My Bookings ({bookings.length})
      </h2>

      {bookings.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-12 text-center">
          <Icon name="event_busy" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-body-md text-on-surface-variant">
            You have no bookings yet. Find a court and reserve your first slot.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b._id} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-5">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-headline-md text-headline-md uppercase">{b.courtId?.name ?? "Court"}</h3>
                <span className={`font-label-bold text-label-bold uppercase rounded-full px-3 py-1 ${STATUS_BADGE[b.status]}`}>
                  {b.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 font-body-md text-body-md mb-4">
                <Row label="Date" value={formatDate(b.date)} />
                <Row label="Time" value={`${formatTime(b.startTime)} – ${formatTime(b.endTime)}`} />
                <Row label="Booking ID" value={b.bookingRef} />
                <Row label="Amount" value={peso(b.amount)} />
              </div>
              <Link href={`/booking/${b.bookingRef}`} className={buttonClass("outline", "sm")}>
                View Receipt
              </Link>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-on-surface-variant">{label}</span>
      <span className="text-deep-ink font-bold">{value}</span>
    </div>
  );
}
