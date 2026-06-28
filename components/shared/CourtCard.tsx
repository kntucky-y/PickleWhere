import Link from "next/link";
import Image from "next/image";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { Icon } from "./Icon";
import { BookmarkButton } from "./BookmarkButton";
import { CompareToggle } from "./CompareToggle";

const FALLBACK_PHOTO = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&q=70";

type Court = CourtDTO & { distanceKm?: number };

function typeBadge(court: Court) {
  if (!court.isIndoor) return { label: "Outdoor", className: "bg-court-green text-white" };
  return { label: "Indoor", className: "bg-deep-ink text-white" };
}

/** Vertical court card used on the home page and search grid. */
export function CourtCard({ court, showActions = false }: { court: Court; showActions?: boolean }) {
  const badge = typeBadge(court);
  return (
    <div className="border-2 border-deep-ink bg-white flex flex-col shadow-hard group">
      <Link href={`/courts/${court.slug}`} className="block h-48 border-b-2 border-deep-ink overflow-hidden relative">
        <Image
          src={court.photos[0] ?? FALLBACK_PHOTO}
          alt={court.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className={`absolute top-2 right-2 ${badge.className} font-label-bold text-label-bold px-3 py-1 uppercase border border-deep-ink`}>
          {badge.label}
        </div>
        {showActions && (
          <div className="absolute top-2 left-2">
            <BookmarkButton courtId={court._id} />
          </div>
        )}
      </Link>

      <div className="p-6 flex-grow">
        <div className="flex justify-between items-start mb-2 gap-2">
          <Link href={`/courts/${court.slug}`}>
            <h3 className="font-headline-md text-headline-md text-deep-ink uppercase">{court.name}</h3>
          </Link>
          <div className="bg-pickle-volt px-2 py-1 border border-deep-ink flex items-center font-label-bold text-label-bold shrink-0">
            <Icon name="star" className="text-sm mr-1" fill /> {court.rating.toFixed(1)}
          </div>
        </div>
        <p className="font-body-md text-body-md text-outline mb-4 flex items-center">
          <Icon name="location_on" className="text-sm mr-2" />
          {court.city}
          {court.distanceKm != null && ` · ${court.distanceKm} km`}
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {court.amenities.slice(0, 3).map((a) => (
            <span
              key={a}
              className="bg-surface-container text-deep-ink px-2 py-1 font-label-bold text-[10px] uppercase border border-deep-ink"
            >
              {a}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="font-headline-md text-headline-md text-court-green">{peso(court.pricePerHour)}<span className="font-body-md text-body-md text-outline">/hr</span></span>
          {showActions && <CompareToggle courtId={court._id} />}
        </div>
      </div>

      <div className="border-t-2 border-deep-ink">
        {court.isBookable ? (
          <Link
            href={`/courts/${court.slug}`}
            className="w-full bg-pickle-volt hover:bg-secondary-fixed text-deep-ink font-button-text text-button-text uppercase py-4 transition-colors flex items-center justify-center gap-2"
          >
            Book Now <Icon name="arrow_forward" />
          </Link>
        ) : (
          <Link
            href={`/courts/${court.slug}`}
            className="w-full bg-surface-container text-on-surface-variant font-button-text text-button-text uppercase py-4 flex items-center justify-center gap-2 hover:bg-surface-container-high transition-colors"
          >
            View Details · Discovery Only
          </Link>
        )}
      </div>
    </div>
  );
}
