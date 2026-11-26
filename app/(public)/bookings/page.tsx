"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { BookingDTO, CourtDTO } from "@/types";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Skeleton } from "@/components/shared/ui/Skeleton";

type Booking = BookingDTO & { courtId: CourtDTO };
const FILTERS = ["All", "Confirmed", "Pending", "Cancelled"] as const;
type Filter = (typeof FILTERS)[number];

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green-fixed text-white",
  CANCELLED: "bg-error-fixed text-white",
  COMPLETED: "bg-deep-ink-fixed text-pickle-volt",
};

function BookingsInner() {
  const sp = useSearchParams();
  const { data: session } = useSession();
  const isPlayer = session?.user?.userType === "player";
  const [query, setQuery] = useState(sp.get("ref") ?? "");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  // Guest lookup by booking ref only — the ref is the per-booking secret. (The
  // old email lookup returned anyone's bookings to anyone; that's gone.)
  const lookupRef = useCallback(async (term: string) => {
    const ref = term.trim();
    if (!ref) return;
    setLoading(true);
    setSearched(true);
    try {
      const { data } = await axios.get(`/api/bookings/${encodeURIComponent(ref)}`);
      setBookings(data.booking ? [data.booking] : []);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Logged-in players see all their own bookings automatically (scoped server-side).
  useEffect(() => {
    if (!isPlayer) return;
    setLoading(true);
    setSearched(true);
    axios
      .get("/api/bookings")
      .then(({ data }) => setBookings(data.bookings))
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, [isPlayer]);

  // Deep link ?ref=PW-XXXX (guests).
  useEffect(() => {
    const initial = sp.get("ref");
    if (initial && !isPlayer) lookupRef(initial);
  }, [sp, lookupRef, isPlayer]);

  async function cancelBooking(b: Booking) {
    if (!confirm("Cancel this booking?")) return;
    const prevStatus = b.status;
    // Show the cancellation right away, then confirm it with the server; put the
    // old status back if the request fails.
    setBookings((prev) => prev.map((x) => (x._id === b._id ? { ...x, status: "CANCELLED" } : x)));
    try {
      await axios.patch(`/api/bookings/${b._id}`, { status: "CANCELLED" });
      toast.success("Booking cancelled.");
    } catch {
      setBookings((prev) => prev.map((x) => (x._id === b._id ? { ...x, status: prevStatus } : x)));
      toast.error("Could not cancel booking.");
    }
  }

  const visible = bookings.filter((b) =>
    filter === "All" ? true : b.status === filter.toUpperCase()
  );

  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
      <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-2">My Bookings</h1>
      <p className="font-body-md text-body-md text-on-surface-variant mb-6">
        {isPlayer
          ? "All your bookings in one place."
          : "Enter your booking ID (PW-XXXX) to view or cancel it. Log in to see all your bookings at once."}
      </p>

      {!isPlayer && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookupRef(query);
          }}
          className="flex gap-2 bg-surface-container-lowest border border-outline-variant rounded-full shadow-hard p-2 mb-6 max-w-2xl"
        >
          <div className="flex-1 flex items-center px-3 min-w-0">
            <Icon name="search" className="text-on-surface-variant mr-2 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Booking ID (e.g. PW-XXXX)"
              aria-label="Booking ID"
              className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md"
            />
          </div>
          <button
            type="submit"
            className="bg-court-green-fixed text-white font-button-text text-button-text uppercase px-6 py-2 rounded-full shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors shrink-0"
          >
            Find
          </button>
        </form>
      )}

      {searched && (
        <div className="flex flex-wrap gap-2 mb-6">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`font-label-bold text-label-bold uppercase px-4 py-1.5 rounded-full border transition-colors ${
                filter === f ? "bg-deep-ink-fixed text-white border-deep-ink" : "bg-surface-container-lowest text-deep-ink border-outline-variant hover:bg-surface-container"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
          role="status"
          aria-busy="true"
          aria-label="Loading your bookings"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-5"
            >
              <div className="flex justify-between items-start mb-3">
                <Skeleton className="h-6 w-2/5" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 mb-4">
                {Array.from({ length: 4 }).map((_, j) => (
                  <Skeleton key={j} className="h-4 w-full" />
                ))}
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-9 w-28 rounded-full" />
                <Skeleton className="h-9 w-24 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {searched && !loading && visible.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-12 text-center">
          <Icon name="search_off" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-body-md text-on-surface-variant">
            {isPlayer ? "You have no bookings yet." : "No booking found. Check your booking ID."}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((b) => (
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
            <div className="flex gap-2">
              <Link
                href={`/booking/${b.bookingRef}`}
                className="font-button-text text-button-text uppercase rounded-full border border-deep-ink px-4 py-2 hover:bg-surface-container transition-colors"
              >
                View Receipt
              </Link>
              {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                <button
                  onClick={() => cancelBooking(b)}
                  className="font-button-text text-button-text uppercase rounded-full border border-error text-error px-4 py-2 hover:bg-error-fixed hover:text-white transition-colors"
                >
                  Cancel
                </button>
              )}
              {b.status === "CANCELLED" && b.courtId?.slug && (
                <Link
                  href={`/courts/${b.courtId.slug}`}
                  className="font-button-text text-button-text uppercase rounded-full border border-deep-ink px-4 py-2 hover:bg-surface-container transition-colors"
                >
                  Book Again
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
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

export default function MyBookingsPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center font-body-md">Loading…</div>}>
      <BookingsInner />
    </Suspense>
  );
}
