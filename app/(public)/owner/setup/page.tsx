"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { Loader } from "@/components/shared/Loader";

type TokenInfo = { valid: boolean; email?: string; contactName?: string; venueName?: string; courtName?: string };

function SetupInner() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setInfo({ valid: false });
      return;
    }
    axios
      .get(`/api/owners/setup?token=${encodeURIComponent(token)}`)
      .then(({ data }) => {
        setInfo(data);
        if (data.valid) setName(data.contactName ?? "");
      })
      .catch(() => setInfo({ valid: false }));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return toast.error("Passwords don't match.");
    if (password.length < 6) return toast.error("Password must be at least 6 characters.");
    setSubmitting(true);
    try {
      await axios.post("/api/owners/setup", { token, name, password });
      toast.success("Account created! Please sign in.");
      router.push("/admin/login");
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? "Could not complete setup.");
      setSubmitting(false);
    }
  }

  if (info === null) {
    return <Loader label="Checking your invite" className="min-h-[50vh]" />;
  }

  if (!info.valid) {
    return (
      <div className="w-full max-w-md text-center">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg p-8">
          <Icon name="link_off" className="text-5xl text-error mb-3" />
          <h1 className="font-headline-md text-headline-md uppercase mb-2">Invalid or used link</h1>
          <p className="font-body-md text-on-surface-variant mb-6">
            This setup link is invalid, has expired, or has already been used. Ask the PickleWhere
            team to resend your invite.
          </p>
          <Link href="/" className="font-button-text text-button-text uppercase rounded-full border border-deep-ink px-6 py-3 inline-block hover:bg-surface-container transition-colors">
            Back to PickleWhere
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
        <div className="bg-pickle-volt p-6 flex items-center gap-3">
          <Icon name="verified_user" className="text-3xl text-deep-ink-fixed" fill />
          <div>
            <h1 className="font-headline-md text-headline-md text-deep-ink-fixed uppercase leading-none">Set Up Your Account</h1>
            <p className="font-label-bold text-label-bold text-deep-ink-fixed uppercase mt-1">{info.venueName}</p>
          </div>
        </div>
        <form onSubmit={submit} className="p-6 md:p-8 space-y-5">
          <div className="bg-surface-container border border-outline-variant rounded-lg p-3">
            <p className="font-label-bold text-label-bold uppercase text-on-surface-variant">Court Assigned</p>
            <p className="font-headline-md text-[18px] uppercase">{info.courtName}</p>
          </div>
          <Labeled label="Email (your login)">
            <input value={info.email ?? ""} disabled className={`${input} bg-surface-container-low text-on-surface-variant`} />
          </Labeled>
          <Labeled label="Your Name">
            <input value={name} onChange={(e) => setName(e.target.value)} required className={input} />
          </Labeled>
          <Labeled label="Create Password">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} placeholder="At least 6 characters" className={input} />
          </Labeled>
          <Labeled label="Confirm Password">
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required className={input} />
          </Labeled>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <Spinner /> Creating…
              </>
            ) : (
              <>
                Create My Account <Icon name="arrow_forward" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

const input =
  "w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors";

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">{label}</label>
      {children}
    </div>
  );
}

export default function OwnerSetupPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-court-green-fixed px-4 py-12">
      <Suspense fallback={<div className="p-12 text-center font-body-md text-white">Loading…</div>}>
        <SetupInner />
      </Suspense>
    </main>
  );
}
