"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { CourtDTO } from "@/types";
import { Icon } from "@/components/shared/Icon";

const SURFACES = ["hard", "wood", "synthetic", "concrete", "acrylic"];

export function CourtProfileEditor({ court }: { court: CourtDTO }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: court.name,
    description: court.description,
    address: court.address,
    city: court.city,
    pricePerHour: court.pricePerHour,
    surfaceType: court.surfaceType,
    isIndoor: court.isIndoor,
    numberOfCourts: court.numberOfCourts,
    amenities: court.amenities.join(", "),
    gcashNumber: court.gcashNumber ?? "",
    gcashName: court.gcashName ?? "",
    isBookable: court.isBookable,
    isActive: court.isActive,
    openTime: court.operatingHours.open,
    closeTime: court.operatingHours.close,
  });
  const [photos, setPhotos] = useState<string[]>(court.photos);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const { data } = await axios.post("/api/upload", { image: reader.result });
        setPhotos((p) => [...p, data.url]);
        toast.success("Photo added.");
      } catch {
        toast.error("Upload failed.");
      }
    };
    reader.readAsDataURL(file);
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
        pricePerHour: Number(form.pricePerHour),
        surfaceType: form.surfaceType,
        isIndoor: form.isIndoor,
        numberOfCourts: Number(form.numberOfCourts),
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        photos,
        gcashNumber: form.gcashNumber,
        gcashName: form.gcashName,
        isBookable: form.isBookable,
        isActive: form.isActive,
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
      <div className="lg:col-span-8 space-y-6">
        {/* Photos */}
        <section className="bg-surface border-2 border-deep-ink p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-headline-md text-headline-md uppercase">Court Photos</h2>
            <button onClick={() => fileRef.current?.click()} className="text-court-green font-label-bold text-label-bold underline uppercase flex items-center gap-1">
              <Icon name="add_a_photo" className="text-base" /> Add Media
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onUpload} />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {photos.map((src, i) => (
              <div key={i} className="relative border-2 border-deep-ink h-24 group">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                <button
                  onClick={() => setPhotos((p) => p.filter((_, idx) => idx !== i))}
                  className="absolute top-1 right-1 bg-error text-white w-6 h-6 border border-deep-ink opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                >
                  <Icon name="close" className="text-sm" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Details */}
        <section className="bg-surface border-2 border-deep-ink p-6 space-y-5">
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
              <input type="number" className={input} value={form.numberOfCourts} onChange={(e) => set("numberOfCourts", e.target.value)} />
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
          <Field label="Amenities (comma-separated)">
            <input className={input} value={form.amenities} onChange={(e) => set("amenities", e.target.value)} />
          </Field>
        </section>
      </div>

      {/* Sidebar: status + GCash + save */}
      <div className="lg:col-span-4 space-y-6">
        <section className="bg-surface border-2 border-deep-ink p-6">
          <h2 className="font-headline-md text-headline-md uppercase mb-4">Listing Status</h2>
          <Toggle label="Bookable online" checked={form.isBookable} onChange={(v) => set("isBookable", v)} />
          <Toggle label="Active (visible)" checked={form.isActive} onChange={(v) => set("isActive", v)} />
        </section>

        <section className="bg-surface border-2 border-deep-ink p-6 space-y-4">
          <h2 className="font-headline-md text-headline-md uppercase">GCash Details</h2>
          <Field label="GCash Number">
            <input className={input} value={form.gcashNumber} onChange={(e) => set("gcashNumber", e.target.value)} />
          </Field>
          <Field label="GCash Account Name">
            <input className={input} value={form.gcashName} onChange={(e) => set("gcashName", e.target.value)} />
          </Field>
        </section>

        <button
          onClick={save}
          disabled={saving}
          className="w-full bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-4 shadow-hard hover:bg-court-green hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? "Saving…" : "Save Changes"} <Icon name="save" />
        </button>
      </div>
    </div>
  );
}

const input =
  "w-full border-2 border-deep-ink bg-white px-3 py-2 font-body-md text-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-on-surface-variant uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between py-2 font-body-md text-body-md"
    >
      <span>{label}</span>
      <span className={`w-12 h-6 border-2 border-deep-ink flex items-center px-0.5 ${checked ? "bg-pickle-volt justify-end" : "bg-surface-variant justify-start"}`}>
        <span className="w-4 h-4 bg-deep-ink block" />
      </span>
    </button>
  );
}
