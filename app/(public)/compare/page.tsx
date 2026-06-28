"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { useCompareStore } from "@/store/bookmarks";

const COMPARE_FALLBACK = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=400&q=70";

export default function ComparePage() {
  const { compared, remove } = useCompareStore();
  const [courts, setCourts] = useState<CourtDTO[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    Promise.all(
      compared.map((id) => axios.get(`/api/courts/${id}`).then((r) => r.data.court).catch(() => null))
    ).then((list) => {
      setCourts(list.filter(Boolean));
      // Self-heal: drop selected ids that no longer resolve (court removed, or the
      // database was reseeded with new ids) so the compare count stays accurate.
      compared.forEach((id, i) => {
        if (!list[i]) remove(id);
      });
    });
  }, [compared, mounted, remove]);

  // Reserve height so the footer doesn't jump once the client mounts (CLS).
  if (!mounted)
    return (
      <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12 min-h-[70vh]" />
    );

  const rows: { label: string; render: (c: CourtDTO) => React.ReactNode }[] = [
    { label: "Photo", render: (c) => (
      <div className="relative w-full h-20 border border-deep-ink overflow-hidden">
        <Image src={c.photos[0] ?? COMPARE_FALLBACK} alt={c.name} fill sizes="200px" className="object-cover" />
      </div>
    ) },
    { label: "Price / hour", render: (c) => <b className="text-court-green">{peso(c.pricePerHour)}</b> },
    { label: "Location", render: (c) => c.city },
    { label: "Type", render: (c) => `${c.isIndoor ? "Indoor" : "Outdoor"} · ${c.surfaceType}` },
    { label: "Amenities", render: (c) => c.amenities.slice(0, 4).join(", ") },
    { label: "Rating", render: (c) => `★ ${c.rating.toFixed(1)} (${c.reviewCount})` },
    { label: "No. of Courts", render: (c) => `${c.numberOfCourts} court${c.numberOfCourts === 1 ? "" : "s"}` },
    {
      label: "",
      render: (c) =>
        c.isBookable ? (
          <Link href={`/courts/${c.slug}`} className="block text-center bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-2 hover:bg-court-green hover:text-white transition-colors">
            Book
          </Link>
        ) : (
          <Link href={`/courts/${c.slug}`} className="block text-center border-2 border-deep-ink font-button-text text-button-text uppercase py-2 hover:bg-surface-container transition-colors">
            View
          </Link>
        ),
    },
  ];

  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
      <h1 className="font-headline-lg text-headline-lg text-deep-ink uppercase mb-2">Compare Courts</h1>
      <p className="font-body-md text-body-md text-on-surface-variant mb-8">
        Select up to 3 courts to view side by side.
      </p>

      {courts.length === 0 ? (
        <div className="border-2 border-dashed border-outline p-12 text-center">
          <Icon name="compare_arrows" className="text-5xl text-outline mb-2" />
          <p className="font-body-md text-body-md text-on-surface-variant mb-4">
            No courts selected yet. Add courts from the search page.
          </p>
          <Link href="/courts" className="inline-block bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase px-6 py-3 shadow-hard hover:bg-court-green hover:text-white transition-colors">
            Find Courts
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto border-2 border-deep-ink">
          <table className="w-full border-collapse min-w-[600px]">
            <thead>
              <tr>
                <th className="bg-surface-container border-2 border-deep-ink p-3 w-32"></th>
                {courts.map((c) => (
                  <th key={c._id} className="border-2 border-deep-ink p-3 text-left bg-surface">
                    <div className="flex justify-between items-center gap-2">
                      <span className="font-headline-md text-[18px] uppercase">{c.name}</span>
                      <button onClick={() => remove(c._id)} aria-label="Remove" className="text-outline hover:text-error">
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
                  <td className="bg-surface-container border-2 border-deep-ink p-3 font-label-bold text-label-bold uppercase text-on-surface-variant align-middle">
                    {row.label}
                  </td>
                  {courts.map((c) => (
                    <td key={c._id} className="border-2 border-deep-ink p-3 font-body-md text-body-md align-middle">
                      {row.render(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
