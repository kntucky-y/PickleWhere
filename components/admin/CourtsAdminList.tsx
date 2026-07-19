"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import { CourtDTO } from "@/types";
import { peso } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { LocationPicker } from "@/components/admin/LocationPicker";

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-3 py-2.5 font-body-md text-body-md text-deep-ink focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

const SURFACES = ["hard", "wood", "synthetic", "concrete", "acrylic"];

const EMPTY = {
  name: "",
  city: "Cebu City",
  address: "",
  pricePerHour: 300,
  lat: 10.3157,
  lng: 123.8854,
  isIndoor: true,
  surfaceType: "hard",
  amenities: "",
  isBookable: true,
};

export function CourtsAdminList({ initial }: { initial: CourtDTO[] }) {
  const router = useRouter();
  const [courts, setCourts] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const q = query.trim().toLowerCase();
  const visible = q
    ? courts.filter((c) =>
        [c.name, c.city, c.address].some((v) => v?.toLowerCase().includes(q))
      )
    : courts;

  async function toggle(court: CourtDTO, field: "isActive" | "isBookable") {
    const next = !court[field];
    try {
      await axios.patch(`/api/courts/${court._id}`, { [field]: next });
      setCourts((cs) => cs.map((c) => (c._id === court._id ? { ...c, [field]: next } : c)));
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post("/api/courts", {
        name: form.name,
        city: form.city,
        municipality: form.city,
        address: form.address,
        pricePerHour: Number(form.pricePerHour),
        coordinates: { lat: Number(form.lat), lng: Number(form.lng) },
        isIndoor: form.isIndoor,
        surfaceType: form.surfaceType,
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        isBookable: form.isBookable,
      });
      toast.success("Court created.");
      setForm(EMPTY);
      setShowForm(false);
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not create court.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
        <div className="flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-4 py-2.5 flex-1 sm:max-w-sm">
          <Icon name="search" className="text-on-surface-variant" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courts by name, city, or address…"
            className="w-full bg-transparent border-none focus:ring-0 outline-none font-body-md text-body-md"
          />
          {query && (
            <button onClick={() => setQuery("")} aria-label="Clear search" className="text-on-surface-variant hover:text-deep-ink">
              <Icon name="close" className="text-base" />
            </button>
          )}
        </div>
        <button
          onClick={() => setShowForm((s) => !s)}
          className="font-button-text text-button-text uppercase rounded-full px-5 py-3 bg-pickle-volt shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors flex items-center justify-center gap-2 flex-shrink-0"
        >
          <Icon name={showForm ? "close" : "add"} /> {showForm ? "Cancel" : "New Court"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={create} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <Labeled label="Name">
            <input className={input} required value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Labeled>
          <Labeled label="City">
            <input className={input} required value={form.city} onChange={(e) => set("city", e.target.value)} />
          </Labeled>
          <Labeled label="Address">
            <input className={input} required value={form.address} onChange={(e) => set("address", e.target.value)} />
          </Labeled>
          <Labeled label="Price / hour (₱)">
            <input type="number" className={input} value={form.pricePerHour} onChange={(e) => set("pricePerHour", e.target.value)} />
          </Labeled>
          {/* The pin spans both columns — a map is far easier to get right than
              two decimal fields, and it's the same picker as the court profile. */}
          <div className="md:col-span-2">
            <span className="block font-label-bold text-label-bold uppercase text-deep-ink mb-1">Map Location</span>
            <LocationPicker
              value={{ lat: Number(form.lat), lng: Number(form.lng) }}
              onChange={(c) => setForm((f) => ({ ...f, lat: c.lat, lng: c.lng }))}
              address={[form.address, form.city].filter(Boolean).join(", ")}
            />
          </div>
          <Labeled label="Indoor / Outdoor">
            <select className={input} value={form.isIndoor ? "indoor" : "outdoor"} onChange={(e) => set("isIndoor", e.target.value === "indoor")}>
              <option value="indoor">Indoor</option>
              <option value="outdoor">Outdoor</option>
            </select>
          </Labeled>
          <Labeled label="Surface Type">
            <select className={input} value={form.surfaceType} onChange={(e) => set("surfaceType", e.target.value)}>
              {SURFACES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Bookable online">
            <select className={input} value={form.isBookable ? "yes" : "no"} onChange={(e) => set("isBookable", e.target.value === "yes")}>
              <option value="yes">Yes — accepts bookings</option>
              <option value="no">No — discovery only</option>
            </select>
          </Labeled>
          <div className="md:col-span-2">
            <Labeled label="Amenities (comma-separated)">
              <input className={input} value={form.amenities} onChange={(e) => set("amenities", e.target.value)} placeholder="Parking, Air-conditioned, Paddle Rental" />
            </Labeled>
          </div>
          <div className="md:col-span-2 flex items-center justify-between gap-3">
            <p className="font-body-md text-xs text-on-surface-variant">
              Creates a first court (unit) with this type/price. Add more courts &amp; payment QR codes via Edit.
            </p>
            <button
              type="submit"
              disabled={busy}
              className="bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-3 px-6 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors disabled:opacity-50 flex-shrink-0 inline-flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Spinner /> Creating…
                </>
              ) : (
                "Create Court"
              )}
            </button>
          </div>
        </form>
      )}

      <p className="font-label-bold text-label-bold uppercase text-on-surface-variant">
        {visible.length} {visible.length === 1 ? "court" : "courts"}
        {q && ` matching “${query}”`}
      </p>

      <div className="border border-outline-variant rounded-2xl overflow-hidden overflow-x-auto shadow-hard">
        <table className="w-full border-collapse min-w-[720px]">
          <thead className="bg-deep-ink-fixed text-white">
            <tr>
              {["Court", "City", "Price", "Discovered", "Active", "Actions"].map((h) => (
                <th key={h} className="p-3 text-left font-label-bold text-label-bold uppercase border-r border-white/10">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center font-body-md text-on-surface-variant">
                  No courts match &ldquo;{query}&rdquo;.
                </td>
              </tr>
            )}
            {visible.map((c) => (
              <tr key={c._id} className="border-t border-outline-variant font-body-md text-body-md">
                <td className="p-3 font-bold">{c.name}</td>
                <td className="p-3">{c.city}</td>
                <td className="p-3">{peso(c.pricePerHour)}</td>
                <td className="p-3">
                  <button
                    onClick={() => toggle(c, "isActive")}
                    title="Visible on the platform"
                    className={`font-label-bold text-[10px] uppercase rounded-full px-2.5 py-1 ${c.isActive ? "bg-court-green-fixed text-white" : "bg-surface-variant text-deep-ink"}`}
                  >
                    {c.isActive ? "Discovered" : "Hidden"}
                  </button>
                </td>
                <td className="p-3">
                  <button
                    onClick={() => toggle(c, "isBookable")}
                    title="Accepting online bookings"
                    className={`font-label-bold text-[10px] uppercase rounded-full px-2.5 py-1 ${c.isBookable ? "bg-pickle-volt text-deep-ink-fixed" : "bg-surface-variant text-on-surface-variant"}`}
                  >
                    {c.isBookable ? "Active" : "Discovery"}
                  </button>
                </td>
                <td className="p-3">
                  <div className="flex gap-3">
                    <Link href={`/admin/courts/${c._id}`} className="text-deep-ink underline font-label-bold text-label-bold uppercase">
                      Edit
                    </Link>
                    <Link href={`/courts/${c.slug}`} className="text-court-green underline font-label-bold text-label-bold uppercase">
                      View
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}
