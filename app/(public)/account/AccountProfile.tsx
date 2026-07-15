"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Field, inputClass } from "@/components/shared/ui/Field";
import { Spinner } from "@/components/shared/ui/Spinner";
import { isValidPhMobile } from "@/lib/validation";

/**
 * Self-service profile. Registration makes the phone optional, so this is where
 * an account fills it in later — it's what the booking form prefills from.
 */
export function AccountProfile({
  email,
  initialName,
  initialPhone,
}: {
  email: string;
  initialName: string;
  initialPhone: string;
}) {
  const router = useRouter();
  const { update } = useSession();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [saving, setSaving] = useState(false);

  // Match the owner-side pattern: only offer Save once something changed.
  const dirty = name !== initialName || phone !== initialPhone;

  async function save() {
    if (name.trim().length < 2) return toast.error("Enter your full name.");
    if (phone && !isValidPhMobile(phone)) {
      return toast.error("Enter a valid PH mobile number (e.g. 09171234567).");
    }
    setSaving(true);
    try {
      await axios.patch("/api/players", { name: name.trim(), phone: phone.trim() || undefined });
      // Refresh the session so booking autofill picks this up immediately.
      await update({ name: name.trim(), phone: phone.trim() });
      toast.success("Profile saved.");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard p-5 md:p-6 mb-8">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="font-headline-md text-headline-md uppercase text-deep-ink flex items-center gap-2">
          <Icon name="person" className="text-court-green" /> Profile
        </h2>
        {dirty && (
          <button
            onClick={save}
            disabled={saving}
            className="bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-2 px-4 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors disabled:opacity-50 inline-flex items-center gap-2"
          >
            {saving ? <Spinner /> : <Icon name="save" className="text-sm" />}
            {saving ? "Saving…" : "Save Changes"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Full Name">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Mobile Number">
          <input
            className={inputClass}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09171234567"
            inputMode="tel"
          />
        </Field>
      </div>

      <p className="font-body-md text-sm text-on-surface-variant mt-4">
        {initialPhone
          ? "Used to prefill your bookings so you don't retype it."
          : "Add your mobile number once and we'll prefill it on every booking."}
      </p>
      <p className="font-body-md text-xs text-on-surface-variant/70 mt-1">
        Signed in as {email} — contact us to change your email.
      </p>
    </section>
  );
}
