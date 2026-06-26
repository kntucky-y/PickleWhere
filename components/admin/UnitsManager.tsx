"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { CourtUnitDTO } from "@/types";
import { Icon } from "@/components/shared/Icon";

const SURFACES = ["hard", "wood", "synthetic", "concrete", "acrylic"] as const;
const input =
  "w-full border-2 border-deep-ink bg-white px-3 py-2 font-body-md text-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

type Draft = {
  label: string;
  surfaceType: string;
  isIndoor: boolean;
  day: number;
  night: number;
  nightStart: number;
};

function toDraft(u: CourtUnitDTO): Draft {
  return {
    label: u.label,
    surfaceType: u.surfaceType,
    isIndoor: u.isIndoor,
    day: u.pricing.day,
    night: u.pricing.night,
    nightStart: u.pricing.nightStart,
  };
}

function payload(d: Draft) {
  return {
    label: d.label,
    surfaceType: d.surfaceType,
    isIndoor: d.isIndoor,
    pricing: { day: Number(d.day), night: Number(d.night), nightStart: Number(d.nightStart) },
  };
}

export function UnitsManager({ courtId, initial }: { courtId: string; initial: CourtUnitDTO[] }) {
  const router = useRouter();
  const [units, setUnits] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(
    Object.fromEntries(initial.map((u) => [u._id, toDraft(u)]))
  );
  const [adding, setAdding] = useState(false);
  const [newUnit, setNewUnit] = useState<Draft>({
    label: `Court ${initial.length + 1}`,
    surfaceType: "hard",
    isIndoor: true,
    day: 400,
    night: 400,
    nightStart: 18,
  });

  const setField = (id: string, k: keyof Draft, v: any) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [k]: v } }));

  async function save(id: string) {
    try {
      await axios.patch(`/api/units/${id}`, payload(drafts[id]));
      toast.success("Court saved.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Save failed.");
    }
  }

  async function remove(id: string, label: string) {
    if (!confirm(`Remove ${label}? Its open slots will be deleted.`)) return;
    try {
      await axios.delete(`/api/units/${id}`);
      setUnits((u) => u.filter((x) => x._id !== id));
      toast.success("Court removed.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Delete failed.");
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      await axios.post("/api/units", { courtId, ...payload(newUnit) });
      toast.success("Court added.");
      setAdding(false);
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not add court.");
    }
  }

  return (
    <section className="bg-surface border-2 border-deep-ink p-6 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-md text-headline-md uppercase">Individual Courts</h2>
        <button
          onClick={() => setAdding((s) => !s)}
          className="font-label-bold text-label-bold uppercase text-court-green flex items-center gap-1 hover:underline"
        >
          <Icon name={adding ? "close" : "add"} className="text-base" /> {adding ? "Cancel" : "Add court"}
        </button>
      </div>
      <p className="font-body-md text-sm text-on-surface-variant">
        Each court can have its own type and day/night pricing. Set night rate equal to day rate for flat pricing.
      </p>

      {adding && (
        <form onSubmit={create} className="border-2 border-court-green p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
          <Labeled label="Label">
            <input className={input} required value={newUnit.label} onChange={(e) => setNewUnit({ ...newUnit, label: e.target.value })} />
          </Labeled>
          <Labeled label="Type">
            <select className={input} value={newUnit.isIndoor ? "indoor" : "outdoor"} onChange={(e) => setNewUnit({ ...newUnit, isIndoor: e.target.value === "indoor" })}>
              <option value="indoor">Indoor</option>
              <option value="outdoor">Outdoor</option>
            </select>
          </Labeled>
          <Labeled label="Surface">
            <select className={input} value={newUnit.surfaceType} onChange={(e) => setNewUnit({ ...newUnit, surfaceType: e.target.value })}>
              {SURFACES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Labeled>
          <Labeled label="Day rate (₱)">
            <input type="number" className={input} value={newUnit.day} onChange={(e) => setNewUnit({ ...newUnit, day: Number(e.target.value) })} />
          </Labeled>
          <Labeled label="Night rate (₱)">
            <input type="number" className={input} value={newUnit.night} onChange={(e) => setNewUnit({ ...newUnit, night: Number(e.target.value) })} />
          </Labeled>
          <Labeled label="Night starts (hour)">
            <input type="number" min={0} max={23} className={input} value={newUnit.nightStart} onChange={(e) => setNewUnit({ ...newUnit, nightStart: Number(e.target.value) })} />
          </Labeled>
          <div className="col-span-2 md:col-span-3">
            <button type="submit" className="bg-court-green text-white border-2 border-deep-ink font-button-text text-button-text uppercase py-2 px-5 hover:bg-pickle-volt hover:text-deep-ink transition-colors">
              Add Court
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {units.map((u) => {
          const d = drafts[u._id];
          if (!d) return null;
          return (
            <div key={u._id} className="border-2 border-deep-ink p-4 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
              <Labeled label="Label">
                <input className={input} value={d.label} onChange={(e) => setField(u._id, "label", e.target.value)} />
              </Labeled>
              <Labeled label="Type">
                <select className={input} value={d.isIndoor ? "indoor" : "outdoor"} onChange={(e) => setField(u._id, "isIndoor", e.target.value === "indoor")}>
                  <option value="indoor">Indoor</option>
                  <option value="outdoor">Outdoor</option>
                </select>
              </Labeled>
              <Labeled label="Surface">
                <select className={input} value={d.surfaceType} onChange={(e) => setField(u._id, "surfaceType", e.target.value)}>
                  {SURFACES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Labeled>
              <Labeled label="Day ₱">
                <input type="number" className={input} value={d.day} onChange={(e) => setField(u._id, "day", Number(e.target.value))} />
              </Labeled>
              <Labeled label="Night ₱">
                <input type="number" className={input} value={d.night} onChange={(e) => setField(u._id, "night", Number(e.target.value))} />
              </Labeled>
              <Labeled label="Night @">
                <input type="number" min={0} max={23} className={input} value={d.nightStart} onChange={(e) => setField(u._id, "nightStart", Number(e.target.value))} />
              </Labeled>
              <div className="col-span-2 md:col-span-6 flex gap-2">
                <button onClick={() => save(u._id)} className="bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-2 px-5 hover:bg-court-green hover:text-white transition-colors flex items-center gap-1">
                  <Icon name="save" className="text-sm" /> Save
                </button>
                <button onClick={() => remove(u._id, u.label)} className="border-2 border-error text-error font-button-text text-button-text uppercase py-2 px-4 hover:bg-error hover:text-white transition-colors">
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-on-surface-variant uppercase mb-1">{label}</label>
      {children}
    </div>
  );
}
