import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/shared/Icon";

export const metadata: Metadata = {
  title: "Help & FAQ — PickleWhere",
  description:
    "Answers to common questions about booking pickleball courts on PickleWhere, GCash payment, accounts, and listing your court.",
};

const PLAYER_FAQS = [
  {
    q: "How do I book a court?",
    a: "Open a court, pick a date, then tap consecutive available time slots to choose your hours — the total (including any day/night pricing) is calculated automatically. Enter your details and continue to payment.",
  },
  {
    q: "How does payment work?",
    a: "Booking is held while you pay via GCash (or the court's other QR options). Send the exact amount, upload your payment screenshot and reference number, and the court verifies it. You'll get an email once it's confirmed.",
  },
  {
    q: "Do I need an account?",
    a: "No — you can book as a guest with just your name, email, and mobile number. Creating a free account at /account/register simply lets you track all your bookings in one place.",
  },
  {
    q: "How do I find my booking again?",
    a: "Go to My Bookings and look it up with the email or booking reference (PW-XXXX) you used. Logged-in players see all their bookings under My Account.",
  },
  {
    q: "Can I cancel a booking?",
    a: "Yes. Open the booking from My Bookings and cancel it there. If it was already confirmed, the slot is released back to the court.",
  },
  {
    q: "What does “Discovery only” mean on a court?",
    a: "It means the venue is listed so you can find and contact it, but the owner hasn't joined PickleWhere for online booking yet. You can still visit or reach out to them directly.",
  },
];

const OWNER_FAQS = [
  {
    q: "How do I get my court listed for booking?",
    a: "Use List your court to send us your venue details. Our team reviews it and reaches out to get you set up with an owner account linked to your venue.",
  },
  {
    q: "What happens after I'm approved?",
    a: "You receive a one-time setup link to create your login. From your dashboard you add your individual courts, set day/night pricing and availability, add your payment QR codes, and switch the listing to bookable.",
  },
  {
    q: "Do I control my pricing and hours?",
    a: "Completely. Each court can have its own type and day/night rates, and you publish only the availability you want. There's no lock-in.",
  },
];

export default function HelpPage() {
  return (
    <main className="flex-grow">
      {/* Hero */}
      <section className="bg-court-green-fixed text-white pt-24 pb-28 px-margin-mobile md:px-margin-desktop border-b-4 border-pickle-volt">
        <div className="max-w-container-max mx-auto">
          <span className="font-label-bold text-label-bold uppercase tracking-widest text-pickle-volt block mb-4">
            Help &amp; FAQ
          </span>
          <h1 className="font-display-lg text-headline-lg-mobile md:text-display-lg text-pickle-volt uppercase mb-6 leading-none tracking-tighter">
            How can we<br />help you?
          </h1>
          <p className="font-body-lg text-body-lg text-white/90 max-w-2xl">
            Quick answers for players booking courts and for owners listing theirs. Still stuck? Email
            us anytime at <a href="mailto:adminpicklewhere@gmail.com" className="text-pickle-volt underline">adminpicklewhere@gmail.com</a>.
          </p>
        </div>
      </section>

      {/* Players */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-background border-b border-outline-variant">
        <div className="max-w-container-max mx-auto">
          <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-12 flex items-center gap-3">
            <Icon name="pickleball" className="text-court-green" fill /> For players
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PLAYER_FAQS.map((f) => (
              <FaqCard key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </section>

      {/* Owners */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-container-max mx-auto">
          <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-12 flex items-center gap-3">
            <Icon name="storefront" className="text-court-green" fill /> For court owners
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {OWNER_FAQS.map((f) => (
              <FaqCard key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
        </div>
      </section>

      {/* CTAs / contact */}
      <section className="py-20 px-margin-mobile md:px-margin-desktop bg-background">
        <div className="max-w-container-max mx-auto border border-outline-variant rounded-2xl bg-surface-container-lowest shadow-hard p-8 md:p-10 text-center">
          <h2 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">Still need help?</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mb-6">
            Reach our team and we&apos;ll get back to you.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="mailto:adminpicklewhere@gmail.com"
              className="inline-flex items-center justify-center gap-2 bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase px-6 py-3 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors"
            >
              <Icon name="mail" /> Email support
            </a>
            <Link
              href="/courts"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-deep-ink text-deep-ink font-button-text text-button-text uppercase px-6 py-3 hover:bg-surface-container transition-colors"
            >
              Find courts
            </Link>
            <Link
              href="/partner"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-court-green text-court-green font-button-text text-button-text uppercase px-6 py-3 hover:bg-court-green-fixed hover:text-white transition-colors"
            >
              List your court
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function FaqCard({ q, a }: { q: string; a: string }) {
  return (
    <div className="border border-outline-variant rounded-2xl bg-surface-container-lowest p-6 shadow-hard">
      <h3 className="font-headline-md text-[18px] uppercase text-deep-ink mb-2 flex items-start gap-2">
        <Icon name="help" className="text-court-green flex-shrink-0 mt-0.5" /> {q}
      </h3>
      <p className="font-body-md text-body-md text-on-surface-variant">{a}</p>
    </div>
  );
}
