"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn("admin", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) {
      toast.error("Invalid email or password.");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-court-green px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="block text-center font-display-lg text-display-lg text-pickle-volt uppercase tracking-tighter mb-8 leading-none">
          PickleWhere
        </Link>
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
          <div className="bg-pickle-volt p-6 flex items-center gap-3">
            <Icon name="shield_person" className="text-3xl text-deep-ink" fill />
            <div>
              <h1 className="font-headline-md text-headline-md text-deep-ink uppercase leading-none">Operator Login</h1>
              <p className="font-label-bold text-label-bold text-deep-ink uppercase mt-1">Court Manager Portal</p>
            </div>
          </div>
          <form onSubmit={onSubmit} className="p-6 md:p-8 space-y-5">
            <div>
              <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="owner@yourcourt.ph"
                className="w-full rounded-lg border border-outline bg-white px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full rounded-lg border border-outline bg-white px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-pickle-volt text-deep-ink rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-court-green hover:text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? "Signing in…" : "Sign In"}
              <Icon name="arrow_forward" />
            </button>
            <Link
              href="/forgot?type=admin"
              className="block text-center font-label-bold text-label-bold uppercase text-court-green hover:underline"
            >
              Forgot password?
            </Link>
          </form>
          <div className="border-t border-outline-variant bg-surface-container px-6 py-3 text-center">
            <p className="font-body-md text-sm text-on-surface-variant">
              Court owner?{" "}
              <Link href="/partner" className="text-court-green font-bold underline">
                List your court
              </Link>
            </p>
          </div>
        </div>
        <Link href="/" className="block text-center mt-6 font-label-bold text-label-bold text-pickle-volt uppercase hover:underline">
          ← Back to PickleWhere
        </Link>
      </div>
    </main>
  );
}
