"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

export function ForgotPasswordForm({
  userType,
  loginHref,
}: {
  userType: "player" | "admin";
  loginHref: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post("/api/auth/forgot", { email, userType });
      toast.success("Kindly check your email for your 6-digit reset code.");
      setStep("reset");
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return toast.error("Passwords don't match.");
    setBusy(true);
    try {
      await axios.post("/api/auth/reset", { email, userType, code, newPassword: password });
      toast.success("Password reset! Please sign in.");
      router.push(loginHref);
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not reset password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
        <div className="bg-pickle-volt p-6 flex items-center gap-3">
          <Icon name="lock_reset" className="text-3xl text-deep-ink-fixed" fill />
          <div>
            <h1 className="font-headline-md text-headline-md text-deep-ink-fixed uppercase leading-none">Reset Password</h1>
            <p className="font-label-bold text-label-bold text-deep-ink-fixed uppercase mt-1">
              {step === "request" ? "Step 1 · Get a code" : "Step 2 · Enter code"}
            </p>
          </div>
        </div>

        {step === "request" ? (
          <form onSubmit={requestCode} className="p-6 md:p-8 space-y-5">
            <p className="font-body-md text-sm text-on-surface-variant">
              Enter your account email and we&apos;ll send a 6-digit reset code.
            </p>
            <Labeled label="Email">
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={input} />
            </Labeled>
            <Submit busy={busy} label="Send Code" />
          </form>
        ) : (
          <form onSubmit={resetPassword} className="p-6 md:p-8 space-y-5">
            <p className="font-body-md text-sm text-on-surface-variant">
              We sent a code to <strong>{email}</strong>. Enter it with your new password.
            </p>
            <Labeled label="6-Digit Code">
              <input
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className={`${input} tracking-[0.4em] text-center font-bold`}
              />
            </Labeled>
            <Labeled label="New Password">
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className={input} />
            </Labeled>
            <Labeled label="Confirm Password">
              <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
            </Labeled>
            <Submit busy={busy} label="Reset Password" />
            <button type="button" onClick={() => setStep("request")} className="w-full font-label-bold text-label-bold uppercase text-on-surface-variant hover:text-court-green">
              ← Use a different email
            </button>
          </form>
        )}

        <div className="border-t border-outline-variant bg-surface-container px-6 py-4 text-center">
          <Link href={loginHref} className="font-body-md text-sm text-court-green font-bold underline">
            Back to sign in
          </Link>
        </div>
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

function Submit({ busy, label }: { busy: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
    >
      {busy ? (
        <>
          <Spinner /> Please wait…
        </>
      ) : (
        <>
          {label} <Icon name="arrow_forward" />
        </>
      )}
    </button>
  );
}
