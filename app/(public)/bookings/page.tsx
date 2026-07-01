"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { BookingDTO, CourtDTO } from "@/types";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Loader } from "@/components/shared/Loader";

type Booking = BookingDTO & { courtId: CourtDTO };
const FILTERS = ["All", "Confirmed", "Pending", "Cancelled"] as const;
type Filter = (typeof FILTERS)[number];

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-surface-variant text-deep-ink",
  CONFIRMED: "bg-court-green text-white",
  CANCELLED: "bg-error text-white",
  COMPLETED: "bg-deep-ink text-pickle-volt",
};

function BookingsInner() {
  const sp = useSearchParams();
  const [query, setQuery] = useState(sp.get("ref") ?? sp.get("email") ?? "");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<Filter>("All");
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  const lookup = useCallback(async (term: string) => {
    if (!term.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const isRef = /^PW-/i.test(term.trim());
      if (isRef) {
        const { data } = await axios.get(`/api/bookings/${term.trim()}`);
        setBookings([data.booking]);
      } else {
        const { data } = await axios.get(`/api/bookings?email=${encodeURIComponent(term.trim())}`);
        setBookings(data.bookings);
      }
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = sp.get("ref") ?? sp.get("email");
    if (initial) lookup(initial);
  }, [sp, lookup]);

  async function cancelBooking(b: Booking) {
    if (!confirm("Cancel this booking?")) return;
    try {
      await axios.patch(`/api/bookings/${b._id}`, { status: "CANCELLED" });
      toast.success("Booking cancelled.");
      setBookings((prev) => prev.map((x) => (x._id === b._id ? { ...x, status: "CANCELLED" } : x)));
    } catch {
      toast.error("Could not cancel booking.");
    }
  }

  const visible = bookings.filter((b) =>
    filter === "All" ? true : b.status === filter.toUpperCase()
  );

  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
      <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase mb-2">My Bookings</h1>
      <p className="font-body-md text-body-md text-on-surface-variant mb-6">
        No account needed — retrieve with the email or booking ID you used.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(query);
        }}
        className="flex gap-2 bg-surface-container-lowest border border-outline-variant rounded-full shadow-hard p-2 mb-6 max-w-2xl"
      >
        <div className="flex-1 flex items-center px-3">
          <Icon name="search" className="text-on-surface-variant mr-2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Email or booking ID (e.g. PW-XXXX)"
            className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md"
          />
        </div>
        <button
          type="submit"
          className="bg-court-green text-white font-button-text text-button-text uppercase px-6 py-2 rounded-full shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink transition-colors"
        >
          Find
        </button>
      </form>

      {searched && (
        <div className="flex flex-wrap gap-2 mb-6">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`font-label-bold text-label-bold uppercase px-4 py-1.5 rounded-full border transition-colors ${
                filter === f ? "bg-deep-ink text-white border-deep-ink" : "bg-white text-deep-ink border-outline-variant hover:bg-surface-container"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {loading && <Loader label="Searching" className="py-8" />}

      {searched && !loading && visible.length === 0 && (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-12 text-center">
          <Icon name="search_off" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-body-md text-on-surface-variant">
            No bookings found. Check your email or booking ID.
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
                  className="font-button-text text-button-text uppercase rounded-full border border-error text-error px-4 py-2 hover:bg-error hover:text-white transition-colors"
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
