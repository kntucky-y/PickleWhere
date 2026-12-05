import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getCourtBySlug, getCourtUnits, getCourtReviews, getCourtSlugs } from "@/lib/data";
import { Icon } from "@/components/shared/Icon";
import { BookingBox } from "@/components/shared/BookingBox";
import { MobileBookBar } from "@/components/shared/MobileBookBar";
import { BookmarkButton } from "@/components/shared/BookmarkButton";
import { CourtReviews } from "@/components/shared/CourtReviews";
import { LazyCourtMap as CourtMap } from "@/components/shared/LazyCourtMap";
import { amenityIcon } from "@/lib/amenities";
import { priceLabel, hasNightPricing, nightStartLabel } from "@/lib/pricing";

// ISR: court detail is near-static, so it's cached per slug. Owner writes purge it
// immediately via revalidateCourt(); this is just the backstop for anything that
// changes without a write (e.g. a new review's rating), so keep it short.
export const revalidate = 60;

/**
 * Required for the cache to engage at all: a dynamic segment with no
 * generateStaticParams is rendered on demand on EVERY request, which made each
 * court view run its queries again and ignore `revalidate`. Courts not listed
 * here (added after a deploy) still render on demand — dynamicParams defaults to
 * true — and are cached from then on.
 */
export async function generateStaticParams() {
  try {
    return (await getCourtSlugs()).map((slug) => ({ slug }));
  } catch {
    // Never fail the build on a DB hiccup — fall back to on-demand rendering.
    return [];
  }
}

