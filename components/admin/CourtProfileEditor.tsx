"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LocationPicker } from "@/components/admin/LocationPicker";
import axios from "axios";
import { toast } from "sonner";
import { CourtDTO } from "@/types";
import { toUploadDataUri } from "@/lib/imageUpload";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { buttonClass } from "@/components/shared/ui/Button";
import { Chip } from "@/components/shared/ui/Chip";
import { SwitchRow } from "@/components/shared/ui/Switch";
import { amenityIcon } from "@/lib/amenities";
import { PaymentMethodsEditor } from "./PaymentMethodsEditor";
import { SectionNav, scrollToSection, type NavSection } from "./SectionNav";

const SURFACES = ["hard", "wood", "synthetic", "concrete", "acrylic"];

/** The page is one long scroll — photos, details, map, payments, courts — so it gets a jump menu. */
const SECTIONS: NavSection[] = [
  { id: "photos", label: "Photos", icon: "add_a_photo" },
  { id: "details", label: "Details", icon: "description" },
  { id: "location", label: "Location", icon: "location_on" },
  { id: "status", label: "Status", icon: "visibility", mobileOnly: true },
  { id: "payments", label: "Payments", icon: "payments" },
  { id: "courts", label: "Courts", icon: "stadium" },
];

/**
 * Amenities offered as one-tap chips. Labels match how existing listings spell
 * them (the seed and the Cebu import), so current selections light up; anything
 * else lives in the free-text "Other" field. Stored as before: one list.
 */
const COMMON_AMENITIES = [
  "Parking",
  "Air-conditioned",
  "Restrooms",
  "Showers",
  "Paddle Rental",
  "Water Station",
  "Night Lights",
  "Café",
  "Pro Shop",
  "WiFi",
];
const splitList = (s: string) => s.split(",").map((a) => a.trim()).filter(Boolean);
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const isCommon = (a: string) => COMMON_AMENITIES.some((c) => sameName(c, a));

/** The saved court as editable form values — also the baseline for "is dirty". */
function toForm(court: CourtDTO) {
  return {
    name: court.name,
    description: court.description,
    address: court.address,
    city: court.city,
    // The pin is edited on a map, but lives in the same form state so the
    // "is dirty" check picks up a moved marker like any other edit.
    lat: court.coordinates?.lat,
    lng: court.coordinates?.lng,
    pricePerHour: court.pricePerHour as number | string,
    surfaceType: court.surfaceType,
    isIndoor: court.isIndoor,
    numberOfCourts: court.numberOfCourts as number | string,
    amenities: court.amenities.join(", "),
    gcashNumber: court.gcashNumber ?? "",
    gcashName: court.gcashName ?? "",
    openTime: court.operatingHours.open,
    closeTime: court.operatingHours.close,
  };
}

/** Numeric inputs hold raw strings while editing, so compare coerced values. */
function norm(f: ReturnType<typeof toForm>) {
  return JSON.stringify({ ...f, pricePerHour: Number(f.pricePerHour), numberOfCourts: Number(f.numberOfCourts) });
}

