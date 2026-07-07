"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { CourtUnitDTO, SurfaceType } from "@/types";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";

type Defaults = { surfaceType: SurfaceType; isIndoor: boolean; pricePerHour: number };

const SURFACES = ["hard", "wood", "synthetic", "concrete", "acrylic"] as const;
const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-3 py-2.5 font-body-md text-body-md text-deep-ink focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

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

export function UnitsManager({
  courtId,
  initial,
  defaults,
}: {
  courtId: string;
  initial: CourtUnitDTO[];
  defaults: Defaults;
}) {
  const router = useRouter();
  const [units, setUnits] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(
    Object.fromEntries(initial.map((u) => [u._id, toDraft(u)]))
  );
  const [adding, setAdding] = useState(false);
  const [count, setCount] = useState(initial.length || 1);
  const [generating, setGenerating] = useState(false);
  const [newUnit, setNewUnit] = useState<Draft>({
    label: `Court ${initial.length + 1}`,
    surfaceType: defaults.surfaceType,
    isIndoor: defaults.isIndoor,
    day: defaults.pricePerHour,
    night: defaults.pricePerHour,
    nightStart: 18,
  });

  // Reflect server-side changes (e.g. after navigation / refresh) in the list.
  useEffect(() => {
    setUnits(initial);
    setDrafts(Object.fromEntries(initial.map((u) => [u._id, toDraft(u)])));
    setCount(initial.length || 1);
  }, [initial]);

  const setField = (id: string, k: keyof Draft, v: any) =>
    setDrafts((d) => ({ ...d, [id]: { ...d[id], [k]: v } }));

  /** Add the created unit to the visible list + its editable draft. */
  function appendUnit(unit: CourtUnitDTO) {
    setUnits((u) => [...u, unit]);
    setDrafts((d) => ({ ...d, [unit._id]: toDraft(unit) }));
  }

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
    if (!confirm(`Remove ${label}? It will stop being offered for booking.`)) return;
    try {
      await axios.delete(`/api/units/${id}`);
      setUnits((u) => u.filter((x) => x._id !== id));
      setCount((c) => Math.max(1, c - 1));
      toast.success("Court removed.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Delete failed.");
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const { data } = await axios.post("/api/units", { courtId, ...payload(newUnit) });
      appendUnit(data.unit);
      toast.success("Court added.");
      setAdding(false);
      setNewUnit({ ...newUnit, label: `Court ${units.length + 2}` });
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not add court.");
    }
  }

  /** Create empty courts until the venue has `target` of them. */
  async function generate() {
    const target = Math.max(1, Math.min(Number(count) || 1, 30));
    if (target <= units.length) {
      toast.error(`Already ${units.length} court${units.length > 1 ? "s" : ""}. Remove some below to reduce.`);
      return;
    }
    setGenerating(true);
    try {
      for (let i = units.length; i < target; i++) {
        const { data } = await axios.post("/api/units", {
          courtId,
          label: `Court ${i + 1}`,
          surfaceType: defaults.surfaceType,
          isIndoor: defaults.isIndoor,
          pricing: { day: defaults.pricePerHour, night: defaults.pricePerHour, nightStart: 18 },
        });
        appendUnit(data.unit);
      }
      toast.success(`Now ${target} courts.`);
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not generate courts.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 space-y-5">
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

      {/* Quick generate: type a number to auto-create that many empty courts. */}
      <div className="flex flex-wrap items-end gap-3 border border-outline-variant rounded-xl bg-surface-container-low p-4">
        <Labeled label="Number of courts">
          <input
            type="number"
            min={1}
            max={30}
            className={`${input} w-28`}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </Labeled>
        <button
          onClick={generate}
          disabled={generating}
          className="bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-2.5 px-5 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors disabled:opacity-50 flex items-center gap-1"
        >
          {generating ? <Spinner /> : <Icon name="auto_awesome" className="text-sm" />} {generating ? "Creating…" : "Generate courts"}
        </button>
        <p className="font-body-md text-xs text-on-surface-variant flex-1 min-w-[180px]">
          Creates empty courts (using this venue&apos;s default type/price) until you have this many.
          Currently {units.length}. Edit each below.
        </p>
      </div>

      {adding && (
        <form onSubmit={create} className="border border-court-green rounded-xl p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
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
            <button type="submit" className="bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-2.5 px-5 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors">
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
            <div key={u._id} className="border border-outline-variant rounded-2xl p-4 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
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
                <button onClick={() => save(u._id)} className="bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-2.5 px-5 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors flex items-center gap-1">
                  <Icon name="save" className="text-sm" /> Save
                </button>
                <button onClick={() => remove(u._id, u.label)} className="rounded-full border border-error text-error font-button-text text-button-text uppercase py-2.5 px-4 hover:bg-error hover:text-white transition-colors">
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
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-1">{label}</label>
      {children}
    </div>
  );
}
