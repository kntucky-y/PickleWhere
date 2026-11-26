import Link from "next/link";
import { notFound } from "next/navigation";
import { getBookingByRef } from "@/lib/data";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

export const dynamic = "force-dynamic";

const STATUS_META: Record<string, { label: string; className: string; icon: string }> = {
  PENDING: { label: "Pending Verification", className: "bg-surface-variant text-deep-ink", icon: "hourglass_top" },
  CONFIRMED: { label: "Confirmed", className: "bg-court-green-fixed text-white", icon: "check_circle" },
  CANCELLED: { label: "Cancelled", className: "bg-error-fixed text-white", icon: "cancel" },
  COMPLETED: { label: "Completed", className: "bg-deep-ink-fixed text-pickle-volt", icon: "verified" },
};

export default async function ConfirmationPage({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  const booking = await getBookingByRef(ref);
  if (!booking) notFound();

  const court = booking.courtId;
  const meta = STATUS_META[booking.status] ?? STATUS_META.PENDING;
  const step = booking.status === "CONFIRMED" || booking.status === "COMPLETED" ? 3 : booking.status === "CANCELLED" ? 0 : 2;

  return (
    <main className="flex-grow w-full max-w-2xl mx-auto px-margin-mobile py-12 flex flex-col items-center text-center">
      <div className="w-20 h-20 bg-pickle-volt rounded-2xl flex items-center justify-center shadow-hard mb-6">
        <Icon name={meta.icon} className="text-4xl text-deep-ink-fixed" fill />
      </div>
      <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-3">
        {booking.status === "CONFIRMED" ? "Booking Confirmed!" : "Booking Submitted!"}
      </h1>
      <p className="font-body-lg text-body-lg text-on-surface-variant mb-8 max-w-md">
        {booking.status === "CONFIRMED"
          ? "You're all set. A confirmation email has been sent. See you on the court!"
          : "Your slot is held. You'll get an email once the court verifies your GCash payment."}
      </p>

      {/* Details */}
      <div className="w-full bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 text-left mb-8">
        <div className="flex justify-between items-center mb-5 pb-4 border-b border-outline-variant">
          <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">Booking Details</span>
          <span className={`font-label-bold text-label-bold uppercase rounded-full px-3 py-1 flex items-center gap-1 ${meta.className}`}>
            <Icon name={meta.icon} className="text-sm" fill /> {meta.label}
          </span>
        </div>
        <DetailRow label="Booking ID" value={booking.bookingRef} mono />
        <DetailRow label="Venue" value={court.name} />
        {booking.unitLabel && <DetailRow label="Court" value={booking.unitLabel} />}
        <DetailRow label="Date" value={formatDate(booking.date)} />
        <DetailRow label="Time" value={`${formatTime(booking.startTime)} – ${formatTime(booking.endTime)}`} />
        <DetailRow label="Amount" value={peso(booking.amount)} />
        {booking.paymentId && typeof booking.paymentId === "object" && (
          <DetailRow label="GCash Ref" value={maskRef(booking.paymentId.gcashRef)} mono />
        )}
      </div>

      {/* Timeline */}
      {booking.status !== "CANCELLED" && (
        <div className="w-full flex items-center gap-2 mb-8">
          <TimelineStep label="Submitted" done={step >= 1} />
          <div className={`flex-1 border-t-2 border-dashed ${step >= 2 ? "border-court-green" : "border-outline-variant"}`} />
          <TimelineStep label="Verifying" done={step >= 2} active={step === 2} />
          <div className={`flex-1 border-t-2 border-dashed ${step >= 3 ? "border-court-green" : "border-outline-variant"}`} />
          <TimelineStep label="Confirmed" done={step >= 3} />
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        <Link
          href={`/bookings?ref=${booking.bookingRef}`}
          className="bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase px-6 py-3 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors flex items-center justify-center gap-2"
        >
          View My Bookings <Icon name="arrow_forward" />
        </Link>
        <Link
          href="/courts"
          className="rounded-full border border-deep-ink font-button-text text-button-text uppercase px-6 py-3 hover:bg-surface-container transition-colors"
        >
          Find Another Court
        </Link>
      </div>
    </main>
  );
}

function maskRef(ref: string) {
  if (ref.length <= 4) return ref;
  return ref.slice(0, 1) + "•••••" + ref.slice(-3);
}

function DetailRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex justify-between items-center py-1.5 font-body-md text-body-md">
      <span className="text-on-surface-variant">{label}</span>
      <span className={`text-deep-ink font-bold ${mono ? "tracking-wider" : ""}`}>{value}</span>
    </div>
  );
}

function TimelineStep({ label, done, active }: { label: string; done: boolean; active?: boolean }) {
  return (
    <span
      className={`font-label-bold text-label-bold uppercase rounded-full px-3 py-1 border flex items-center gap-1 ${
        active ? "bg-surface-variant border-outline-variant" : done ? "bg-pickle-volt text-deep-ink-fixed border-court-green" : "bg-surface-container-lowest text-on-surface-variant border-outline-variant"
      }`}
    >
      {done && <Icon name="check" className="text-[12px]" />}
      {label}
    </span>
  );
}
