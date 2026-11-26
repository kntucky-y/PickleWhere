"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [cities, setCities] = useState<string[]>([ALL_CITIES]);
  const [date, setDate] = useState(sp.get("date") ?? "");
  const [type, setType] = useState<CourtType>("all");
  const [sort, setSort] = useState<Sort>("rating");
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string>();
  const [focusId, setFocusId] = useState<string>();
  // Google-Maps-style typeahead: show the matching-courts dropdown while typing.
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // Whether the floating results panel is open. Clicking empty map toggles it;
  // clicking a pin re-opens it. On mobile this doubles as the list/map switch.
  const [showPanel, setShowPanel] = useState(true);
  // Court lifted to the top of the list (set when a pin/suggestion is picked).
  const [topId, setTopId] = useState<string>();
  // Mobile only: results live in a draggable bottom sheet (px height). Desktop
  // keeps the left floating panel driven by showPanel instead.
  const [isMobile, setIsMobile] = useState(false);
  const [sheetH, setSheetH] = useState(360);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ y: number; h: number; moved: boolean } | null>(null);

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

  // The map + list stay driven by the venue filters; the search box narrows the
  // loaded set on the client so typing feels instant and the map doesn't jump.
  const fetchCourts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (city && city !== ALL_CITIES) params.set("city", city);
      if (type === "indoor") params.set("isIndoor", "true");
      if (type === "outdoor") params.set("isIndoor", "false");
      params.set("sort", sort);
      const { data } = await axios.get(`/api/courts?${params.toString()}`);
      setCourts(data.courts);
    } catch {
      // Don't get stuck on the loader if a request fails (e.g. transient API/DB
      // hiccup) — surface the empty state, tell the user, and let the next
      // change retry.
      setCourts([]);
      toast.error("Couldn't load courts. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [city, type, sort]);

  // Debounce so switching filters fires one request, not one per change.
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

  // Track the mobile breakpoint so the results render in the bottom sheet
  // (mobile) or the left floating panel (desktop) — never both at once.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Open the sheet to a comfortable half-height once we know we're on mobile.
  useEffect(() => {
    if (isMobile) setSheetH(snapTargets().half);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  // Client-side text match so the list + typeahead react instantly.
  const filteredCourts = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return courts;
    return courts.filter((c) =>
      [c.name, c.city, c.municipality, c.address]
        .filter(Boolean)
        .some((f) => f.toLowerCase().includes(needle))
    );
  }, [courts, q]);

  // Only surface a handful of matches in the dropdown.
  const suggestions = useMemo(
    () => (q.trim() ? filteredCourts.slice(0, 7) : []),
    [q, filteredCourts]
  );

  // The pin/suggestion-selected court floats to the top of the list.
  const orderedCourts = useMemo(() => {
    if (!topId) return filteredCourts;
    const idx = filteredCourts.findIndex((c) => c._id === topId);
    if (idx <= 0) return filteredCourts;
    const copy = filteredCourts.slice();
    const [top] = copy.splice(idx, 1);
    return [top, ...copy];
  }, [filteredCourts, topId]);

  function focusCourt(id: string) {
    setActiveId(id);
    setFocusId(id);
  }

  // Bottom-sheet snap points (mobile). Peek shows the handle + count.
  function snapTargets() {
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    return { collapsed: 88, half: Math.round(vh * 0.5), full: Math.round(vh * 0.86) };
  }
  function snapNearest(h: number) {
    const t = snapTargets();
    return [t.collapsed, t.half, t.full].reduce((a, b) =>
      Math.abs(b - h) < Math.abs(a - h) ? b : a
    );
  }
  // Reveal the sheet (at least half) — used when a court is picked on mobile.
  function revealSheet() {
    setSheetH((h) => Math.max(h, snapTargets().half));
  }
  function onSheetStart(e: React.TouchEvent) {
    dragRef.current = { y: e.touches[0].clientY, h: sheetH, moved: false };
    setDragging(true);
  }
  function onSheetMove(e: React.TouchEvent) {
    if (!dragRef.current) return;
    const dy = dragRef.current.y - e.touches[0].clientY;
    if (Math.abs(dy) > 4) dragRef.current.moved = true;
    const t = snapTargets();
    setSheetH(Math.min(t.full, Math.max(t.collapsed, dragRef.current.h + dy)));
  }
  function onSheetEnd() {
    const moved = dragRef.current?.moved;
    setDragging(false);
    dragRef.current = null;
    if (moved) {
      setSheetH((h) => snapNearest(h));
    } else {
      // Tap the handle: toggle between collapsed and half.
      const t = snapTargets();
      setSheetH((h) => (h <= t.collapsed + 24 ? t.half : t.collapsed));
    }
  }

  // Picking a court from the search dropdown zooms the map + lifts it to the top.
  function selectSuggestion(id: string) {
    focusCourt(id);
    setTopId(id);
    setShowSuggestions(false);
    if (isMobile) revealSheet();
    else setShowPanel(true);
    listRef.current?.scrollTo({ top: 0 });
  }

  // Clicking empty map space hides the results (collapse sheet on mobile,
  // toggle the panel on desktop). Pins always stay visible.
  function handleMapClick() {
    if (isMobile) setSheetH(snapTargets().collapsed);
    else setShowPanel((v) => !v);
  }

  // Clicking a pin re-opens the results and lifts that court to the top.
  function handlePinClick(id: string) {
    setQ("");
    setTopId(id);
    focusCourt(id);
    if (isMobile) revealSheet();
    else setShowPanel(true);
    listRef.current?.scrollTo({ top: 0 });
  }

  // Close the dropdown on an outside click / Escape.
  useEffect(() => {
    if (!showSuggestions) return;
    const onDown = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShowSuggestions(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showSuggestions]);

  // When arriving via a deep link (e.g. HeroSearch ?q=…), zoom to the top match
  // once the courts have loaded — mirrors the old server-filtered behaviour.
  const initialQ = useRef(sp.get("q") ?? "");
  const didInitFocus = useRef(false);
  useEffect(() => {
    if (didInitFocus.current || !initialQ.current || loading) return;
    const match = filteredCourts[0];
    if (match) {
      didInitFocus.current = true;
      focusCourt(match._id);
    }
  }, [loading, filteredCourts]);

  // Shared results (header + list). Rendered in the desktop panel OR the mobile
  // sheet — never both (gated by isMobile) so images load once.
  const results = (
    <>
      <div className="shrink-0 bg-surface border-b border-outline-variant px-4 py-3 flex items-center justify-between">
        <h1 className="font-headline-md text-[18px] uppercase text-deep-ink">
          {loading ? "Searching…" : `${orderedCourts.length} Courts`}
        </h1>
        <span className="font-label-bold text-label-bold uppercase text-on-surface-variant">
          {city !== ALL_CITIES ? city : "Metro Cebu"}
        </span>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && courts.length === 0 &&
          Array.from({ length: 5 }).map((_, i) => (
            <div key={`sk-${i}`} className="rounded-2xl border border-outline-variant bg-surface-container-lowest animate-pulse">
              <div className="h-36 bg-surface-variant rounded-t-2xl" />
              <div className="p-4 space-y-3">
                <div className="h-5 bg-surface-variant w-2/3 rounded" />
                <div className="h-4 bg-surface-variant w-1/2 rounded" />
                <div className="h-9 bg-surface-variant rounded-full" />
              </div>
            </div>
          ))}

        {!loading && orderedCourts.length === 0 && (
          <p className="font-body-md text-body-md text-on-surface-variant text-center py-12">
            No courts match your search. Try widening it.
          </p>
        )}

        {orderedCourts.map((c, i) => {
          const courtHref = `/courts/${c.slug}${date ? `?date=${date}` : ""}`;
          const active = activeId === c._id;
          return (
            <article
              key={c._id}
              onMouseEnter={() => setActiveId(c._id)}
              onClick={() => focusCourt(c._id)}
              style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              className={`animate-card-in rounded-2xl border bg-surface-container-lowest overflow-hidden group cursor-pointer transition-all hover:shadow-hard ${
                active ? "border-court-green shadow-hard" : "border-outline-variant"
              }`}
            >
              <Link href={courtHref} className="block h-36 relative overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="absolute top-2 left-2 z-10 bg-deep-ink-fixed text-white font-label-bold text-[10px] px-2.5 py-1 uppercase rounded-full">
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
                        : "bg-surface-container-lowest text-on-surface-variant border-outline-variant hover:border-deep-ink"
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
                      ? "bg-pickle-volt text-deep-ink-fixed hover:bg-court-green-fixed hover:text-white"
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
    </>
  );

  // `pw-fullscreen` makes the public shell exactly one viewport tall and drops
  // the footer, so the map fills the whole screen under the navbar, edge to
  // edge. Its height comes from the flex column rather than a guessed
  // navbar height (the old 65px was 10px short, so the page scrolled).
  return (
    <main className="pw-fullscreen relative w-full flex-1 min-h-0 overflow-hidden">
      {/* Full-bleed map behind everything — always visible (mobile uses a sheet).
          On mobile the sheet covers the map's bottom edge, so the zoom buttons and
          the map credit (OpenFreeMap / OpenStreetMap attribution must stay visible) move up under the chips.
          A map that can't load shows its note where the overlays leave it visible: under the chips on
          mobile, beside the results panel on desktop. */}
      <div className="absolute inset-0 max-md:[&_.maplibregl-ctrl-bottom-right]:top-32 max-md:[&_.maplibregl-ctrl-bottom-right]:bottom-auto max-md:[&_.pw-map-fallback]:content-start max-md:[&_.pw-map-fallback]:pt-36 md:[&_.pw-map-fallback]:pl-[432px]">
        <CourtMap
          courts={courts}
          activeId={activeId}
          focusId={focusId}
          onSelect={setActiveId}
          onMapClick={handleMapClick}
          onPinClick={handlePinClick}
          comparedIds={compared}
          onCompareToggle={onCompareToggle}
        />
      </div>

      {/* Floating overlay: top row (search + filters beside it), then the panel */}
      <div className="pointer-events-none absolute inset-0 z-20 p-3 md:p-4 flex flex-col gap-3">
        {/* Top row: search on the left, filter chips alongside it */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-center gap-2">
        {/* Search pill with live court typeahead */}
        <div ref={searchRef} className="pointer-events-auto relative w-full md:w-[400px] md:shrink-0">
          <div className="flex items-center gap-2 bg-surface rounded-full px-4 py-3 shadow-hard-lg">
            <Icon name="search" className="text-court-green" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setShowSuggestions(true);
                setTopId(undefined);
              }}
              onFocus={() => q.trim() && setShowSuggestions(true)}
              placeholder="Search courts or areas…"
              aria-label="Search courts or areas"
              className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60"
            />
            {q && (
              <button
                onClick={() => {
                  setQ("");
                  setShowSuggestions(false);
                }}
                aria-label="Clear search"
                className="shrink-0 text-on-surface-variant hover:text-deep-ink"
              >
                <Icon name="close" className="text-base" />
              </button>
            )}
          </div>

          {/* Typeahead: only the matching courts, click to zoom the map */}
          {showSuggestions && suggestions.length > 0 && (
            <ul className="absolute left-0 right-0 top-full mt-2 z-30 bg-surface rounded-2xl shadow-hard-lg overflow-hidden max-h-[50vh] overflow-y-auto">
              {suggestions.map((c) => (
                <li key={c._id} className="border-b border-outline-variant last:border-0">
                  <button
                    onClick={() => selectSuggestion(c._id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-container transition-colors"
                  >
                    <Icon name="location_on" className="text-court-green shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-label-bold text-label-bold uppercase text-deep-ink truncate">
                        {c.name}
                      </span>
                      <span className="block font-body-md text-[13px] text-on-surface-variant truncate">
                        {c.city} • {peso(c.pricePerHour)}/hr
                      </span>
                    </span>
                    <Icon name="north_east" className="text-on-surface-variant shrink-0 text-base" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Filter chips — beside the search bar */}
        <div className="pointer-events-auto flex items-center gap-2 overflow-x-auto scrollbar-hide md:flex-1 md:min-w-0">
          <ChipSelect label="Filter by city" value={city} onChange={(e) => setCity(e.target.value)} active={city !== ALL_CITIES}>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </ChipSelect>

          <ChipSelect label="Filter by court type" value={type} onChange={(e) => setType(e.target.value as CourtType)} active={type !== "all"}>
            <option value="all">Any type</option>
            <option value="indoor">Indoor</option>
            <option value="outdoor">Outdoor</option>
          </ChipSelect>

          <ChipSelect label="Sort courts" value={sort} onChange={(e) => setSort(e.target.value as Sort)} active={sort !== "rating"}>
            <option value="rating">Top rated</option>
            <option value="price">Price ↑</option>
            <option value="price-desc">Price ↓</option>
          </ChipSelect>

          {/* Date chip */}
          <div className="relative shrink-0">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Check availability on"
              className={`rounded-full border px-4 py-2 font-label-bold text-label-bold uppercase cursor-pointer outline-none shadow-hard-sm ${
                date ? "border-court-green text-court-green bg-lime-soft" : "border-outline-variant text-on-surface-variant bg-surface-container-lowest"
              }`}
            />
          </div>

        </div>
        </div>

        {/* Desktop: results as a left floating panel */}
        <div className="hidden md:flex flex-1 min-h-0">
          <aside
            className={`flex flex-col w-full md:w-[400px] bg-surface rounded-2xl shadow-hard-lg overflow-hidden transition-[opacity,transform] duration-300 ease-out ${
              showPanel
                ? "opacity-100 translate-x-0 pointer-events-auto"
                : "opacity-0 -translate-x-4 pointer-events-none"
            }`}
          >
            {!isMobile && results}
          </aside>
        </div>
      </div>

      {/* Mobile: results as a draggable bottom sheet over the live map */}
      <div
        className={`md:hidden absolute inset-x-0 bottom-0 z-20 flex flex-col bg-surface rounded-t-2xl shadow-hard-lg overflow-hidden ${
          dragging ? "" : "transition-[height] duration-300 ease-out"
        }`}
        style={{ height: sheetH }}
      >
        <div
          onTouchStart={onSheetStart}
          onTouchMove={onSheetMove}
          onTouchEnd={onSheetEnd}
          className="shrink-0 flex items-center justify-center py-3 cursor-grab active:cursor-grabbing touch-none"
        >
          <div className="h-1.5 w-10 rounded-full bg-outline-variant" />
        </div>
        {isMobile && results}
      </div>

      {/* Compare tray */}
      {mounted && compared.length > 0 && (
        <div className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-court-green-fixed text-white rounded-full shadow-hard-lg flex items-center overflow-hidden">
          <span className="px-5 py-3 font-button-text text-button-text uppercase">{compared.length} selected</span>
          <button
            onClick={() => setShowCompare(true)}
            className="px-5 py-3 border-l border-white/30 font-button-text text-button-text uppercase hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors flex items-center gap-2"
          >
            Compare <Icon name="arrow_forward" />
          </button>
          <button
            onClick={() => useCompareStore.getState().clear()}
            className="px-4 py-3 border-l border-white/30 font-label-bold text-label-bold uppercase hover:bg-error-fixed transition-colors"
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
  label,
  children,
}: {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  active?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative shrink-0">
      <select
        value={value}
        onChange={onChange}
        aria-label={label}
        className={`appearance-none rounded-full border bg-surface-container-lowest pl-4 pr-9 py-2 font-label-bold text-label-bold uppercase cursor-pointer outline-none shadow-hard-sm ${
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
    // The fallback carries the marker too, so the prerendered HTML already
    // hides the footer: no flash of it before the page hydrates.
    <Suspense fallback={<div className="pw-fullscreen flex-1 min-h-0" />}>
      <SearchInner />
    </Suspense>
  );
}
