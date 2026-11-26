"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { BookingDTO, CourtDTO } from "@/types";
import { peso, formatDate, formatTime } from "@/lib/utils";
import { toUploadDataUri } from "@/lib/imageUpload";
import { Icon } from "@/components/shared/Icon";
import { Loader } from "@/components/shared/Loader";
import { Spinner } from "@/components/shared/ui/Spinner";

const METHOD_LABEL: Record<string, string> = {
  GCASH: "GCash",
  QRPH: "QRPH",
  INSTAPAY: "InstaPay",
  MAYA: "Maya",
};

function CheckoutInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const bookingId = sp.get("bookingId");
  const [booking, setBooking] = useState<(BookingDTO & { courtId: CourtDTO }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [gcashRef, setGcashRef] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [methodIdx, setMethodIdx] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!bookingId) {
      setLoading(false);
      return;
    }
    axios
      .get(`/api/bookings/${bookingId}`)
      .then(({ data }) => setBooking(data.booking))
      .catch(() => toast.error("Booking not found."))
      .finally(() => setLoading(false));
  }, [bookingId]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      // Compress client-side so the base64 body stays under Vercel's 4.5MB limit.
      const dataUri = await toUploadDataUri(file);
      setScreenshot(dataUri);
      setFileName(file.name);
    } catch {
      toast.error("Could not read that image. Try another file.");
    }
  }

  async function submit() {
    if (!gcashRef.trim()) return toast.error("Enter your GCash reference number.");
    if (!screenshot) return toast.error("Upload your payment screenshot.");
    setSubmitting(true);
    try {
      await axios.post("/api/payments", { bookingId, gcashRef, screenshot });
      router.push(`/booking/${booking!.bookingRef}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not submit payment.");
      setSubmitting(false);
    }
  }

  if (loading) return <Loader className="min-h-[60vh]" />;
  if (!booking)
    return (
      <div className="p-12 text-center">
        <p className="font-headline-md text-headline-md uppercase mb-4">Booking not found</p>
        <Link href="/courts" className="text-court-green underline font-button-text uppercase">
          Find a court
        </Link>
      </div>
    );

  const court = booking.courtId;
  // Prefer the court's configured payment methods; fall back to legacy GCash.
  const methods = court.paymentMethods && court.paymentMethods.length > 0 ? court.paymentMethods : null;
  const method = methods ? methods[Math.min(methodIdx, methods.length - 1)] : null;
  const fallbackQr = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    `${court.gcashNumber ?? ""} ${peso(booking.amount)} ${booking.bookingRef}`
  )}`;
  const activeQr = method
    ? method.qrUrl ||
      `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        `${METHOD_LABEL[method.type]} ${method.accountNumber ?? ""} ${peso(booking.amount)} ${booking.bookingRef}`
      )}`
    : fallbackQr;
  const accountName = method?.accountName ?? court.gcashName ?? court.name;
  const accountNumber = method?.accountNumber ?? court.gcashNumber ?? "—";

  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-8 md:py-12 flex items-center justify-center">
      <div className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-2xl overflow-hidden flex flex-col shadow-hard-lg">
        <div className="bg-pickle-volt p-6 md:p-8 flex items-center gap-4">
          <Icon name="qr_code_scanner" className="text-4xl text-deep-ink-fixed" fill />
          <div>
            <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink-fixed uppercase leading-none">Manual Payment</h1>
            <p className="font-body-md text-body-md text-deep-ink-fixed mt-2 font-bold">Scan QR &amp; verify</p>
          </div>
        </div>

        <div className="p-6 md:p-8 flex flex-col md:flex-row gap-8">
          {/* Instructions + summary */}
          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant">
              <h2 className="font-headline-md text-headline-md text-court-green uppercase mb-4">Instructions</h2>
              <ol className="list-decimal list-inside font-body-md text-body-md text-on-surface-variant space-y-2">
                <li>Pick a payment option and <strong>scan its QR</strong> (or send to the account shown).</li>
                <li>Send exactly <strong className="text-deep-ink">{peso(booking.amount)}</strong>.</li>
                <li>Save the screenshot of the successful transaction.</li>
                <li>Enter the <strong>Reference No.</strong> and upload the screenshot.</li>
              </ol>
            </div>
            <div className="border-y border-outline-variant py-4">
              <h3 className="font-label-bold text-label-bold text-on-surface-variant uppercase tracking-widest mb-3">Booking Summary</h3>
              <p className="font-body-md text-body-md font-bold text-deep-ink mb-1">
                {court.name}
                {booking.unitLabel ? ` · ${booking.unitLabel}` : ""}
              </p>
              <p className="text-on-surface-variant font-body-md text-sm mb-4">
                {formatDate(booking.date)} • {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
              </p>
              <div className="flex justify-between items-center pt-2 border-t border-surface-variant">
                <span className="font-headline-md text-headline-md text-deep-ink uppercase">Total Due</span>
                <span className="font-headline-md text-headline-md text-court-green">{peso(booking.amount)}</span>
              </div>
              <p className="font-label-bold text-label-bold uppercase text-on-surface-variant mt-2">Ref: {booking.bookingRef}</p>
            </div>
          </div>

          {/* QR + form */}
          <div className="flex-1 flex flex-col gap-6">
            <div className="border border-outline-variant rounded-xl bg-surface-container-lowest overflow-hidden">
              {methods && methods.length > 1 && (
                <div className="flex flex-wrap gap-1.5 p-2 border-b border-outline-variant">
                  {methods.map((m, i) => (
                    <button
                      key={i}
                      onClick={() => setMethodIdx(i)}
                      className={`font-label-bold text-label-bold uppercase px-3 py-1 rounded-full border transition-colors ${
                        i === methodIdx ? "bg-lime-soft text-court-green border-court-green" : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:bg-surface-container"
                      }`}
                    >
                      {METHOD_LABEL[m.type]}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex flex-col items-center justify-center p-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={activeQr} alt="Payment QR" className="w-48 h-48 object-contain mb-4" />
                <p className="font-label-bold text-label-bold text-deep-ink uppercase tracking-widest">
                  {method ? `Pay via ${METHOD_LABEL[method.type]}` : "Scan to Pay"}
                </p>
                <p className="font-body-md text-body-md text-on-surface-variant mt-1">Account: {accountName}</p>
                <p className="font-body-md text-body-md text-on-surface-variant font-bold">{accountNumber}</p>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label className="font-label-bold text-label-bold text-deep-ink uppercase" htmlFor="reference">
                  Payment Reference Number
                </label>
                <input
                  id="reference"
                  value={gcashRef}
                  onChange={(e) => setGcashRef(e.target.value)}
                  placeholder="e.g. 100029384756"
                  className="bg-transparent border-0 border-b-2 border-outline focus:border-court-green focus:ring-0 px-0 py-2 font-button-text text-button-text text-deep-ink placeholder-on-tertiary-container"
                />
              </div>
              <div className="flex flex-col gap-1 mt-2">
                <label className="font-label-bold text-label-bold text-deep-ink uppercase">Upload Screenshot</label>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-xl border-2 border-dashed border-outline bg-surface-container-lowest p-6 flex flex-col items-center justify-center hover:bg-surface-container-low transition-colors group"
                >
                  {screenshot ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={screenshot} alt="preview" className="h-24 object-contain mb-2 rounded-lg border border-outline-variant" />
                      <span className="font-button-text text-button-text text-court-green">{fileName} · change</span>
                    </>
                  ) : (
                    <>
                      <Icon name="cloud_upload" className="text-3xl text-on-surface-variant mb-2 group-hover:text-court-green transition-colors" />
                      <span className="font-button-text text-button-text text-deep-ink">Click to browse</span>
                      <span className="font-body-md text-sm text-on-surface-variant mt-1">JPG, PNG (Max 5MB)</span>
                    </>
                  )}
                </button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8 bg-surface-container border-t border-outline-variant flex justify-between items-center gap-4">
          <Link href={`/courts/${court.slug}`} className="font-label-bold text-label-bold uppercase text-on-surface-variant hover:text-court-green flex items-center gap-1">
            <Icon name="close" className="text-lg" /> Cancel
          </Link>
          <button
            onClick={submit}
            disabled={submitting}
            className="bg-court-green-fixed text-white font-button-text text-button-text uppercase px-8 py-4 rounded-full shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors flex items-center gap-2 disabled:opacity-40"
          >
            {submitting ? (
              <>
                <Spinner /> Submitting…
              </>
            ) : (
              <>
                Submit Verification <Icon name="arrow_forward" className="text-xl" />
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center font-body-md">Loading…</div>}>
      <CheckoutInner />
    </Suspense>
  );
}
