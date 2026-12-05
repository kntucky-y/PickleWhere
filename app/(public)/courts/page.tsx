"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import axios from "axios";

const COURT_FALLBACK = "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=800&q=70";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { distanceKm, distanceLabel, roundKm, type LatLng } from "@/lib/geo";
import { LocationError, requestDeviceLocation } from "@/lib/deviceLocation";
import { Icon } from "@/components/shared/Icon";
import { toast } from "sonner";
import { LazyCourtMap as CourtMap } from "@/components/shared/LazyCourtMap";
import { BookmarkButton } from "@/components/shared/BookmarkButton";
import { CompareModal } from "@/components/shared/CompareModal";
import { useCompareStore } from "@/store/bookmarks";
import { Spinner } from "@/components/shared/ui/Spinner";
import { buttonClass } from "@/components/shared/ui/Button";
import {
  AMENITY_TAGS,
  TIME_WINDOWS,
  aiSearchResultSchema,
  hasAmenity,
  isEmptyResult,
  isOpenDuring,
  type AmenityTag,
  type TimeOfDay,
} from "@/lib/aiSearch";

type Court = CourtDTO & { distanceKm?: number };
type CourtType = "all" | "indoor" | "outdoor";
type Sort = "rating" | "price" | "price-desc" | "distance";
/** Distance is sorted here, from the player's position, so it never goes to the server. */
const serverSort = (s: Sort) => (s === "distance" ? "rating" : s);

/**
 * Filters "Ask PickleWhere" read from a sentence that Find Courts has no chip
 * for. City, type, sort and date go straight into their own chips instead.
 * `query` is the sentence itself: while the search box still shows it, the text
 * match uses `keywords` (the place name the AI picked out) rather than the
 * whole sentence, which would match nothing.
 */
type AskFilters = {
  query: string;
  keywords: string;
  maxPrice: number | null;
  timeOfDay: TimeOfDay | null;
  amenities: AmenityTag[];
  bookable: boolean;
};
type AskChip = { key: string; label: string; clear: () => void };

const ALL_CITIES = "All Metro Cebu";
const ASK_EXAMPLES = ["Indoor courts open tonight", "Cheapest courts with parking", "Paddle rental this Saturday morning"];

