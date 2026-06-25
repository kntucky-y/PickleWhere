"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";

type Staff = {
  _id: string;
  name: string;
  email: string;
  role: "OWNER" | "STAFF";
  isActive: boolean;
};

export function StaffManager({ currentUserId }: { currentUserId: string }) {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "STAFF" });
  const [adding, setAdding] = useState(false);

  async function load() {
    const { data } = await axios.get("/api/staff");
    setStaff(data.staff);
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      await axios.post("/api/staff", form);
      toast.success("Account created.");
      setForm({ name: "", email: "", password: "", role: "STAFF" });
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not create account.");
    } finally {
      setAdding(false);
    }
  }

  async function toggleActive(s: Staff) {
    await axios.patch(`/api/staff/${s._id}`, { isActive: !s.isActive });
    setStaff((list) => list.map((x) => (x._id === s._id ? { ...x, isActive: !x.isActive } : x)));
  }

  async function remove(s: Staff) {
    if (!confirm(`Remove ${s.name}?`)) return;
    try {
      await axios.delete(`/api/staff/${s._id}`);
      setStaff((list) => list.filter((x) => x._id !== s._id));
      toast.success("Account removed.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not remove.");
    }
  }

  const inputCls = "w-full border-2 border-deep-ink bg-white px-3 py-2 font-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter items-start">
      <section className="lg:col-span-7 flex flex-col gap-3">
        <h2 className="font-headline-md text-headline-md uppercase border-b-4 border-deep-ink pb-2">Accounts</h2>
        {loading ? (
          <p className="font-body-md py-6 text-center">Loading…</p>
        ) : (
          staff.map((s) => (
            <div key={s._id} className="bg-surface border-2 border-deep-ink p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-headline-md text-[18px] uppercase">{s.name}</div>
                <div className="font-body-md text-sm text-on-surface-variant">{s.email}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`font-label-bold text-[10px] uppercase px-2 py-1 border border-deep-ink ${s.role === "OWNER" ? "bg-court-green text-white" : "bg-surface-variant"}`}>
                  {s.role}
                </span>
                <span className={`font-label-bold text-[10px] uppercase px-2 py-1 border border-deep-ink ${s.isActive ? "bg-pickle-volt" : "bg-surface-container-high text-outline"}`}>
                  {s.isActive ? "Active" : "Disabled"}
                </span>
                {s._id !== currentUserId && (
                  <>
                    <button onClick={() => toggleActive(s)} title="Toggle active" className="p-1 border border-deep-ink hover:bg-surface-container">
                      <Icon name={s.isActive ? "toggle_on" : "toggle_off"} className="text-base" />
                    </button>
                    <button onClick={() => remove(s)} title="Remove" className="p-1 border border-error text-error hover:bg-error hover:text-white">
                      <Icon name="delete" className="text-base" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="lg:col-span-5 bg-surface border-2 border-deep-ink p-6">
        <h2 className="font-headline-md text-headline-md uppercase mb-4">Add Account</h2>
        <form onSubmit={add} className="space-y-4">
          <input className={inputCls} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className={inputCls} type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input className={inputCls} type="password" placeholder="Temporary password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="STAFF">Staff</option>
            <option value="OWNER">Owner</option>
          </select>
          <button
            type="submit"
            disabled={adding}
            className="w-full bg-pickle-volt text-deep-ink border-2 border-deep-ink font-button-text text-button-text uppercase py-3 shadow-hard hover:bg-court-green hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {adding ? "Adding…" : "Create Account"} <Icon name="person_add" />
          </button>
        </form>
      </section>
    </div>
  );
}
