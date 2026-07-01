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
import { Chip } from "@/components/shared/ui/Chip";
import { useCompareStore } from "@/store/bookmarks";

type Court = CourtDTO & { distanceKm?: number };
type CourtType = "all" | "indoor" | "outdoor";
type Sort = "rating" | "price" | "price-desc" | "distance";

const ALL_CITIES = "All Metro Cebu";

function SearchInner() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [city, setCity] = useState(sp.get("city") ?? ALL_CITIES);
  const [cities, setCities] = useState<string[]>([ALL_CITIES]);
  const [date, setDate] = useState(sp.get("date") ?? "");
  const [type, setType] = useState<CourtType>("all");
  const [maxPrice, setMaxPrice] = useState(500);
  const [sort, setSort] = useState<Sort>("rating");
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string>();
  const [focusId, setFocusId] = useState<string>();
  const [priceOpen, setPriceOpen] = useState(false);
  // Mobile only: toggle between the results list and the full map.
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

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
    if (city && city !== ALL_CITIES) params.set("city", city);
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

  function focusCourt(id: string) {
    setActiveId(id);
    setFocusId(id);
  }

  return (
    <main className="w-full max-w-container-max mx-auto flex flex-col h-[calc(100dvh-65px)]">
      {/* Filter bar — Google-Maps style: search pill + chips */}
      <div className="shrink-0 border-b border-outline-variant bg-surface px-margin-mobile md:px-margin-desktop py-3">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-2.5 flex-1 min-w-[160px] md:max-w-sm">
            <Icon name="search" className="text-court-green" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search courts or areas…"
              aria-label="Search courts or areas"
              className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant"
            />
          </div>

          <ChipSelect value={city} onChange={(e) => setCity(e.target.value)} active={city !== ALL_CITIES}>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </ChipSelect>

          <ChipSelect value={type} onChange={(e) => setType(e.target.value as CourtType)} active={type !== "all"}>
            <option value="all">Any type</option>
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
          </ChipSelect>

          <ChipSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} active={sort !== "rating"}>
            <option value="rating">Top rated</option>
            <option value="price">Price ↑</option>
            <option value="price-desc">Price ↓</option>
          </ChipSelect>

          {/* Price popover */}
          <div className="relative">
            <Chip dropdown active={maxPrice < 500} onClick={() => setPriceOpen((o) => !o)}>
              {maxPrice >= 500 ? "Price" : `≤ ${peso(maxPrice)}`}
            </Chip>
            {priceOpen && (
              <>
                <button className="fixed inset-0 z-10 cursor-default" aria-hidden onClick={() => setPriceOpen(false)} />
                <div className="absolute z-20 mt-2 right-0 w-64 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-hard-lg p-4">
                  <div className="flex justify-between font-label-bold text-label-bold uppercase text-deep-ink mb-2">
                    <span>Max / hr</span>
                    <span className="text-court-green">{maxPrice >= 500 ? "₱500+" : peso(maxPrice)}</span>
                  </div>
                  <input
                    type="range"
                    min={100}
                    max={500}
                    step={50}
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full accent-court-green h-2"
                  />
                </div>
              </>
            )}
          </div>

          {/* Date chip */}
          <div className="relative shrink-0">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Check availability on"
              className={`rounded-full border bg-white px-4 py-2 font-label-bold text-label-bold uppercase cursor-pointer outline-none ${
                date ? "border-court-green text-court-green bg-lime-soft" : "border-outline-variant text-on-surface-variant"
              }`}
            />
          </div>

          {/* Mobile list/map toggle */}
          <Chip
            className="md:hidden ml-auto shrink-0"
            icon={mobileView === "list" ? "map" : "list"}
            onClick={() => setMobileView((v) => (v === "list" ? "map" : "list"))}
          >
            {mobileView === "list" ? "Map" : "List"}
          </Chip>
        </div>
      </div>

      {/* Body: full-bleed map with a floating results panel */}
      <div className="relative flex-grow overflow-hidden">
        <div className={`absolute inset-0 ${mobileView === "map" ? "block" : "hidden"} md:block`}>
          <CourtMap
            courts={courts}
            activeId={activeId}
            focusId={focusId}
            onSelect={setActiveId}
            comparedIds={compared}
            onCompareToggle={onCompareToggle}
          />
        </div>

        <aside
          className={`absolute inset-y-0 left-0 z-10 w-full md:w-[400px] bg-surface md:bg-surface/95 md:backdrop-blur md:shadow-hard-lg overflow-y-auto ${
            mobileView === "list" ? "block" : "hidden"
          } md:block`}
        >
          <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur border-b border-outline-variant px-4 py-3 flex items-center justify-between">
            <h1 className="font-headline-md text-[18px] uppercase text-deep-ink">
              {loading ? "Searching…" : `${courts.length} Courts`}
            </h1>
            <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">
              {city !== ALL_CITIES ? city : "Metro Cebu"}
            </span>
          </div>

          <div className="p-4 space-y-4 min-h-[60vh]">
            {loading && courts.length === 0 &&
              Array.from({ length: 5 }).map((_, i) => (
                <div key={`sk-${i}`} className="rounded-2xl border border-outline-variant bg-white animate-pulse">
                  <div className="h-36 bg-surface-variant rounded-t-2xl" />
                  <div className="p-4 space-y-3">
                    <div className="h-5 bg-surface-variant w-2/3 rounded" />
                    <div className="h-4 bg-surface-variant w-1/2 rounded" />
                    <div className="h-9 bg-surface-variant rounded-full" />
                  </div>
                </div>
              ))}

            {!loading && courts.length === 0 && (
              <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
                No courts match your filters. Try widening your search.
              </p>
            )}

            {courts.map((c, i) => {
              const courtHref = `/courts/${c.slug}${date ? `?date=${date}` : ""}`;
              const active = activeId === c._id;
              return (
                <article
                  key={c._id}
                  onMouseEnter={() => setActiveId(c._id)}
                  onClick={() => focusCourt(c._id)}
                  className={`rounded-2xl border bg-white overflow-hidden group cursor-pointer transition-all hover:shadow-hard ${
                    active ? "border-court-green shadow-hard" : "border-outline-variant"
                  }`}
                >
                  <Link href={courtHref} className="block h-36 relative overflow-hidden" onClick={(e) => e.stopPropagation()}>
                    <div className="absolute top-2 left-2 z-10 bg-deep-ink text-white font-label-bold text-[10px] px-2.5 py-1 uppercase rounded-full">
                      {c.isIndoor ? "Indoor" : "Outdoor"}
                    </div>
                    <div className="absolute top-2 right-2 z-10" onClick={(e) => e.stopPropagation()}>
                      <BookmarkButton courtId={c._id} />
                    </div>
                    <Image
                      src={c.photos[0] ?? COURT_FALLBACK}
                      alt={c.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 400px"
                      priority={i === 0}
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </Link>
                  <div className="p-4 flex flex-col gap-2">
                    <div className="flex justify-between items-start gap-2">
                      <Link href={courtHref} onClick={(e) => e.stopPropagation()}>
                        <h2 className="font-headline-md text-[20px] uppercase leading-tight text-deep-ink">{c.name}</h2>
                      </Link>
                      <div className="bg-lime-soft text-court-green px-3 py-1 rounded-full font-label-bold text-label-bold shrink-0">
                        {peso(c.pricePerHour)}/hr
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-court-green">
                      <Icon name="star" className="text-[16px]" fill />
                      <span className="font-label-bold text-label-bold">
                        {c.rating.toFixed(1)} ({c.reviewCount})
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
                        onClick={(e) => {
                          e.stopPropagation();
                          onCompareToggle(c._id);
                        }}
                        className={`inline-flex items-center gap-1.5 font-label-bold text-label-bold uppercase px-3 py-1.5 rounded-full border transition-colors ${
                          mounted && compared.includes(c._id)
                            ? "bg-lime-soft text-court-green border-court-green"
                            : "bg-white text-on-surface-variant border-outline-variant hover:border-deep-ink"
                        }`}
                      >
                        <Icon name="compare_arrows" className="text-base" />
                        {mounted && compared.includes(c._id) ? "Comparing" : "Compare"}
                      </button>
                      {!c.isBookable && (
                        <span className="font-label-bold text-[10px] uppercase bg-clay-orange text-white px-2.5 py-1 rounded-full">
                          Discovery only
                        </span>
                      )}
                    </div>
                    <Link
                      href={courtHref}
                      onClick={(e) => e.stopPropagation()}
                      className={`mt-1 w-full text-center font-button-text text-button-text uppercase py-2.5 rounded-full transition-colors ${
                        c.isBookable
                          ? "bg-pickle-volt text-deep-ink hover:bg-court-green hover:text-white"
                          : "border border-deep-ink text-deep-ink hover:bg-surface-container"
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
      </div>

      {/* Compare tray */}
      {mounted && compared.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-court-green text-white rounded-full shadow-hard-lg flex items-center overflow-hidden">
          <span className="px-5 py-3 font-button-text text-button-text uppercase">{compared.length}/3 selected</span>
          <button
            onClick={() => setShowCompare(true)}
            className="px-5 py-3 border-l border-white/30 font-button-text text-button-text uppercase hover:bg-pickle-volt hover:text-deep-ink transition-colors flex items-center gap-2"
          >
            Compare <Icon name="arrow_forward" />
          </button>
          <button
            onClick={() => useCompareStore.getState().clear()}
            className="px-4 py-3 border-l border-white/30 font-label-bold text-label-bold uppercase hover:bg-error transition-colors"
          >
            Clear
          </button>
        </div>
      )}
      {showCompare && <CompareModal onClose={() => setShowCompare(false)} />}
    </main>
  );
}

function ChipSelect({
  value,
  onChange,
  active,
  children,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="relative shrink-0">
      <select
        value={value}
        onChange={onChange}
        className={`appearance-none rounded-full border bg-white pl-4 pr-9 py-2 font-label-bold text-label-bold uppercase cursor-pointer outline-none ${
          active ? "border-court-green text-court-green bg-lime-soft" : "border-outline-variant text-on-surface-variant"
        }`}
      >
        {children}
      </select>
      <Icon
        name="expand_more"
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-base text-on-surface-variant"
      />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="flex-grow min-h-[80vh]" />}>
      <SearchInner />
    </Suspense>
  );
}
