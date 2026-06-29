"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import axios from "axios";

const COURT_FALLBACK = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&q=70";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { toast } from "sonner";
import { LazyCourtMap as CourtMap } from "@/components/shared/LazyCourtMap";
import { BookmarkButton } from "@/components/shared/BookmarkButton";
import { CompareModal } from "@/components/shared/CompareModal";
import { useCompareStore } from "@/store/bookmarks";

type Court = CourtDTO & { distanceKm?: number };
type CourtType = "all" | "indoor" | "outdoor";
type Sort = "rating" | "price" | "price-desc" | "distance";

const ALL_CITIES = "All Metro Cebu";

function SearchInner() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [city, setCity] = useState(sp.get("city") ?? ALL_CITIES);
  // LGUs that actually have courts — loaded from the DB so the filter tracks data.
  const [cities, setCities] = useState<string[]>([ALL_CITIES]);
  const [date, setDate] = useState(sp.get("date") ?? "");
  const [type, setType] = useState<CourtType>("all");
  const [maxPrice, setMaxPrice] = useState(500);
  const [sort, setSort] = useState<Sort>("rating");
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string>();

  // Compare selection (pin/card → popup). Cap at 3.
  const compared = useCompareStore((s) => s.compared);
  const toggleCompare = useCompareStore((s) => s.toggle);
  const [showCompare, setShowCompare] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const onCompareToggle = useCallback(
    (id: string) => {
      if (!compared.includes(id) && compared.length >= 3) {
        toast.error("You can compare up to 3 courts.");
        return;
      }
      toggleCompare(id);
    },
    [compared, toggleCompare]
  );

  const fetchCourts = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (city && city !== "All Metro Cebu") params.set("city", city);
    if (type === "indoor") params.set("isIndoor", "true");
    if (type === "outdoor") params.set("isIndoor", "false");
    if (maxPrice < 500) params.set("maxPrice", String(maxPrice));
    params.set("sort", sort);
    const { data } = await axios.get(`/api/courts?${params.toString()}`);
    setCourts(data.courts);
    setLoading(false);
  }, [q, city, type, maxPrice, sort]);

  // Debounce so typing/sliding fires one request, not one per keystroke.
  useEffect(() => {
    const t = setTimeout(fetchCourts, 300);
    return () => clearTimeout(t);
  }, [fetchCourts]);

  useEffect(() => {
    axios
      .get("/api/cities")
      .then(({ data }) => setCities([ALL_CITIES, ...data.cities]))
      .catch(() => {});
  }, []);

  return (
    <main className="flex-grow flex flex-col md:flex-row w-full max-w-container-max mx-auto md:h-[calc(100vh-69px)]">
      {/* Filters */}
      <aside className="w-full md:w-80 border-b-2 md:border-b-0 md:border-r-2 border-deep-ink bg-surface-container-low flex-none flex flex-col md:overflow-y-auto p-6">
        <h2 className="font-headline-md text-headline-md uppercase mb-6 flex items-center gap-2 text-deep-ink">
          <Icon name="tune" className="text-court-green" /> Filters
        </h2>
        <div className="space-y-8">
          {/* Group: Location */}
          <fieldset className="space-y-3">
            <legend className="font-label-bold text-label-bold uppercase text-deep-ink border-b-2 border-deep-ink w-full pb-1 mb-1 flex items-center gap-1">
              <Icon name="location_on" className="text-court-green text-base" /> Location
            </legend>
            <div>
              <label htmlFor="f-city" className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">City or Area</label>
              <select
                id="f-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-surface border-2 border-deep-ink px-4 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none"
              >
                {cities.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-search" className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">Search</label>
              <div className="relative">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <input
                  id="f-search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Court name or area…"
                  className="w-full bg-surface border-2 border-deep-ink pl-10 pr-4 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none"
                />
              </div>
              <p className="font-body-md text-xs text-on-surface-variant mt-1">Matches name, city or address as you type.</p>
            </div>
          </fieldset>

          {/* Group: Court details */}
          <fieldset className="space-y-3">
            <legend className="font-label-bold text-label-bold uppercase text-deep-ink border-b-2 border-deep-ink w-full pb-1 mb-1 flex items-center gap-1">
              <Icon name="sports_tennis" className="text-court-green text-base" /> Court Details
            </legend>
            <div>
              <label className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">Court Type</label>
              <div className="flex flex-wrap gap-2">
                {(["all", "indoor", "outdoor"] as CourtType[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`px-4 py-2 font-label-bold text-label-bold uppercase border-2 border-deep-ink transition-colors ${
                      type === t ? "bg-deep-ink text-white" : "bg-surface text-deep-ink hover:bg-surface-variant"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="f-price" className="font-label-bold text-label-bold uppercase text-deep-ink mb-2 flex justify-between">
                <span>Max Price / hr</span>
                <span className="text-court-green">{maxPrice >= 500 ? "₱500+" : peso(maxPrice)}</span>
              </label>
              <input
                id="f-price"
                type="range"
                min={100}
                max={500}
                step={50}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-court-green h-2"
              />
            </div>
            <div>
              <label htmlFor="f-sort" className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">Sort By</label>
              <select
                id="f-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="w-full bg-surface border-2 border-deep-ink px-4 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none"
              >
                <option value="rating">Top Rated</option>
                <option value="price">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </fieldset>

          {/* Group: When */}
          <fieldset className="space-y-3">
            <legend className="font-label-bold text-label-bold uppercase text-deep-ink border-b-2 border-deep-ink w-full pb-1 mb-1 flex items-center gap-1">
              <Icon name="calendar_today" className="text-court-green text-base" /> When
            </legend>
            <div>
              <label htmlFor="f-date" className="block font-label-bold text-label-bold uppercase text-deep-ink mb-2">Check availability on</label>
              <input
                id="f-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-surface border-2 border-deep-ink px-4 py-2 font-body-md text-body-md text-deep-ink focus:border-pickle-volt focus:ring-0 rounded-none"
              />
              <p className="font-body-md text-xs text-on-surface-variant mt-1">Carried into the court&apos;s booking page.</p>
            </div>
          </fieldset>
        </div>
      </aside>

      {/* Map */}
      <section className="flex-grow relative h-72 md:h-full hidden md:block border-b-2 md:border-b-0 md:border-r-2 border-deep-ink">
        <CourtMap
          courts={courts}
          activeId={activeId}
          onSelect={setActiveId}
          comparedIds={compared}
          onCompareToggle={onCompareToggle}
        />
      </section>

      {/* Results */}
      <aside className="w-full md:w-[400px] flex-none bg-surface-bright flex flex-col md:h-full md:overflow-hidden">
        <div className="p-4 border-b-2 border-deep-ink bg-surface flex items-center justify-between sticky top-0 z-10">
          <h3 className="font-headline-md text-[20px] uppercase text-deep-ink">
            {loading ? "Searching…" : `${courts.length} Courts Found`}
          </h3>
          <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">
            {city !== ALL_CITIES ? city : "All Metro Cebu"}
          </span>
        </div>
        {/* min-h on mobile keeps the footer off-screen so it doesn't jump as results load (CLS). */}
        <div className="flex-grow md:overflow-y-auto p-4 space-y-4 min-h-[80vh] md:min-h-0">
          {/* Reserve height on first load so the footer doesn't jump (CLS). */}
          {loading &&
            courts.length === 0 &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={`sk-${i}`} className="border-2 border-deep-ink bg-white animate-pulse">
                <div className="h-40 bg-surface-variant border-b-2 border-deep-ink" />
                <div className="p-4 space-y-3">
                  <div className="h-5 bg-surface-variant w-2/3" />
                  <div className="h-4 bg-surface-variant w-1/2" />
                  <div className="h-9 bg-surface-variant" />
                </div>
              </div>
            ))}
          {!loading && courts.length === 0 && (
            <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
              No courts match your filters. Try widening your search.
            </p>
          )}
          {courts.map((c, i) => {
            // Carry the chosen date through to the court detail / booking flow.
            const courtHref = `/courts/${c.slug}${date ? `?date=${date}` : ""}`;
            return (
            <article
              key={c._id}
              onMouseEnter={() => setActiveId(c._id)}
              className={`border-2 bg-white flex flex-col group relative transition-all hover:-translate-y-1 hover:shadow-hard ${
                activeId === c._id ? "border-court-green shadow-hard" : "border-deep-ink"
              }`}
            >
              <div className="absolute top-2 left-2 z-10 bg-deep-ink text-white font-label-bold text-[10px] px-2 py-1 uppercase border border-deep-ink">
                {c.isIndoor ? "Indoor" : "Outdoor"}
              </div>
              <div className="absolute top-2 right-2 z-10">
                <BookmarkButton courtId={c._id} />
              </div>
              <Link href={courtHref} className="h-40 border-b-2 border-deep-ink w-full relative overflow-hidden block">
                <Image
                  src={c.photos[0] ?? COURT_FALLBACK}
                  alt={c.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  priority={i === 0}
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </Link>
              <div className="p-4 flex flex-col gap-2">
                <div className="flex justify-between items-start gap-2">
                  <Link href={courtHref}>
                    <h4 className="font-headline-md text-[22px] uppercase leading-tight">{c.name}</h4>
                  </Link>
                  <div className="bg-pickle-volt text-deep-ink px-2 py-1 border border-deep-ink font-button-text text-[12px] shrink-0">
                    {peso(c.pricePerHour)}/hr
                  </div>
                </div>
                <div className="flex items-center gap-1 text-court-green">
                  <Icon name="star" className="text-[16px]" fill />
                  <span className="font-label-bold text-label-bold">
                    {c.rating.toFixed(1)} ({c.reviewCount} reviews)
                  </span>
                </div>
                <div className="flex items-center gap-1 text-on-surface-variant font-body-md text-[14px]">
                  <Icon name="location_on" className="text-[16px]" />
                  <span>
                    {c.city}
                    {c.distanceKm != null && ` • ${c.distanceKm}km`}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <button
                    onClick={() => onCompareToggle(c._id)}
                    className={`inline-flex items-center gap-1.5 font-label-bold text-label-bold uppercase px-2 py-1 border-2 border-deep-ink transition-colors ${
                      mounted && compared.includes(c._id)
                        ? "bg-pickle-volt text-deep-ink"
                        : "bg-white text-deep-ink hover:bg-surface-container"
                    }`}
                  >
                    <Icon name="compare_arrows" className="text-base" />
                    {mounted && compared.includes(c._id) ? "Comparing" : "Compare"}
                  </button>
                  {!c.isBookable && (
                    <span className="font-label-bold text-[10px] uppercase bg-clay-orange text-white px-2 py-0.5 border border-deep-ink">
                      Discovery only
                    </span>
                  )}
                </div>
                <Link
                  href={courtHref}
                  className={`mt-1 w-full text-center font-button-text text-button-text uppercase py-2 border-2 border-deep-ink transition-colors ${
                    c.isBookable ? "bg-pickle-volt text-deep-ink hover:bg-surface-container" : "bg-white text-deep-ink hover:bg-surface"
                  }`}
                >
                  {c.isBookable ? "Book Now" : "View Details"}
                </Link>
              </div>
            </article>
            );
          })}
        </div>
      </aside>
      {/* Compare tray — opens the on-page popup. */}
      {mounted && compared.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-court-green text-white border-2 border-deep-ink shadow-hard flex items-center">
          <span className="px-4 py-3 font-button-text text-button-text uppercase">{compared.length}/3 selected</span>
          <button
            onClick={() => setShowCompare(true)}
            className="px-5 py-3 border-l-2 border-white/40 font-button-text text-button-text uppercase hover:bg-pickle-volt hover:text-deep-ink transition-colors flex items-center gap-2"
          >
            Compare <Icon name="arrow_forward" />
          </button>
          <button
            onClick={() => useCompareStore.getState().clear()}
            className="px-4 py-3 border-l-2 border-white/40 font-label-bold text-label-bold uppercase hover:bg-error transition-colors"
          >
            Clear
          </button>
        </div>
      )}
      {showCompare && <CompareModal onClose={() => setShowCompare(false)} />}
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="flex-grow min-h-[80vh]" />}>
      <SearchInner />
    </Suspense>
  );
}
