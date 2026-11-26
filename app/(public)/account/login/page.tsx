"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { toast } from "sonner";
import { Icon } from "@/components/shared/Icon";
import { Spinner } from "@/components/shared/ui/Spinner";
import { PasswordInput } from "@/components/shared/PasswordInput";

export default function PlayerLoginPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Arriving from "Switch to Player" in the operator portal: the same account is
  // already signed in as an operator, so prefill the email — they just confirm
  // their password. Read from the session, never a query param (email in a URL).
  const sessionEmail = session?.user?.email;
  const switching = session?.user?.userType === "admin";
  useEffect(() => {
    if (switching && sessionEmail) setEmail((e) => e || sessionEmail);
  }, [switching, sessionEmail]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await signIn("player", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) {
      toast.error("Invalid email or password.");
      return;
    }
    router.push("/account");
    router.refresh();
  }

  return (
    <main className="flex-grow flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-hard-lg overflow-hidden">
          <div className="bg-pickle-volt p-6 flex items-center gap-3">
            <Icon name="pickleball" className="text-2xl text-deep-ink-fixed" />
            <div>
              <h1 className="font-headline-md text-headline-md text-deep-ink-fixed uppercase leading-none">Player Login</h1>
              <p className="font-label-bold text-label-bold text-deep-ink-fixed uppercase mt-1">Track your bookings</p>
            </div>
          </div>
          <form onSubmit={onSubmit} className="p-6 md:p-8 space-y-5">
            {switching && (
              <p className="flex items-start gap-2 rounded-lg border border-outline-variant bg-surface-container px-3 py-2.5 font-body-md text-sm text-on-surface-variant">
                <Icon name="swap_horiz" className="text-base text-court-green mt-0.5 flex-shrink-0" />
                <span>You&apos;re signed in as an operator. Confirm your password to switch to the player portal.</span>
              </p>
            )}
            <div>
              <label className="block font-label-bold text-label-bold text-deep-ink uppercase mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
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
              href="/forgot?type=player"
              className="block w-fit mx-auto py-2 text-center font-label-bold text-label-bold uppercase text-court-green hover:underline"
            >
              Forgot password?
            </Link>
          </form>
          <div className="border-t border-outline-variant bg-surface-container px-6 py-4 text-center">
            <p className="font-body-md text-sm text-on-surface-variant">
              New here?{" "}
              <Link href="/account/register" className="text-court-green font-bold underline">
                Create an account
              </Link>
            </p>
          </div>
        </div>
        <p className="text-center mt-6 font-body-md text-sm text-on-surface-variant">
          You can always book as a guest — accounts just help you track bookings.
        </p>
      </div>
    </main>
  );
}
