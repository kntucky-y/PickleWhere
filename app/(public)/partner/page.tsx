import type { Metadata } from "next";
import { PartnerApplyForm } from "@/components/shared/PartnerApplyForm";
import { Icon } from "@/components/shared/Icon";

export const metadata: Metadata = {
  title: "List Your Court — PickleWhere",
  description:
    "Own or manage a pickleball court in Cebu? Apply to list it on PickleWhere and start taking online bookings.",
};

const PERKS = [
  { icon: "event_available", title: "Online Bookings", desc: "Take reservations 24/7 with GCash payment verification." },
  { icon: "groups", title: "Reach More Players", desc: "Get discovered by players searching across Metro Cebu." },
  { icon: "tune", title: "You're in Control", desc: "Set your courts, hours, and day/night pricing yourself." },
];

export default function PartnerPage() {
  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        {/* Pitch */}
        <div className="lg:col-span-5 space-y-6">
          <span className="font-label-bold text-label-bold uppercase tracking-widest text-court-green block">
            For Court Owners
          </span>
          <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">List Your Court on PickleWhere</h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            Interested in joining? Tell us about your venue and our team will reach out to get you set up —
            no account needed to apply.
          </p>
          <div className="space-y-4">
            {PERKS.map((p) => (
              <div key={p.title} className="flex items-start gap-3">
                <div className="w-10 h-10 flex-shrink-0 rounded-xl bg-lime-soft flex items-center justify-center">
                  <Icon name={p.icon} className="text-court-green" fill />
                </div>
                <div>
                  <h3 className="font-headline-md text-[16px] uppercase text-deep-ink">{p.title}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant">{p.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="font-body-md text-sm text-on-surface-variant border-t border-outline-variant pt-4">
            Already partnered?{" "}
            <a href="/admin/login" className="text-court-green font-bold underline">
              Operator login
            </a>
          </p>
        </div>

        {/* Form */}
        <div className="lg:col-span-7">
          <PartnerApplyForm />
        </div>
      </div>
    </main>
  );
}
