"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { PaymentMethod, PaymentMethodType } from "@/types";
import { toUploadDataUri } from "@/lib/imageUpload";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-3 py-2.5 font-body-md text-body-md text-deep-ink focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

const TYPES: { value: PaymentMethodType; label: string }[] = [
  { value: "GCASH", label: "GCash" },
  { value: "QRPH", label: "QRPH" },
  { value: "INSTAPAY", label: "InstaPay" },
  { value: "MAYA", label: "Maya" },
];

export function PaymentMethodsEditor({ courtId, initial }: { courtId: string; initial: PaymentMethod[] }) {
  const [methods, setMethods] = useState<PaymentMethod[]>(initial ?? []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);

  // Only offer "Save" once something actually changed.
  const dirty = JSON.stringify(methods) !== JSON.stringify(initial ?? []);

  const update = (i: number, patch: Partial<PaymentMethod>) =>
    setMethods((m) => m.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
  const removeAt = (i: number) => setMethods((m) => m.filter((_, idx) => idx !== i));
  const add = () =>
    setMethods((m) => [...m, { type: "GCASH", accountName: "", accountNumber: "", qrUrl: "" }]);

  async function uploadQr(i: number, file: File) {
    setUploading(i);
    try {
      // Compress client-side so the base64 body stays under Vercel's 4.5MB limit.
      const image = await toUploadDataUri(file);
      const { data } = await axios.post("/api/upload", { image });
      update(i, { qrUrl: data.url });
      toast.success("QR code uploaded.");
    } catch {
      toast.error("Upload failed.");
    } finally {
      setUploading(null);
    }
  }

  async function save() {
    // Drop empty rows before saving.
    const clean = methods.filter((m) => m.qrUrl || m.accountNumber || m.accountName);
    setSaving(true);
    try {
      await axios.patch(`/api/courts/${courtId}`, { paymentMethods: clean });
      setMethods(clean);
      toast.success("Payment methods saved.");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-md text-headline-md uppercase">Payment Methods</h2>
        <button onClick={add} className="text-court-green font-label-bold text-label-bold underline uppercase flex items-center gap-1">
          <Icon name="add" className="text-base" /> Add Method
        </button>
      </div>
      <p className="font-body-md text-sm text-on-surface-variant">
        Add the options you accept (GCash, QRPH, InstaPay, Maya). Upload a QR image and/or enter
        account details — players see these at checkout.
      </p>

      {methods.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-6 text-center">
          <p className="font-body-md text-on-surface-variant">No payment methods yet. Add one above.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {methods.map((m, i) => (
            <div key={i} className="border border-outline-variant rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-3">
                <Labeled label="Type">
                  <select className={input} value={m.type} onChange={(e) => update(i, { type: e.target.value as PaymentMethodType })}>
                    {TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </Labeled>
                <Labeled label="Account Name">
                  <input className={input} value={m.accountName ?? ""} onChange={(e) => update(i, { accountName: e.target.value })} placeholder="e.g. Juan Dela Cruz" />
                </Labeled>
                <Labeled label="Account Number / Mobile">
                  <input className={input} value={m.accountNumber ?? ""} onChange={(e) => update(i, { accountNumber: e.target.value })} placeholder="0917 123 4567" />
                </Labeled>
              </div>

              <div className="md:col-span-2 flex items-start gap-4">
                <div className="w-32 h-32 rounded-xl border border-outline-variant bg-surface-container-low flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {m.qrUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.qrUrl} alt="QR code" className="w-full h-full object-contain" />
                  ) : (
                    <Icon name="qr_code_2" className="text-4xl text-on-surface-variant" />
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <label className="font-button-text text-button-text uppercase rounded-full border border-deep-ink px-4 py-2 hover:bg-pickle-volt transition-colors cursor-pointer inline-flex items-center gap-2 w-fit">
                    <Icon name="upload" className="text-base" />
                    {uploading === i ? "Uploading…" : m.qrUrl ? "Replace QR" : "Upload QR"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadQr(i, f);
                      }}
                    />
                  </label>
                  <button onClick={() => removeAt(i)} className="text-error font-label-bold text-label-bold uppercase flex items-center gap-1 w-fit">
                    <Icon name="delete" className="text-base" /> Remove method
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {dirty && (
        <button
          onClick={save}
          disabled={saving}
          className="w-full bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving ? (
            <>
              <Spinner /> Saving…
            </>
          ) : (
            <>
              Save Payment Methods <Icon name="save" />
            </>
          )}
        </button>
      )}
    </section>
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
