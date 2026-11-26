import Link from "next/link";
import { getPopularCourts, getCities } from "@/lib/data";
import { CourtDTO } from "@/types";
import { CourtCard } from "@/components/shared/CourtCard";
import { HeroSearch } from "@/components/shared/HeroSearch";
import { SectionHeading } from "@/components/shared/ui/SectionHeading";
import { Icon } from "@/components/shared/Icon";
import { buttonClass } from "@/components/shared/ui/Button";

// ISR: serve cached HTML, refresh in the background every minute so new courts /
// ratings surface quickly (mutations also revalidate their paths on write).
export const revalidate = 60;

// Section background photos. Each tries the local file first (drop your images
// into public/images/), then falls back to a pickleball court photo so the page
// always looks photographic.
const FALLBACK = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1600&q=80";
const HERO_BG = `url('/images/hero.jpg'), url('${FALLBACK}')`;
const JOIN_BG = `url('/images/join.jpg'), url('${FALLBACK}')`;
const CTA_BG = `url('/images/cta.jpg'), url('${FALLBACK}')`;

const steps = [
  { icon: "location_on", title: "Find a court", body: "Browse courts across Metro Cebu by location, surface, and amenities — on a live map." },
  { icon: "event_available", title: "Book a slot", body: "Check real-time availability and lock in your preferred block of hours instantly." },
  { icon: "pickleball", title: "Pay & play", body: "Send your GCash payment, get verified by the court, grab your paddle, and play." },
];

export default async function HomePage() {
  // Resilient: if the DB is briefly unavailable at build/render, show the shell
  // and let ISR refill it on the next revalidation rather than failing the page.
  let popular: CourtDTO[] = [];
  let cities: string[] = [];
  try {
    [popular, cities] = await Promise.all([getPopularCourts(3), getCities()]);
  } catch {
    /* render with empty data; ISR revalidates later */
  }

  return (
    <main>
      {/* Hero — full-bleed court photo with the navbar overlaid on top */}
      <section
        className="relative bg-court-green-fixed bg-cover bg-center min-h-[92vh] flex items-center"
        style={{ backgroundImage: HERO_BG }}
      >
        {/* Scrim uses the FIXED brand green so it stays dark in dark mode (the
            flipping `court-green` token turns light and let the photo glare). */}
        <div className="absolute inset-0 bg-gradient-to-r from-court-green-fixed/95 via-court-green-fixed/75 to-court-green-fixed/25" />
        <div className="absolute inset-0 hidden dark:block bg-deep-ink-fixed/35 pointer-events-none" />
        <div className="relative w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-28 pb-16">
          <div className="max-w-2xl text-white">
            <span className="font-label-bold text-label-bold uppercase tracking-widest text-pickle-volt block mb-4">
              Metro Cebu · Pickleball
            </span>
            <h1 className="font-display-lg text-headline-lg-mobile md:text-display-lg text-white uppercase leading-[1.03] mb-6">
              Find &amp; book a pickleball court{" "}
              <span className="text-pickle-volt whitespace-nowrap">near you</span>
            </h1>
            <p className="font-body-lg text-body-lg text-white/85 max-w-md mb-2">
              The easiest way to discover, compare, and reserve courts across Metro Cebu —
              no account required.
            </p>
            <HeroSearch />
            {cities.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {cities.map((c) => (
                  <Link
                    key={c}
                    href={`/courts?city=${encodeURIComponent(c)}`}
                    className="bg-surface-container-lowest/10 hover:bg-pickle-volt hover:text-deep-ink-fixed border border-white/30 text-white px-4 py-2.5 md:py-1.5 rounded-full font-label-bold text-label-bold uppercase transition-colors"
                  >
                    {c}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 md:py-24 bg-surface-container-low">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop">
          <span className="block text-center font-label-bold text-label-bold uppercase tracking-widest text-court-green mb-10">
            How it works
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            {steps.map((s, i) => (
              <div
                key={s.title}
                className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-8 relative hover:-translate-y-1 transition-transform"
              >
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-lime-soft flex items-center justify-center">
                    <Icon name={s.icon} className="text-3xl text-court-green" fill />
                  </div>
                  <span className="font-display-lg text-headline-lg text-outline-variant">{i + 1}</span>
                </div>
                <h2 className="font-headline-md text-headline-md text-deep-ink uppercase mb-3">{s.title}</h2>
                <p className="font-body-md text-body-md text-on-surface-variant">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partner band — diagonal photo ribbon with a blue wash */}
      <section
        className="relative bg-royal-blue bg-cover bg-center text-white"
        style={{ backgroundImage: JOIN_BG, clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - 10vw))" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-royal-blue/95 via-royal-blue/80 to-royal-blue/25" />
        <div className="absolute inset-0 hidden dark:block bg-deep-ink-fixed/35 pointer-events-none" />
        <div className="relative max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-24 md:pt-28 pb-[calc(10vw+6rem)]">
          <div className="max-w-lg">
            <span className="font-label-bold text-label-bold uppercase tracking-widest text-pickle-volt block mb-4">
              For court operators
            </span>
            <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase mb-4">
              List your court on PickleWhere
            </h2>
            <p className="font-body-lg text-body-lg text-white/85 mb-8">
              Reach players across Metro Cebu, manage availability, and take bookings online.
              Already listed for discovery? Claim your venue in minutes.
            </p>
            <Link href="/partner" className={buttonClass("accent", "lg")}>
              List your court <Icon name="arrow_forward" />
            </Link>
          </div>
        </div>
      </section>

      {/* Popular courts */}
      <section className="py-16 md:py-24">
        <div className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop">
          <div className="flex justify-between items-end mb-10 md:mb-12">
            <SectionHeading eyebrow="Top rated" title="Popular courts" />
            <Link
              href="/courts"
              className="font-button-text text-button-text text-court-green hover:text-royal-blue underline uppercase hidden md:block"
            >
              View all courts
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {popular.map((court) => (
              <CourtCard key={court._id} court={court} />
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA — photo band with a diagonal top edge */}
      <section
        className="relative bg-court-green-fixed bg-cover bg-center text-white"
        style={{ backgroundImage: CTA_BG, clipPath: "polygon(0 0, 100% 8vw, 100% 100%, 0 100%)" }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-deep-ink-fixed/85 via-court-green-fixed/80 to-court-green-fixed/50" />
        <div className="absolute inset-0 hidden dark:block bg-deep-ink-fixed/35 pointer-events-none" />
        <div className="relative max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop pt-[calc(8vw+3rem)] pb-24 text-center flex flex-col items-center">
          <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg uppercase mb-4">
            Ready to play?
          </h2>
          <p className="font-body-lg text-body-lg text-white/85 max-w-md mb-8">
            Find your court, pick your hours, and book in under a minute.
          </p>
          <Link href="/courts" className={buttonClass("accent", "lg")}>
            Find courts <Icon name="arrow_forward" />
          </Link>
        </div>
      </section>
    </main>
  );
}
