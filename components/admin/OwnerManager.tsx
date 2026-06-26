"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { CourtDTO } from "@/types";
import { Icon } from "@/components/shared/Icon";

const input =
  "w-full border-2 border-deep-ink bg-white px-3 py-2 font-body-md text-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

type Owner = {
  _id: string;
  name: string;
  email: string;
  isActive: boolean;
  courtId?: { _id: string; name: string } | null;
};

export function OwnerManager({ initial, courts }: { initial: Owner[]; courts: CourtDTO[] }) {
  const router = useRouter();
  const [owners, setOwners] = useState(initial);
  const [form, setForm] = useState({ name: "", email: "", password: "", courtId: courts[0]?._id ?? "" });
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form, v: any) => setForm((f) => ({ ...f, [k]: v }));

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post("/api/owners", form);
      toast.success("Owner account created.");
      setForm({ name: "", email: "", password: "", courtId: courts[0]?._id ?? "" });
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not create owner.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(o: Owner) {
    try {
      await axios.patch(`/api/owners/${o._id}`, { isActive: !o.isActive });
      setOwners((os) => os.map((x) => (x._id === o._id ? { ...x, isActive: !o.isActive } : x)));
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Update failed.");
    }
  }

  async function remove(o: Owner) {
    if (!confirm(`Remove owner ${o.name}? This cannot be undone.`)) return;
    try {
      await axios.delete(`/api/owners/${o._id}`);
      setOwners((os) => os.filter((x) => x._id !== o._id));
      toast.success("Owner removed.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Delete failed.");
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter">
      {/* Create owner */}
      <form onSubmit={add} className="lg:col-span-5 bg-surface border-2 border-deep-ink p-6 space-y-4 h-fit">
        <h2 className="font-headline-md text-headline-md uppercase">Add Court Owner</h2>
        <Labeled label="Full Name">
          <input className={input} required value={form.name} onChange={(e) => set("name", e.target.value)} />
        </Labeled>
        <Labeled label="Email">
          <input type="email" className={input} required value={form.email} onChange={(e) => set("email", e.target.value)} />
        </Labeled>
        <Labeled label="Temporary Password">
          <input type="text" className={input} required minLength={6} value={form.password} onChange={(e) => set("password", e.target.value)} />
        </Labeled>
        <Labeled label="Claim / Assign Court">
          {courts.length === 0 ? (
            <p className="font-body-md text-sm text-on-surface-variant border-2 border-dashed border-outline p-3">
              No unclaimed courts. Add one under{" "}
              <a href="/admin/courts" className="text-court-green underline">Courts</a> first, then onboard its owner.
            </p>
          ) : (
            <select className={input} required value={form.courtId} onChange={(e) => set("courtId", e.target.value)}>
              {courts.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} · {c.isBookable ? "Bookable" : "Discovery"} ({c.city})
                </option>
              ))}
            </select>
          )}
          <p className="font-body-md text-xs text-on-surface-variant mt-2">
            Assigning links this owner to the existing listing. They get full access to it the
            moment they sign in — including any court that&apos;s currently discovery-only.
          </p>
        </Labeled>
        <button
          type="submit"
          disabled={busy || courts.length === 0}
          className="w-full bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-4 shadow-hard hover:bg-court-green hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {busy ? "Creating…" : "Create Owner"} <Icon name="person_add" />
        </button>
      </form>

      {/* Owners list */}
      <div className="lg:col-span-7 space-y-3">
        {owners.length === 0 ? (
          <p className="font-body-md text-on-surface-variant border-2 border-dashed border-outline p-6 text-center">
            No owners yet — create one to onboard a court.
          </p>
        ) : (
          owners.map((o) => (
            <div key={o._id} className="bg-surface border-2 border-deep-ink p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-headline-md text-[16px] uppercase">{o.name}</div>
                <div className="font-body-md text-sm text-on-surface-variant">{o.email}</div>
                <div className="font-label-bold text-label-bold text-court-green uppercase mt-1">
                  {o.courtId?.name ?? "No court linked"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => toggleActive(o)}
                  className={`font-label-bold text-[10px] uppercase px-2 py-1 border-2 border-deep-ink ${o.isActive ? "bg-court-green text-white" : "bg-surface-variant text-deep-ink"}`}
                >
                  {o.isActive ? "Active" : "Disabled"}
                </button>
                <button onClick={() => remove(o)} className="text-error" aria-label="Remove owner">
                  <Icon name="delete" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-on-surface-variant uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}
