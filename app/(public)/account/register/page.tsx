"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { isValidPhMobile } from "@/lib/validation";

export default function PlayerRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirm) return toast.error("Passwords don't match.");
    if (form.password.length < 8) return toast.error("Password must be at least 8 characters.");
    if (form.phone && !isValidPhMobile(form.phone)) {
      return toast.error("Enter a valid PH mobile number (e.g. 09171234567).");
    }
    setLoading(true);
    try {
      await axios.post("/api/players", form);
      // Sign in immediately after registering.
      const res = await signIn("player", { email: form.email, password: form.password, redirect: false });
      if (res?.error) {
        toast.success("Account created — please log in.");
        router.push("/account/login");
        return;
      }
      toast.success("Welcome to PickleWhere!");
      router.push("/account");
      router.refresh();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not create account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex-grow flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
          <div className="bg-pickle-volt p-6 flex items-center gap-3">
            <Icon name="person_add" className="text-3xl text-deep-ink-fixed" fill />
            <div>
              <h1 className="font-headline-md text-headline-md text-deep-ink-fixed uppercase leading-none">Create Account</h1>
              <p className="font-label-bold text-label-bold text-deep-ink-fixed uppercase mt-1">Optional · book faster</p>
            </div>
          </div>
          <form onSubmit={onSubmit} className="p-6 md:p-8 space-y-5">
            <Field label="Full Name">
              <input className={input} required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Juan Dela Cruz" />
            </Field>
            <Field label="Email">
              <input type="email" className={input} required value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="you@example.com" />
            </Field>
            <Field label="Mobile Number (optional)">
              <input className={input} inputMode="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0917 123 4567" />
            </Field>
            <Field label="Password">
              <PasswordInput value={form.password} onChange={(v) => set("password", v)} required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
            </Field>
            <Field label="Confirm Password">
              <PasswordInput value={form.confirm} onChange={(v) => set("confirm", v)} required minLength={6} autoComplete="new-password" placeholder="Re-enter password" />
            </Field>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Spinner /> Creating…
                </>
              ) : (
                <>
                  Create Account <Icon name="arrow_forward" />
                </>
              )}
            </button>
          </form>
          <div className="border-t border-outline-variant bg-surface-container px-6 py-4 text-center">
            <p className="font-body-md text-sm text-on-surface-variant">
              Already have an account?{" "}
              <Link href="/account/login" className="text-court-green font-bold underline">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}
