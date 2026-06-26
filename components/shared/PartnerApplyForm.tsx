"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "./Icon";

const input =
  "w-full border-2 border-deep-ink bg-white px-4 py-2 font-body-md text-body-md focus:border-pickle-volt focus:ring-0 rounded-none";

export function PartnerApplyForm() {
  const [form, setForm] = useState({
    venueName: "",
    contactName: "",
    email: "",
    phone: "",
    city: "Cebu City",
    address: "",
    numberOfCourts: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await axios.post("/api/applications", {
        ...form,
        numberOfCourts: form.numberOfCourts ? Number(form.numberOfCourts) : undefined,
      });
      setDone(true);
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="bg-surface border-2 border-deep-ink shadow-hard p-8 text-center">
        <div className="w-16 h-16 bg-pickle-volt border-2 border-deep-ink flex items-center justify-center mx-auto mb-4">
          <Icon name="check_circle" className="text-3xl text-deep-ink" fill />
        </div>
        <h2 className="font-headline-md text-headline-md uppercase text-deep-ink mb-2">Application received</h2>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Thanks! Our team will review your details and reach out to <strong>{form.email}</strong> shortly
          to get {form.venueName} set up.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="bg-surface border-2 border-deep-ink shadow-hard p-6 md:p-8 space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Venue / Court Name">
          <input className={input} required value={form.venueName} onChange={(e) => set("venueName", e.target.value)} placeholder="e.g. Smash Arena Cebu" />
        </Field>
        <Field label="Your Name">
          <input className={input} required value={form.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Full name" />
        </Field>
        <Field label="Email">
          <input type="email" className={input} required value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" />
        </Field>
        <Field label="Mobile Number">
          <input className={input} required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0917 123 4567" />
        </Field>
        <Field label="City">
          <input className={input} required value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Cebu City" />
        </Field>
        <Field label="Number of Courts (optional)">
          <input type="number" min={1} className={input} value={form.numberOfCourts} onChange={(e) => set("numberOfCourts", e.target.value)} placeholder="e.g. 3" />
        </Field>
      </div>
      <Field label="Address (optional)">
        <input className={input} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, barangay" />
      </Field>
      <Field label="Anything else? (optional)">
        <textarea rows={4} className={input} value={form.message} onChange={(e) => set("message", e.target.value)} placeholder="Tell us about your courts, hours, or pricing." />
      </Field>
      <button
        type="submit"
        disabled={submitting}
        className="w-full bg-court-green text-white border-2 border-deep-ink font-button-text text-button-text uppercase py-4 shadow-hard hover:bg-pickle-volt hover:text-deep-ink transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {submitting ? "Submitting…" : "Submit Application"}
        <Icon name="arrow_forward" />
      </button>
      <p className="text-center font-body-md text-sm text-on-surface-variant">
        No commitment — we&apos;ll reach out to discuss next steps.
      </p>
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}