export default async function CourtDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const court = await getCourtBySlug(slug);
  if (!court) notFound();

  // Both only need court._id, so they go out together rather than back-to-back.
  const [units, reviews] = await Promise.all([
    getCourtUnits(court._id),
    getCourtReviews(court._id),
  ]);

  const FALLBACK_PHOTO = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=1200&q=75";
  // Up to 4 real photos; always show at least one so the gallery is never empty.
  const photos = court.photos.filter(Boolean).slice(0, 4);
  const gallery = photos.length ? photos : [FALLBACK_PHOTO];
  const count = gallery.length;

  // The grid template + cell spans adapt to how many photos exist, so there's
  // no empty space when a court has fewer than 4 images.
  const gridClass =
    count === 1
      ? "md:grid-cols-1"
      : count === 2
      ? "md:grid-cols-2"
      : count === 3
      ? "md:grid-cols-3 md:grid-rows-2"
      : "md:grid-cols-4 md:grid-rows-2";
  const cellClass = (i: number) => {
    if (count <= 2) return "h-64 md:h-auto";
    if (i === 0) return "md:col-span-2 md:row-span-2 h-64 md:h-auto"; // hero
    if (count === 4 && i === 3) return "md:col-span-2 h-44 md:h-auto"; // wide bottom-right
    return "md:col-span-1 h-44 md:h-auto";
  };

  return (
    <main className="max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-8 w-full">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-on-surface-variant font-label-bold text-label-bold uppercase mb-4 flex-wrap">
        <Link className="py-1 hover:text-court-green transition-colors" href="/">Home</Link>
        <Icon name="chevron_right" className="text-[16px]" />
        <Link className="py-1 hover:text-court-green transition-colors" href={`/courts?city=${encodeURIComponent(court.city)}`}>{court.city}</Link>
        <Icon name="chevron_right" className="text-[16px]" />
        <span className="text-deep-ink">{court.name}</span>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
        <div>
          <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-2">{court.name}</h1>
          <div className="flex items-center gap-4 flex-wrap">
            <span className="flex items-center gap-1 text-court-green font-label-bold text-label-bold bg-lime-soft rounded-full px-3 py-1 uppercase">
              <Icon name="star" className="text-[16px]" fill /> {court.rating.toFixed(1)} ({court.reviewCount} reviews)
            </span>
            <span className="flex items-center gap-1 text-on-surface-variant">
              <Icon name="location_on" className="text-[18px]" /> {court.address}
            </span>
            <span className="font-label-bold text-label-bold uppercase rounded-full border border-outline-variant px-3 py-1">
              {court.isIndoor ? "Indoor" : "Outdoor"} · {court.surfaceType}
            </span>
          </div>
        </div>
        <BookmarkButton courtId={court._id} withLabel />
      </div>

      {/* Gallery — layout adapts to the number of photos (1–4). */}
      <div className={`grid grid-cols-1 ${gridClass} gap-4 md:h-[400px] mb-12`}>
        {gallery.map((src, i) => (
          <div key={i} className={`border border-outline-variant rounded-xl relative overflow-hidden group ${cellClass(i)}`}>
            <Image
              src={src}
              alt={i === 0 ? court.name : `${court.name} photo ${i + 1}`}
              fill
              priority={i === 0}
              sizes={i === 0 ? "(max-width: 768px) 100vw, 50vw" : "(max-width: 768px) 100vw, 25vw"}
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
            {i === 0 && (
              <div className="absolute bottom-4 left-4 bg-deep-ink-fixed text-pickle-volt font-label-bold text-label-bold rounded-full px-3 py-1 uppercase">
                Main Court
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Content + booking */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
        <div className="lg:col-span-8 space-y-12">
          <section>
            <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-4">About the Court</h2>
            <p className="font-body-lg text-body-lg text-on-surface-variant mb-4">{court.description}</p>
            <div className="flex flex-wrap gap-2">
              <span className="bg-deep-ink-fixed text-white font-label-bold text-label-bold uppercase rounded-full px-3 py-1">{court.isIndoor ? "Indoor" : "Outdoor"}</span>
              <span className="bg-deep-ink-fixed text-white font-label-bold text-label-bold uppercase rounded-full px-3 py-1">{court.surfaceType} surface</span>
            </div>
          </section>

          {units.length > 0 && (
            <section>
              <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-4">
                Courts at this Venue
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {units.map((u) => (
                  <div key={u._id} className="border border-outline-variant rounded-2xl bg-surface-container-low p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-headline-md text-[18px] uppercase text-deep-ink">{u.label}</span>
                      <span className="font-label-bold text-label-bold uppercase rounded-full border border-outline-variant px-2.5 py-1">
                        {u.isIndoor ? "Indoor" : "Outdoor"}
                      </span>
                    </div>
                    <span className="font-body-md text-body-md text-on-surface-variant capitalize">{u.surfaceType} surface</span>
                    <span className="font-button-text text-button-text text-court-green">{priceLabel(u.pricing)}</span>
                    {hasNightPricing(u.pricing) && (
                      <span className="font-body-md text-xs text-on-surface-variant">
                        Night rate from {nightStartLabel(u.pricing)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-4">Amenities</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {court.amenities.map((a) => (
                <div key={a} className="flex flex-col items-center justify-center p-4 rounded-xl border border-outline-variant bg-surface-container-low hover:bg-surface-container transition-colors">
                  <Icon name={amenityIcon(a)} className="text-[32px] text-court-green mb-2" fill />
                  <span className="font-label-bold text-label-bold uppercase text-center">{a}</span>
                </div>
              ))}
            </div>
          </section>

          <CourtReviews
            courtId={court._id}
            initialReviews={reviews}
            initialRating={court.rating}
            initialCount={court.reviewCount}
            digest={court.reviewDigest}
          />

          <section>
            <h2 className="font-headline-md text-headline-md text-deep-ink uppercase border-b-2 border-court-green pb-2 mb-4">Location</h2>
            <p className="mb-4 flex items-center gap-2">
              <Icon name="location_on" className="text-court-green" /> {court.address}
            </p>
            <div className="w-full h-64 border border-outline-variant rounded-2xl relative overflow-hidden">
              <CourtMap courts={[court]} activeId={court._id} />
            </div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${court.coordinates.lat},${court.coordinates.lng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-4 font-button-text text-button-text uppercase text-court-green underline hover:text-pickle-volt"
            >
              <Icon name="directions" /> Get Directions
            </a>
          </section>
        </div>

        {/* scroll-mt clears the sticky navbar when the mobile bar jumps here. */}
        <div id="book" className="lg:col-span-4 scroll-mt-24">
          <BookingBox court={court} units={units} />
        </div>
      </div>

      {court.isBookable && <MobileBookBar targetId="book" price={court.pricePerHour} />}
    </main>
  );
}
