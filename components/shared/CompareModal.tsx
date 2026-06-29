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

const rows: { label: string; render: (c: CourtDTO) => React.ReactNode }[] = [
  {
    label: "Photo",
    render: (c) => (
      <div className="relative w-full h-20 border border-deep-ink overflow-hidden">
        <Image src={c.photos[0] ?? FALLBACK} alt={c.name} fill sizes="200px" className="object-cover" />
      </div>
    ),
  },
  { label: "Price / hour", render: (c) => <b className="text-court-green">{peso(c.pricePerHour)}</b> },
  { label: "Location", render: (c) => <span className="text-on-surface-variant">{c.city}</span> },
  { label: "Type", render: (c) => <span className="text-on-surface-variant">{`${c.isIndoor ? "Indoor" : "Outdoor"} · ${c.surfaceType}`}</span> },
  { label: "Courts", render: (c) => <span className="text-on-surface-variant">{c.numberOfCourts} court{c.numberOfCourts === 1 ? "" : "s"}</span> },
  { label: "Amenities", render: (c) => <span className="text-on-surface-variant">{c.amenities.slice(0, 4).join(", ") || "—"}</span> },
  { label: "Rating", render: (c) => <span className="text-deep-ink">★ {c.rating.toFixed(1)} ({c.reviewCount})</span> },
  {
    label: "",
    render: (c) => (
      <Link
        href={`/courts/${c.slug}`}
        className={`block text-center border-2 border-deep-ink font-button-text text-button-text uppercase py-2 transition-colors ${
          c.isBookable ? "bg-pickle-volt text-deep-ink hover:bg-court-green hover:text-white" : "text-deep-ink hover:bg-surface-container"
        }`}
      >
        {c.isBookable ? "Book" : "View"}
      </Link>
    ),
  },
];

/** On-page popup comparing the selected courts (replaces the /compare route). */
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

  return (
    <div
      className="fixed inset-0 z-[60] bg-deep-ink/60 flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface border-2 border-deep-ink shadow-hard-lg w-full max-w-3xl max-h-[88vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-deep-ink p-4 sticky top-0 bg-surface z-10">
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
          <div className="overflow-x-auto p-4">
            <table className="w-full border-collapse min-w-[480px]">
              <thead>
                <tr>
                  <th className="bg-surface-container border-2 border-deep-ink p-2 w-28"></th>
                  {courts.map((c) => (
                    <th key={c._id} className="border-2 border-deep-ink p-2 text-left bg-surface">
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-headline-md text-[15px] uppercase text-deep-ink">{c.name}</span>
                        <button onClick={() => remove(c._id)} aria-label="Remove" className="text-on-surface-variant hover:text-error">
                          <Icon name="close" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <td className="bg-surface-container border-2 border-deep-ink p-2 font-label-bold text-label-bold uppercase text-on-surface-variant align-middle">
                      {row.label}
                    </td>
                    {courts.map((c) => (
                      <td key={c._id} className="border-2 border-deep-ink p-2 font-body-md text-body-md align-middle">
                        {row.render(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
