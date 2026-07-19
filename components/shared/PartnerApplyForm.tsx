"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { Icon } from "./Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { toUploadDataUri, PDF_MAX_BYTES } from "@/lib/imageUpload";
import { isValidPhMobile } from "@/lib/validation";

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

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
  // `id` is the private Cloudinary id submitted with the application; `preview` is
  // the local data URI — the uploaded file is no longer readable by URL, and the
  // applicant already has it in the browser, so there's nothing to fetch back.
  const [documents, setDocuments] = useState<
    { name: string; id: string; preview: string; isImage: boolean }[]
  >([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Prefill the applicant's own details when signed in (still editable). Depend
  // on the primitives, not the session object — that's a fresh reference each
  // render — and only fill blanks so we never clobber what they've typed.
  const { data: session } = useSession();
  const prefillName = session?.user?.name ?? "";
  const prefillEmail = session?.user?.email ?? "";
  const prefillPhone = session?.user?.phone ?? "";
  useEffect(() => {
    if (!prefillName && !prefillEmail && !prefillPhone) return;
    setForm((prev) => ({
      ...prev,
      contactName: prev.contactName || prefillName,
      email: prev.email || prefillEmail,
      phone: prev.phone || prefillPhone,
    }));
  }, [prefillName, prefillEmail, prefillPhone]);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const room = 3 - documents.length;
    if (room <= 0) return toast.error("Up to 3 documents.");
    setUploading(true);
    try {
      for (const file of files.slice(0, room)) {
        const isPdf = file.type === "application/pdf";
        const isImage = file.type.startsWith("image/");
        if (!isPdf && !isImage) {
          toast.error(`${file.name}: only images or PDF.`);
          continue;
        }
        // PDFs can't be compressed; keep them under Vercel's body limit.
        if (isPdf && file.size > PDF_MAX_BYTES) {
          toast.error(`${file.name} is too large (PDF max ~3MB). Upload a photo instead.`);
          continue;
        }
        // Images are downscaled/compressed client-side so big phone photos fit.
        const dataUri = await toUploadDataUri(file);
        const { data } = await axios.post("/api/applications/upload", { file: dataUri });
        setDocuments((d) => [...d, { name: file.name, id: data.id, preview: dataUri, isImage }]);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPhMobile(form.phone)) {
      return toast.error("Enter a valid PH mobile number (e.g. 09171234567).");
    }
    if (documents.length === 0) return toast.error("Please attach at least one proof document.");
    setSubmitting(true);
    try {
      await axios.post("/api/applications", {
        ...form,
        numberOfCourts: form.numberOfCourts ? Number(form.numberOfCourts) : undefined,
        documents: documents.map((d) => d.id),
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
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-8 text-center">
        <div className="w-16 h-16 bg-pickle-volt rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Icon name="check_circle" className="text-3xl text-deep-ink-fixed" fill />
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
    <form onSubmit={onSubmit} className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 md:p-8 space-y-5">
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
          <input className={input} required inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0917 123 4567" />
        </Field>
        <Field label="City">
          <input className={input} required value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Cebu City" />
        </Field>
        <Field label="Number of Courts (optional)">
          <input type="number" min={1} className={input} value={form.numberOfCourts} onChange={(e) => set("numberOfCourts", e.target.value)} placeholder="e.g. 3" />
        </Field>
      </div>
      <Field label="Address">
        <input className={input} value={form.address} onChange={(e) => set("address", e.target.value)} placeholder="Street, barangay" required />
      </Field>
      <Field label="Anything else? (optional)">
        <textarea rows={4} className={input} value={form.message} onChange={(e) => set("message", e.target.value)} placeholder="Tell us about your courts, hours, or pricing." />
      </Field>

      {/* Proof of ownership — required. */}
      <Field label="Proof of Ownership (required)">
        <p className="font-body-md text-sm text-on-surface-variant mb-3 normal-case">
          Attach 1–3 documents to verify you own/manage the venue — e.g. business permit, valid ID,
          or a lease/land title. Photos are fine (auto-compressed); PDFs up to 3MB.
        </p>
        {documents.length > 0 && (
          <ul className="space-y-2 mb-3">
            {documents.map((d, i) => (
              <li key={i} className="flex items-center justify-between gap-2 border border-outline-variant rounded-lg bg-surface-container-lowest px-3 py-2">
                <span className="flex items-center gap-2 font-body-md text-sm min-w-0">
                  {d.isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={d.preview} alt={d.name} className="h-10 w-10 object-cover border-2 border-deep-ink flex-shrink-0" />
                  ) : (
                    <Icon name="description" className="text-2xl flex-shrink-0" />
                  )}
                  <span className="truncate">{d.name}</span>
                  <Icon name="check_circle" className="text-court-green text-base flex-shrink-0" fill />
                </span>
                <button type="button" onClick={() => setDocuments((x) => x.filter((_, j) => j !== i))} className="text-error flex-shrink-0" aria-label="Remove">
                  <Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {documents.length < 3 && (
          <label className="inline-flex items-center gap-2 rounded-lg border-2 border-dashed border-outline px-4 py-3 cursor-pointer hover:bg-surface-container transition-colors font-button-text text-button-text uppercase text-deep-ink">
            <Icon name="upload" />
            {uploading ? "Uploading…" : "Upload document"}
            <input type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={onFiles} disabled={uploading} />
          </label>
        )}
      </Field>

      <button
        type="submit"
        disabled={submitting || uploading || documents.length === 0}
        className="w-full bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {submitting ? (
          <>
            <Spinner /> Submitting…
          </>
        ) : (
          <>
            Submit Application <Icon name="arrow_forward" />
          </>
        )}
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