/** "2026-12-06" → "Sat, Dec 6", read as a calendar date so no timezone shifts it. */
function shortDate(d: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${d}T00:00:00Z`)
  );
}

function SearchInner() {
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [city, setCity] = useState(sp.get("city") ?? ALL_CITIES);
  const [cities, setCities] = useState<string[]>([ALL_CITIES]);
  const [date, setDate] = useState(sp.get("date") ?? "");
  const [type, setType] = useState<CourtType>("all");
  const [sort, setSort] = useState<Sort>("rating");
  // The player's rounded position, once they ask for the nearest courts. Kept
  // in memory only: it never leaves the browser.
  const [origin, setOrigin] = useState<LatLng | null>(null);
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

  // "Ask PickleWhere": the search box also takes a plain-English sentence when
  // the AI is switched on (GROQ_API_KEY set on the server).
  const [aiEnabled, setAiEnabled] = useState(false);
  const [asking, setAsking] = useState(false);
  const [ask, setAsk] = useState<AskFilters | null>(null);
  // An answer that changes the server-side filters refetches the list; until
  // that lands, keep the skeleton up so stale courts don't flash in between.
  const [awaitingList, setAwaitingList] = useState(false);

  useEffect(() => {
    axios
      .get("/api/ai/search")
      .then(({ data }) => setAiEnabled(Boolean(data.enabled)))
      .catch(() => {});
  }, []);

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

  const listSort = serverSort(sort);

  // The map + list stay driven by the venue filters; the search box narrows the
  // loaded set on the client so typing feels instant and the map doesn't jump.
  const fetchCourts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (city && city !== ALL_CITIES) params.set("city", city);
      if (type === "indoor") params.set("isIndoor", "true");
      if (type === "outdoor") params.set("isIndoor", "false");
      params.set("sort", listSort);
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
      setAwaitingList(false);
    }
  }, [city, type, listSort]);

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

  // True while the search box still holds the sentence that was asked.
  const showingAsked = ask !== null && q.trim() === ask.query;

  // With a position, every card shows how far it is; "Nearest" sorts by it.
  const nearCourts = useMemo(() => {
    if (!origin) return courts;
    const withKm = courts.map((c) => ({ ...c, distanceKm: roundKm(distanceKm(origin, c.coordinates)) }));
    return sort === "distance" ? withKm.sort((a, b) => a.distanceKm - b.distanceKm) : withKm;
  }, [courts, origin, sort]);

  // Filters from an Ask that the server doesn't apply. These also decide the
  // map's pins, so the map shows what the player asked for.
  const askedCourts = useMemo(() => {
    if (!ask) return nearCourts;
    return nearCourts.filter((c) => {
      if (ask.maxPrice !== null && c.pricePerHour > ask.maxPrice) return false;
      if (ask.timeOfDay && c.operatingHours && !isOpenDuring(c.operatingHours, ask.timeOfDay)) return false;
      if (ask.bookable && !c.isBookable) return false;
      return ask.amenities.every((t) => hasAmenity(c.amenities ?? [], t));
    });
  }, [nearCourts, ask]);

  // Client-side text match so the list + typeahead react instantly.
  const needle = (showingAsked ? ask.keywords : q).trim().toLowerCase();
  const filteredCourts = useMemo(() => {
    if (!needle) return askedCourts;
    return askedCourts.filter((c) =>
      [c.name, c.city, c.municipality, c.address]
        .filter(Boolean)
        .some((f) => f.toLowerCase().includes(needle))
    );
  }, [askedCourts, needle]);

  // Only surface a handful of matches in the dropdown.
  const suggestions = useMemo(
    () => (q.trim() && !showingAsked ? filteredCourts.slice(0, 7) : []),
    [q, showingAsked, filteredCourts]
  );
  const canAsk = aiEnabled && q.trim().length >= 2 && !showingAsked && !asking;

  /**
   * The player's position, asking the browser the first time. Null (with a
   * toast saying why) when they decline or it can't be found.
   */
  async function locate(): Promise<LatLng | null> {
    if (origin) return origin;
    const id = toast.loading("Finding your location…");
    try {
      const loc = await requestDeviceLocation();
      setOrigin(loc);
      return loc;
    } catch (e) {
      toast.error(e instanceof LocationError ? e.message : "Couldn't find your location. Try again.");
      return null;
    } finally {
      toast.dismiss(id);
    }
  }

  async function changeSort(next: Sort) {
    if (next === "distance" && !(await locate())) return;
    setSort(next);
  }

  async function askPickleWhere(text: string) {
    const query = text.trim();
    if (!aiEnabled || query.length < 2 || asking) return;
    setQ(query);
    setShowSuggestions(false);
    setAsking(true);
    try {
      const { data } = await axios.post("/api/ai/search", { query });
      // The server already checked this; parsing again keeps the page typed.
      const r = aiSearchResultSchema.parse(data.result);
      if (isEmptyResult(r)) {
        setAsk(null);
        toast("Couldn't pick out any filters from that, so it's matching court names instead.");
        return;
      }
      const nextCity = r.city ?? ALL_CITIES;
      const nextType: CourtType = r.type ?? "all";
      // "near me" needs the player's position; without it, fall back to rating.
      const nextSort: Sort = r.sort === "distance" && !(await locate()) ? "rating" : (r.sort ?? "rating");
      if (nextCity !== city || nextType !== type || serverSort(nextSort) !== listSort) setAwaitingList(true);
      setCity(nextCity);
      setType(nextType);
      setSort(nextSort);
      setDate(r.date ?? "");
      setAsk({
        query,
        keywords: r.keywords ?? "",
        maxPrice: r.maxPrice,
        timeOfDay: r.timeOfDay,
        amenities: r.amenities,
        bookable: r.bookable,
      });
      setTopId(undefined);
      setActiveId(undefined);
      if (isMobile) revealSheet();
      else setShowPanel(true);
      listRef.current?.scrollTo({ top: 0 });
    } catch (e) {
      const status = axios.isAxiosError(e) ? e.response?.status : undefined;
      toast.error(
        status === 429
          ? "That's a lot of questions. Give it a minute, then ask again."
          : "Smart search isn't available right now, so it's matching court names instead."
      );
    } finally {
      setAsking(false);
    }
  }

  function clearAsk() {
    setAsk(null);
    setQ("");
    setCity(ALL_CITIES);
    setType("all");
    setSort("rating");
    setDate("");
  }

  // What the Ask understood, as removable chips. Built from the live filter
  // state, so changing a chip in the top row updates these too.
  const askChips: AskChip[] = [];
  if (ask) {
    if (city !== ALL_CITIES) askChips.push({ key: "city", label: city, clear: () => setCity(ALL_CITIES) });
    if (showingAsked && ask.keywords) {
      askChips.push({ key: "keywords", label: ask.keywords, clear: () => setAsk({ ...ask, keywords: "" }) });
    }
    if (ask.bookable) {
      askChips.push({ key: "bookable", label: "Bookable online", clear: () => setAsk({ ...ask, bookable: false }) });
    }
    if (type !== "all") {
      askChips.push({ key: "type", label: type === "indoor" ? "Indoor" : "Outdoor", clear: () => setType("all") });
    }
    if (ask.maxPrice !== null) {
      askChips.push({ key: "price", label: `Up to ${peso(ask.maxPrice)}/hr`, clear: () => setAsk({ ...ask, maxPrice: null }) });
    }
    if (date) askChips.push({ key: "date", label: shortDate(date), clear: () => setDate("") });
    if (ask.timeOfDay) {
      askChips.push({ key: "time", label: TIME_WINDOWS[ask.timeOfDay].label, clear: () => setAsk({ ...ask, timeOfDay: null }) });
    }
    for (const t of ask.amenities) {
      askChips.push({
        key: t,
        label: AMENITY_TAGS[t].label,
        clear: () => setAsk({ ...ask, amenities: ask.amenities.filter((a) => a !== t) }),
      });
    }
    if (sort === "price" || sort === "price-desc" || sort === "distance") {
      const label = sort === "price" ? "Cheapest first" : sort === "price-desc" ? "Priciest first" : "Nearest first";
      askChips.push({ key: "sort", label, clear: () => setSort("rating") });
    }
  }
  const listPending = asking || awaitingList;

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

  // A sentence typed into the home page search arrives the same way (?q=). Once
  // we know the AI is on, ask it instead of matching the sentence as a name.
  const didAutoAsk = useRef(false);
  useEffect(() => {
    const initial = initialQ.current.trim();
    if (didAutoAsk.current || !aiEnabled || initial.split(/\s+/).length < 3) return;
    didAutoAsk.current = true;
    void askPickleWhere(initial);
    // Runs once, when the AI status arrives; askPickleWhere reads current state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiEnabled]);

  // Shared results (header + list). Rendered in the desktop panel OR the mobile
  // sheet — never both (gated by isMobile) so images load once.
  const results = (
    <>
      <div className="shrink-0 bg-surface border-b border-outline-variant px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-headline-md text-[18px] uppercase text-deep-ink">
            {asking ? "Reading your search…" : loading || awaitingList ? "Searching…" : `${orderedCourts.length} Courts`}
          </h1>
          <span className="font-label-bold text-label-bold uppercase text-on-surface-variant truncate">
            {city !== ALL_CITIES ? city : "Metro Cebu"}
          </span>
        </div>

        {/* What the Ask understood. Each chip removes just that filter, so a
            wrong guess costs one tap instead of a retype. Sentence case with no
            per-chip icons: uppercase with icons wrapped six filters to four rows. */}
        {askChips.length > 0 && !asking && (
          <div className="mt-3 flex items-start gap-2">
            <Icon name="auto_awesome" className="mt-1 shrink-0 text-[18px] text-court-green" />
            <ul aria-label="Filters from your search" className="flex min-w-0 flex-wrap items-center gap-1.5">
              {askChips.map((chip, i) => (
                <li
                  key={chip.key}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className="animate-card-in inline-flex items-center rounded-full border border-court-green/30 bg-lime-soft pl-3 pr-0.5 font-body-md text-[13px] font-semibold text-court-green"
                >
                  <span className="max-w-[150px] truncate">{chip.label}</span>
                  <button
                    onClick={chip.clear}
                    aria-label={`Remove ${chip.label}`}
                    className="grid h-6 w-6 place-items-center rounded-full transition-colors duration-200 hover:bg-court-green/15"
                  >
                    <Icon name="close" className="text-[14px]" />
                  </button>
                </li>
              ))}
              <li style={{ animationDelay: `${askChips.length * 70}ms` }} className="animate-card-in">
                <button
                  onClick={clearAsk}
                  className="rounded-full px-2.5 py-0.5 font-body-md text-[13px] font-semibold text-on-surface-variant underline-offset-2 transition-colors duration-200 hover:bg-surface-container hover:text-deep-ink"
                >
                  Clear all
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* Screen readers hear the outcome of an Ask without hunting for it. */}
      <p className="sr-only" aria-live="polite">
        {asking
          ? "Reading your search"
          : ask && !loading && !awaitingList
          ? `${orderedCourts.length} courts match your search`
          : ""}
      </p>

      <div ref={listRef} aria-busy={listPending || loading} className="flex-1 overflow-y-auto p-4 space-y-4">
        {(listPending || (loading && courts.length === 0)) &&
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

        {!loading && !listPending && orderedCourts.length === 0 && (
          <div className="text-center py-12 px-2">
            <p className="font-body-md text-body-md text-on-surface-variant">
              {askChips.length > 0
                ? "No courts match all of that. Try removing a filter above."
                : "No courts match your search. Try widening it."}
            </p>
            {/* A sentence typed without pressing Enter matches no names; offer the Ask. */}
            {canAsk && (
              <button onClick={() => askPickleWhere(q)} className={buttonClass("accent", "sm", "mt-4")}>
                <Icon name="auto_awesome" className="text-base" /> Ask PickleWhere
              </button>
            )}
          </div>
        )}

        {!listPending && orderedCourts.map((c, i) => {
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
                    {c.distanceKm != null && ` • ${distanceLabel(c.distanceKm)} away`}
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
          courts={askedCourts}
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
      {/* Lifted above the mobile sheet while the dropdown is open: at the same
          z-index the sheet comes later in the DOM and covered its lower rows. */}
      <div
        className={`pointer-events-none absolute inset-0 p-3 md:p-4 flex flex-col gap-3 ${
          showSuggestions ? "z-40" : "z-20"
        }`}
      >
        {/* Top row: search on the left, filter chips alongside it */}
        <div className="shrink-0 flex flex-col md:flex-row md:items-center gap-2">
        {/* Search pill with live court typeahead */}
        <div ref={searchRef} className="pointer-events-auto relative w-full md:w-[400px] md:shrink-0">
          <div className="flex items-center gap-2 bg-surface rounded-full px-4 py-3 shadow-hard-lg">
            {asking ? (
              <Spinner className="h-5 w-5 m-0.5 text-court-green" />
            ) : (
              <Icon name="search" className="text-court-green" />
            )}
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setShowSuggestions(true);
                setTopId(undefined);
              }}
              onFocus={() => (q.trim() || aiEnabled) && setShowSuggestions(true)}
              onKeyDown={(e) => {
                // Enter asks when the AI is on; otherwise it opens the top name match.
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (canAsk) askPickleWhere(q);
                else if (suggestions[0]) selectSuggestion(suggestions[0]._id);
              }}
              enterKeyHint="search"
              placeholder={aiEnabled ? "Search or ask PickleWhere…" : "Search courts or areas…"}
              aria-label={aiEnabled ? "Search courts, or describe what you want" : "Search courts or areas"}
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

          {/* Dropdown: the Ask row (or example questions on an empty box), then
              the matching courts — click one to zoom the map. */}
          {showSuggestions && (canAsk || suggestions.length > 0 || (aiEnabled && !q.trim())) && (
            <div className="absolute left-0 right-0 top-full mt-2 z-30 bg-surface rounded-2xl shadow-hard-lg overflow-hidden max-h-[50vh] overflow-y-auto">
              {canAsk && (
                <button
                  onClick={() => askPickleWhere(q)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left bg-lime-soft/50 hover:bg-lime-soft transition-colors duration-200 border-b border-outline-variant"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-pickle-volt text-deep-ink-fixed">
                    <Icon name="auto_awesome" className="text-[18px]" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-label-bold text-label-bold uppercase text-court-green">Ask PickleWhere</span>
                    <span className="block font-body-md text-[14px] text-deep-ink truncate">“{q.trim()}”</span>
                  </span>
                  <kbd className="hidden md:inline-flex shrink-0 rounded-md border border-outline-variant bg-surface-container-lowest px-1.5 py-0.5 font-label-bold text-[11px] text-on-surface-variant">
                    Enter
                  </kbd>
                </button>
              )}

              {aiEnabled && !q.trim() && (
                <div className="px-4 pt-3 pb-4">
                  <p className="flex items-center gap-1.5 font-label-bold text-label-bold uppercase text-on-surface-variant mb-2.5">
                    <Icon name="auto_awesome" className="text-[16px] text-court-green" /> Try asking
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ASK_EXAMPLES.map((ex, i) => (
                      <button
                        key={ex}
                        onClick={() => askPickleWhere(ex)}
                        style={{ animationDelay: `${i * 70}ms` }}
                        className="animate-card-in rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body-md text-[14px] text-deep-ink transition-colors duration-200 hover:border-court-green hover:bg-lime-soft hover:text-court-green"
                      >
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {suggestions.length > 0 && (
                <ul>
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

          <ChipSelect
            label="Sort courts"
            value={sort}
            onChange={(e) => void changeSort(e.target.value as Sort)}
            active={sort !== "rating"}
          >
            <option value="rating">Top rated</option>
            <option value="distance">Nearest</option>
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
