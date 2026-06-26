"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import { useCompareStore } from "@/store/bookmarks";

const links = [
  { href: "/courts", label: "Find Courts" },
  { href: "/compare", label: "Compare" },
  { href: "/saved", label: "Saved" },
  { href: "/bookings", label: "My Bookings" },
  { href: "/partner", label: "List Your Court" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const compareCount = useCompareStore((s) => s.compared.length);
  const { data: session } = useSession();
  const isPlayer = session?.user?.userType === "player";

  const isActive = (href: string) =>
    href === "/courts" ? pathname === "/" || pathname.startsWith("/courts") : pathname.startsWith(href);

  return (
    <nav className="bg-background border-b-2 border-deep-ink sticky top-0 z-50">
      <div className="flex justify-between items-center w-full px-margin-mobile md:px-margin-desktop py-4 max-w-container-max mx-auto">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="font-display-lg text-headline-md text-court-green uppercase tracking-tighter"
          >
            PickleWhere
          </Link>
          <div className="hidden md:flex gap-6 items-center">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "font-label-bold text-label-bold uppercase pb-1 transition-colors duration-200 flex items-center gap-1",
                  isActive(l.href)
                    ? "text-court-green border-b-4 border-pickle-volt"
                    : "text-on-surface-variant hover:text-court-green"
                )}
              >
                {l.label}
                {l.href === "/compare" && compareCount > 0 && (
                  <span className="bg-pickle-volt text-deep-ink px-1.5 border border-deep-ink text-[10px]">
                    {compareCount}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isPlayer ? (
            <Link
              href="/account"
              className="hidden md:flex items-center gap-2 font-button-text text-button-text uppercase bg-pickle-volt border-2 border-deep-ink text-deep-ink px-6 py-2 hover:bg-court-green hover:text-white transition-colors duration-200"
            >
              <Icon name="person" className="text-base" /> My Account
            </Link>
          ) : (
            <Link
              href="/account/login"
              className="hidden md:block font-button-text text-button-text uppercase bg-transparent border-2 border-deep-ink text-deep-ink px-6 py-2 hover:bg-deep-ink hover:text-white transition-colors duration-200"
            >
              Player Login
            </Link>
          )}
          <Link
            href="/admin/login"
            className="hidden md:block font-button-text text-button-text uppercase bg-transparent border-2 border-court-green text-court-green px-6 py-2 hover:bg-court-green hover:text-white transition-colors duration-200"
          >
            Operator Login
          </Link>
          <button
            className="md:hidden text-court-green"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
          >
            <Icon name={open ? "close" : "menu"} className="text-3xl" />
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t-2 border-deep-ink bg-background px-margin-mobile py-4 flex flex-col gap-4">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="font-label-bold text-label-bold uppercase text-deep-ink"
            >
              {l.label}
            </Link>
          ))}
          {isPlayer ? (
            <>
              <Link
                href="/account"
                onClick={() => setOpen(false)}
                className="font-button-text text-button-text uppercase border-2 border-deep-ink bg-pickle-volt text-deep-ink px-6 py-2 text-center"
              >
                My Account
              </Link>
              <button
                onClick={() => {
                  setOpen(false);
                  signOut({ callbackUrl: "/" });
                }}
                className="font-button-text text-button-text uppercase border-2 border-deep-ink text-deep-ink px-6 py-2 text-center"
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link
              href="/account/login"
              onClick={() => setOpen(false)}
              className="font-button-text text-button-text uppercase border-2 border-deep-ink text-deep-ink px-6 py-2 text-center"
            >
              Player Login
            </Link>
          )}
          <Link
            href="/admin/login"
            onClick={() => setOpen(false)}
            className="font-button-text text-button-text uppercase border-2 border-court-green text-court-green px-6 py-2 text-center"
          >
            Operator Login
          </Link>
        </div>
      )}
    </nav>
  );
}
