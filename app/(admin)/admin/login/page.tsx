"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { Navbar } from "@/components/shared/Navbar";
import { Footer } from "@/components/shared/Footer";

export default function AdminLoginPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Arriving from "Switch to Court Owner": the same account is already signed in
  // as a player, so prefill the email and they only need their password. Read
  // from the session, never a query param — an email doesn't belong in a URL.
  const sessionEmail = session?.user?.email;
  const sessionRole = session?.user?.role;
  const switching = session?.user?.userType === "player" && (sessionRole === "OWNER" || sessionRole === "ADMIN");
  useEffect(() => {
    if (switching && sessionEmail) setEmail((e) => e || sessionEmail);
  }, [switching, sessionEmail]);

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
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-grow flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
            <div className="bg-pickle-volt p-6 flex items-center gap-3">
              <Icon name="shield_person" className="text-2xl text-deep-ink-fixed" fill />
              <div>
                <h1 className="font-headline-md text-headline-md text-deep-ink-fixed uppercase leading-none">Operator Login</h1>
                <p className="font-label-bold text-label-bold text-deep-ink-fixed uppercase mt-1">Court Manager Portal</p>
              </div>
            </div>
            <form onSubmit={onSubmit} className="p-6 md:p-8 space-y-5">
              {switching && (
                <p className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container px-3 py-2.5 font-body-md text-sm text-on-surface-variant">
                  <Icon name="swap_horiz" className="text-base text-court-green mt-0.5 flex-shrink-0" />
                  <span>
                    You&apos;re signed in as a player. Confirm your password to switch to the{" "}
                    {sessionRole === "ADMIN" ? "admin" : "court owner"} portal.
                  </span>
                </p>
              )}
              <div>
                <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="owner@yourcourt.ph"
                  className="w-full rounded-lg border border-outline bg-surface-container-lowest px-4 py-2.5 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20 outline-none transition-colors"
                />
              </div>
              <div>
                <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">Password</label>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  required
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-court-green-fixed text-white rounded-full font-button-text text-button-text uppercase py-4 shadow-hard-sm hover:bg-pickle-volt hover:text-deep-ink-fixed transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Spinner /> Signing in…
                  </>
                ) : (
                  <>
                    Sign In <Icon name="arrow_forward" />
                  </>
                )}
              </button>
              <Link
                href="/forgot?type=admin"
                className="block w-fit mx-auto py-2 text-center font-label-bold text-label-bold uppercase text-court-green hover:underline"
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
        </div>
      </main>
      <Footer />
    </div>
  );
}
