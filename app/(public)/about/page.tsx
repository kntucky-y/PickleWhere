import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/shared/Icon";

export const metadata: Metadata = {
  title: "About — PickleWhere",
  description:
    "PickleWhere helps players find and book pickleball courts across Metro Cebu, and helps court owners reach more players.",
};

const STEPS = [
  { icon: "search", title: "Find a court", body: "Browse courts across Metro Cebu by location, surface, court type, and price." },
  { icon: "event_available", title: "Book a slot", body: "Pick your court and consecutive hours, with day/night pricing calculated automatically." },
  { icon: "pickleball", title: "Pay & play", body: "Send your GCash payment, get verified by the venue, grab your paddle, and play." },
];

const VALUES = [
  { icon: "explore", title: "Built for Metro Cebu", body: "Our scope is the whole of Metro Cebu — its 7 cities and 6 municipalities — from Cebu City and Mandaue to Liloan, Consolacion, Minglanilla and beyond." },
  { icon: "verified_user", title: "Real, verified play", body: "Bookings are confirmed once the court verifies your GCash payment, so your slot is genuinely held." },
  { icon: "storefront", title: "Fair to venues", body: "Court owners stay in control of their courts, hours, and day/night pricing — no lock-in." },
];

export default function AboutPage() {
  return (
    <main className="flex-grow">
      {/* Hero */}
      <section className="bg-court-green-fixed text-white pt-24 pb-28 px-margin-mobile md:px-margin-desktop border-b-4 border-pickle-volt">
        <div className="max-w-container-max mx-auto">
          <span className="font-label-bold text-label-bold uppercase tracking-widest text-pickle-volt block mb-4">
            About PickleWhere
          </span>
          <h1 className="font-display-lg text-headline-lg-mobile md:text-display-lg text-pickle-volt uppercase mb-6 leading-none tracking-tighter">
            The home for<br />pickleball in<br />Metro Cebu
          </h1>
          <p className="font-body-lg text-body-lg text-white/90 max-w-2xl">
            PickleWhere makes it effortless to discover and book pickleball courts across Metro Cebu —
            and gives court owners a simple way to reach more players.
          </p>
        </div>
      </section>

      {/* Mission */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-background border-b border-outline-variant">
        <div className="max-w-container-max mx-auto grid grid-cols-1 lg:grid-cols-2 gap-gutter items-center">
          <div className="space-y-5">
            <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase">Our mission</h2>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              Pickleball is booming in Cebu, but finding an open court — and knowing the rates and
              hours — has meant scrolling through scattered Facebook pages and group chats.
            </p>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              We bring every court into one map and one search, so players spend less time hunting and
              more time on the court, and owners get discovered by the players already looking for them.
            </p>
            <Link
              href="/courts"
              className="inline-flex items-center gap-2 bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase px-6 py-3 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors"
            >
              Find a court <Icon name="arrow_forward" />
            </Link>
          </div>
          <div className="grid gap-4">
            {VALUES.map((v) => (
              <div key={v.title} className="border border-outline-variant rounded-2xl bg-surface-container-lowest p-6 shadow-hard flex items-start gap-4">
                <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-lime-soft flex items-center justify-center">
                  <Icon name={v.icon} className="text-court-green" fill />
                </div>
                <div>
                  <h3 className="font-headline-md text-[18px] uppercase text-deep-ink mb-1">{v.title}</h3>
                  <p className="font-body-md text-body-md text-on-surface-variant">{v.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-container-max mx-auto">
          <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-16 text-center">
            How PickleWhere works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {STEPS.map((s, i) => (
              <div
                key={s.title}
                className="border border-outline-variant rounded-2xl bg-surface-container-lowest p-8 relative flex flex-col items-center text-center shadow-hard hover:-translate-y-1 transition-transform"
              >
                <div className="w-16 h-16 bg-pickle-volt rounded-2xl flex items-center justify-center mb-6 absolute -top-8 -left-4 shadow-hard-sm">
                  <span className="font-headline-md text-headline-md text-deep-ink">{i + 1}</span>
                </div>
                <Icon name={s.icon} className="text-6xl text-court-green mb-4" fill />
                <h3 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">{s.title}</h3>
                <p className="font-body-md text-body-md text-on-surface-variant">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* For owners */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-court-green-fixed text-white border-b border-outline-variant">
        <div className="max-w-container-max mx-auto flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-pickle-volt uppercase mb-4">Own or manage a court?</h2>
            <p className="font-body-lg text-body-lg text-white/90">
              Get listed on PickleWhere and start taking online bookings. Tell us about your venue and
              our team will reach out to set you up — you control your courts, hours, and pricing.
            </p>
          </div>
          <Link
            href="/partner"
            className="flex-shrink-0 inline-flex items-center gap-2 bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase px-8 py-4 shadow-hard-sm hover:bg-surface-container-lowest transition-colors"
          >
            List your court <Icon name="arrow_forward" />
          </Link>
        </div>
      </section>

      {/* Contact */}
      <section className="py-20 px-margin-mobile md:px-margin-desktop bg-background">
        <div className="max-w-container-max mx-auto text-center">
          <h2 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">Get in touch</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mb-4">
            Questions, feedback, or partnership inquiries?
          </p>
          <a
            href="mailto:adminpicklewhere@gmail.com"
            className="inline-flex items-center gap-2 font-button-text text-button-text uppercase text-court-green underline hover:text-pickle-volt"
          >
            <Icon name="mail" /> adminpicklewhere@gmail.com
          </a>
        </div>
      </section>
    </main>
  );
}