export function CourtProfileEditor({ court }: { court: CourtDTO }) {
  const router = useRouter();
  const [form, setForm] = useState(() => toForm(court));
  const [photos, setPhotos] = useState<string[]>(court.photos);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Only offer "Save Changes" once something actually changed.
  const dirty = norm(form) !== norm(toForm(court)) || JSON.stringify(photos) !== JSON.stringify(court.photos);

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const amenityList = splitList(form.amenities);
  const hasAmenity = (name: string) => amenityList.some((a) => sameName(a, name));
  // Raw text, so commas and spaces can be typed; only the parsed items are stored.
  const [otherAmenities, setOtherAmenities] = useState(() => court.amenities.filter((a) => !isCommon(a)).join(", "));
  function toggleAmenity(name: string) {
    const next = hasAmenity(name) ? amenityList.filter((a) => !sameName(a, name)) : [...amenityList, name];
    set("amenities", next.join(", "));
  }
  function changeOtherAmenities(text: string) {
    setOtherAmenities(text);
    set("amenities", [...amenityList.filter(isCommon), ...splitList(text)].join(", "));
  }

  /** Back to what's saved — the unsaved-changes bar's Discard. */
  function discard() {
    setForm(toForm(court));
    setPhotos(court.photos);
    setOtherAmenities(court.amenities.filter((a) => !isCommon(a)).join(", "));
  }

  // Listed / Online booking are switches, and a switch takes effect when you
  // flip it. They used to wait for the profile's Save button, so flipping one
  // and leaving the page silently did nothing. Flip shows at once, saves
  // behind, and flips back if the save fails.
  const [listing, setListing] = useState({ isActive: court.isActive, isBookable: court.isBookable });
  async function setListingField(field: "isActive" | "isBookable", next: boolean) {
    setListing((l) => ({ ...l, [field]: next }));
    try {
      await axios.patch(`/api/courts/${court._id}`, { [field]: next });
      toast.success(
        field === "isActive"
          ? next
            ? "Listed on PickleWhere again."
            : "Hidden from PickleWhere."
          : next
            ? "Online booking is on."
            : "Online booking is off. Players see it as discovery only."
      );
      router.refresh();
    } catch (e: any) {
      setListing((l) => ({ ...l, [field]: !next }));
      toast.error(e?.response?.data?.error ?? "Couldn't save that change. Try again.");
    }
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      // Compress client-side so the base64 body stays under Vercel's 4.5MB limit.
      const image = await toUploadDataUri(file);
      const { data } = await axios.post("/api/upload", { image });
      setPhotos((p) => [...p, data.url]);
      toast.success("Photo added.");
    } catch {
      toast.error("Upload failed.");
    }
  }

  async function save() {
    setSaving(true);
    try {
      await axios.patch(`/api/courts/${court._id}`, {
        name: form.name,
        description: form.description,
        address: form.address,
        city: form.city,
        municipality: form.city,
        coordinates: { lat: Number(form.lat), lng: Number(form.lng) },
        pricePerHour: Number(form.pricePerHour),
        surfaceType: form.surfaceType,
        isIndoor: form.isIndoor,
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        photos,
        gcashNumber: form.gcashNumber,
        gcashName: form.gcashName,
        operatingHours: { ...court.operatingHours, open: form.openTime, close: form.closeTime },
      });
      toast.success("Court profile saved.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    // Room at the bottom while the unsaved-changes bar is up, so it never covers the last section.
    <div className={`space-y-8 ${dirty ? "pb-36 sm:pb-24" : ""}`}>
      <SectionNav sections={SECTIONS} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
      <div className="lg:col-span-8 space-y-6">
        {/* Photos */}
        <section id="photos" className="scroll-mt-32 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-headline-md text-headline-md uppercase">Court Photos</h2>
            <button onClick={() => fileRef.current?.click()} className="text-court-green font-label-bold text-label-bold underline uppercase flex items-center gap-1">
              <Icon name="add_a_photo" className="text-base" /> Add Media
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onUpload} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {photos.map((src, i) => (
              <div key={i} className="relative border border-outline-variant rounded-lg overflow-hidden h-24 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                {/* Hidden until hover only where a mouse can hover — on touch it
                    stays visible, or it would be an invisible tap target. */}
                <button
                  onClick={() => setPhotos((p) => p.filter((_, idx) => idx !== i))}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute top-1 right-1 bg-error-fixed text-white w-6 h-6 rounded-full [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center"
                >
                  <Icon name="close" className="text-sm" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Details */}
        <section id="details" className="scroll-mt-32 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 space-y-5">
          <h2 className="font-headline-md text-headline-md uppercase">Details</h2>
          <Field label="Listing Title">
            <input className={input} value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Description">
            <textarea rows={4} className={input} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label="Address">
            <input className={input} value={form.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
          <div id="location" className="scroll-mt-32">
          <Field label="Map Location">
            <LocationPicker
              value={
                Number.isFinite(Number(form.lat)) && Number.isFinite(Number(form.lng))
                  ? { lat: Number(form.lat), lng: Number(form.lng) }
                  : null
              }
              onChange={(c) => setForm((f) => ({ ...f, lat: c.lat, lng: c.lng }))}
              address={[form.address, form.city].filter(Boolean).join(", ")}
            />
          </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City">
              <input className={input} value={form.city} onChange={(e) => set("city", e.target.value)} />
            </Field>
            <Field label="Price / hour (₱)">
              <input type="number" className={input} value={form.pricePerHour} onChange={(e) => set("pricePerHour", e.target.value)} />
            </Field>
            <Field label="Court Type">
              <select className={input} value={form.isIndoor ? "indoor" : "outdoor"} onChange={(e) => set("isIndoor", e.target.value === "indoor")}>
                <option value="indoor">Indoor</option>
                <option value="outdoor">Outdoor</option>
              </select>
            </Field>
            <Field label="Surface">
              <select className={input} value={form.surfaceType} onChange={(e) => set("surfaceType", e.target.value)}>
                {SURFACES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Number of Courts">
              <div className={`${input} bg-surface-container-low flex items-center justify-between`}>
                <span className="font-bold">{court.numberOfCourts}</span>
                <button
                  type="button"
                  onClick={() => scrollToSection("courts")}
                  className="inline-flex items-center gap-1 -my-1 py-1 text-xs font-label-bold uppercase text-court-green hover:underline"
                >
                  Manage courts <Icon name="arrow_forward" className="text-sm rotate-90" />
                </button>
              </div>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Opens">
                <input type="time" className={input} value={form.openTime} onChange={(e) => set("openTime", e.target.value)} />
              </Field>
              <Field label="Closes">
                <input type="time" className={input} value={form.closeTime} onChange={(e) => set("closeTime", e.target.value)} />
              </Field>
            </div>
          </div>
          <Field label="Amenities">
            <div className="flex flex-wrap gap-2">
              {COMMON_AMENITIES.map((a) => (
                <Chip
                  key={a}
                  type="button"
                  icon={amenityIcon(a)}
                  active={hasAmenity(a)}
                  aria-pressed={hasAmenity(a)}
                  onClick={() => toggleAmenity(a)}
                >
                  {a}
                </Chip>
              ))}
            </div>
            <input
              className={`${input} mt-3`}
              value={otherAmenities}
              onChange={(e) => changeOtherAmenities(e.target.value)}
              placeholder="Other amenities, comma-separated (e.g. Bleachers, Ball machine)"
              aria-label="Other amenities"
            />
          </Field>
        </section>
      </div>

      {/* Sidebar: listing status */}
      <div className="lg:col-span-4 space-y-6">
        <section id="status" className="scroll-mt-32 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6">
          <h2 className="font-headline-md text-headline-md uppercase">Listing status</h2>
          <p className="font-body-md text-sm text-on-surface-variant mt-1">These save as soon as you flip them.</p>
          <div className="divide-y divide-outline-variant mt-2">
            <SwitchRow
              title="Listed on PickleWhere"
              description="Players can find this court in search and on the map. Off hides it everywhere."
              checked={listing.isActive}
              onChange={(v) => setListingField("isActive", v)}
            />
            <SwitchRow
              title="Online booking"
              description="Players can book and pay online. Off keeps it listed, as discovery only."
              checked={listing.isBookable}
              onChange={(v) => setListingField("isBookable", v)}
            />
          </div>
        </section>
      </div>
      </div>
      <div id="payments" className="scroll-mt-32">
        <PaymentMethodsEditor courtId={court._id} initial={court.paymentMethods ?? []} />
      </div>

      {/* Unsaved profile edits get a bar that stays in view wherever you are on
          this long page — Save used to appear only in the sidebar, often a long
          scroll from the field just edited. It slides away (and is inert) when
          there's nothing to save. Courts and payment methods keep their own Save. */}
      <div
        inert={!dirty}
        className={`fixed inset-x-0 bottom-0 z-40 md:pl-64 pointer-events-none motion-safe:transition motion-safe:duration-300 ease-soft ${
          dirty ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
        }`}
      >
        <div className="pointer-events-auto mx-auto max-w-container-max px-margin-mobile md:px-margin-desktop pb-[max(env(safe-area-inset-bottom),12px)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-hard-lg px-4 py-3">
            <p className="flex items-center gap-2 font-body-md text-sm text-deep-ink">
              <Icon name="info" className="text-base text-clay-orange shrink-0" />
              You have unsaved changes to this court&apos;s profile.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={discard} disabled={saving} className={buttonClass("ghost", "sm")}>
                Discard
              </button>
              <button type="button" onClick={save} disabled={saving} className={buttonClass("primary", "sm")}>
                {saving ? (
                  <>
                    <Spinner /> Saving…
                  </>
                ) : (
                  <>
                    <Icon name="save" className="text-base" /> Save changes
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-3 py-2.5 font-body-md text-body-md text-deep-ink focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}
