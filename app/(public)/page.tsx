import Link from "next/link";
import { getPopularCourts, getCities } from "@/lib/data";
import { CourtDTO } from "@/types";
import { CourtCard } from "@/components/shared/CourtCard";
import { HeroSearch } from "@/components/shared/HeroSearch";
import { Icon } from "@/components/shared/Icon";

// ISR: courts/cities change rarely — serve cached HTML, refresh every 10 min.
export const revalidate = 600;

const steps = [
  { icon: "location_on", title: "Find a court", body: "Browse courts across Metro Cebu based on your location, preferred surface, and amenities." },
  { icon: "event_available", title: "Book a slot", body: "Check real-time availability and secure your preferred time block instantly." },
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
      {/* Hero */}
      <section className="relative bg-court-green text-white pt-24 pb-32 px-margin-mobile md:px-margin-desktop overflow-hidden border-b-4 border-pickle-volt">
        <div className="relative z-10 max-w-container-max mx-auto text-center md:text-left">
          <h1 className="font-display-lg text-display-lg text-pickle-volt uppercase mb-6 leading-none tracking-tighter">
            Find &amp; book a<br />
            pickleball court<br />
            across Metro Cebu
          </h1>
          <div className="md:flex md:justify-start justify-center flex">
            <HeroSearch />
          </div>
          {cities.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2 justify-center md:justify-start">
              {cities.map((c) => (
                <Link
                  key={c}
                  href={`/courts?city=${encodeURIComponent(c)}`}
                  className="bg-white/10 hover:bg-pickle-volt hover:text-deep-ink border-2 border-white/40 text-white px-4 py-1 font-label-bold text-label-bold uppercase transition-colors"
                >
                  {c}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-surface-container-low border-b-2 border-deep-ink">
        <div className="max-w-container-max mx-auto">
          <h2 className="font-headline-lg text-headline-lg text-deep-ink uppercase mb-16 text-center">
            How it works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((s, i) => (
              <div
                key={s.title}
                className="border-2 border-deep-ink bg-white p-8 relative flex flex-col items-center text-center shadow-hard hover:-translate-y-1 transition-transform"
              >
                <div className="w-16 h-16 bg-pickle-volt border-2 border-deep-ink flex items-center justify-center mb-6 absolute -top-8 -left-4 shadow-hard-sm">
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

      {/* Popular courts */}
      <section className="py-24 px-margin-mobile md:px-margin-desktop bg-background">
        <div className="max-w-container-max mx-auto">
          <div className="flex justify-between items-end mb-12 border-b-4 border-deep-ink pb-4">
            <h2 className="font-headline-lg text-headline-lg text-deep-ink uppercase">Popular Courts</h2>
            <Link
              href="/courts"
              className="font-button-text text-button-text text-court-green hover:text-pickle-volt underline uppercase hidden md:block"
            >
              View All Courts
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {popular.map((court) => (
              <CourtCard key={court._id} court={court} />
            ))}
          </div>
          <div className="mt-8 text-center md:hidden">
            <Link href="/courts" className="font-button-text text-button-text text-court-green underline uppercase">
              View All Courts
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
