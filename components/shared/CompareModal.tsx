"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { Icon } from "./Icon";
import { useCompareStore } from "@/store/bookmarks";

const FALLBACK = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=400&q=70";

/** Spec rows shown inside each court's compare card. */
/** Show the venue's price RANGE (min–max across its units) so players don't
 *  mistake the "from" price for a flat rate; collapse to one figure if equal. */
function priceRange(c: CourtDTO): string {
  const min = c.priceMin ?? c.pricePerHour;
  const max = c.priceMax ?? c.pricePerHour;
  return min === max ? peso(min) : `${peso(min)}–${peso(max)}`;
}

const specs: { label: string; render: (c: CourtDTO) => React.ReactNode }[] = [
  { label: "Price / hour", render: (c) => <b className="text-court-green">{priceRange(c)}</b> },
  { label: "Location", render: (c) => c.city },
  { label: "Type", render: (c) => `${c.isIndoor ? "Indoor" : "Outdoor"} · ${c.surfaceType}` },
  { label: "Courts", render: (c) => `${c.numberOfCourts} court${c.numberOfCourts === 1 ? "" : "s"}` },
  { label: "Amenities", render: (c) => c.amenities.slice(0, 4).join(", ") || "—" },
  { label: "Rating", render: (c) => `★ ${c.rating.toFixed(1)} (${c.reviewCount})` },
];

/** On-page popup comparing the selected courts — one spaced card per court. */
export function CompareModal({ onClose }: { onClose: () => void }) {
  const { compared, remove, clear } = useCompareStore();
  const [courts, setCourts] = useState<CourtDTO[]>([]);

  useEffect(() => {
    Promise.all(
      compared.map((id) => axios.get(`/api/courts/${id}`).then((r) => r.data.court).catch(() => null))
    ).then((list) => {
      setCourts(list.filter(Boolean));
      compared.forEach((id, i) => {
        if (!list[i]) remove(id);
      });
    });
  }, [compared, remove]);

  const cols = courts.length >= 3 ? "sm:grid-cols-3" : courts.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-1";

  return (
    <div
      className="fixed inset-0 z-[60] bg-deep-ink-fixed/50 flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-t-2xl md:rounded-2xl shadow-hard-lg w-full max-w-4xl max-h-[88vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-outline-variant p-5 sticky top-0 bg-surface z-10">
          <h2 className="font-headline-md text-headline-md uppercase text-deep-ink">Compare Courts</h2>
          <div className="flex items-center gap-3">
            {courts.length > 0 && (
              <button onClick={clear} className="font-label-bold text-label-bold uppercase text-on-surface-variant hover:text-error">
                Clear
              </button>
            )}
            <button onClick={onClose} aria-label="Close" className="text-deep-ink hover:text-error">
              <Icon name="close" className="text-2xl" />
            </button>
          </div>
        </div>

        {courts.length === 0 ? (
          <div className="p-12 text-center">
            <Icon name="compare_arrows" className="text-5xl text-on-surface-variant mb-2" />
            <p className="font-body-md text-body-md text-on-surface-variant">
              Select courts (tap a map pin or a card&apos;s Compare button) to compare them here.
            </p>
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${cols} gap-4 sm:gap-6 p-5 sm:p-6`}>
            {courts.map((c) => (
              <div key={c._id} className="border border-outline-variant rounded-2xl overflow-hidden bg-surface-container-lowest flex flex-col">
                <div className="relative w-full h-28">
                  <Image src={c.photos[0] ?? FALLBACK} alt={c.name} fill sizes="280px" className="object-cover" />
                  <button
                    onClick={() => remove(c._id)}
                    aria-label="Remove"
                    className="absolute top-2 right-2 bg-surface/90 rounded-full p-1 text-deep-ink hover:text-error"
                  >
                    <Icon name="close" className="text-lg" />
                  </button>
                </div>
                <div className="p-4 flex flex-col gap-3 flex-grow">
                  <h3 className="font-headline-md text-[16px] uppercase text-deep-ink leading-tight">{c.name}</h3>
                  <dl className="flex flex-col gap-2">
                    {specs.map((s) => (
                      <div key={s.label} className="flex justify-between items-baseline gap-3 border-b border-outline-variant/60 pb-1.5 last:border-0">
                        <dt className="font-label-bold text-label-bold uppercase text-on-surface-variant shrink-0">{s.label}</dt>
                        <dd className="font-body-md text-sm text-deep-ink text-right">{s.render(c)}</dd>
                      </div>
                    ))}
                  </dl>
                  <Link
                    href={`/courts/${c.slug}`}
                    className={`mt-auto block text-center rounded-full font-button-text text-button-text uppercase py-2.5 transition-colors ${
                      c.isBookable ? "bg-pickle-volt text-deep-ink-fixed hover:bg-court-green-fixed hover:text-white" : "border border-deep-ink text-deep-ink hover:bg-surface-container"
                    }`}
                  >
                    {c.isBookable ? "Book" : "View"}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
