"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { cn } from "@/lib/utils";
import { Icon } from "./Icon";
import { buttonClass } from "./ui/Button";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/courts", label: "Find Courts" },
  { href: "/saved", label: "Saved" },
  { href: "/bookings", label: "My Bookings" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: session } = useSession();
  const isPlayer = session?.user?.userType === "player";
  const isHome = pathname === "/";
  // The /courts map runs edge to edge, so the navbar does too, with the same
  // 16px inset as the map's floating search and results panel.
  const isFullBleed = pathname === "/courts";

  // One account can hold two hats: an OWNER/ADMIN also books courts as a player.
  // `userType` is the hat they're currently wearing, `role` is what the account
  // is allowed to be — so when an operator is browsing as a player, the operator
  // button stops saying "Login" and becomes a switch back to their portal.
  const role = session?.user?.role;
  const canOperate = role === "OWNER" || role === "ADMIN";
  const operatorLabel = role === "ADMIN" ? "Admin" : "Court Owner";
  const isOperator = session?.user?.userType === "admin";
  const switchToOperator = isPlayer && canOperate;

  // On the home page the navbar sits over the photo hero: transparent at the
  // very top, solid once you scroll (or open the mobile menu).
  useEffect(() => {
    if (!isHome) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isHome]);

  const overlay = isHome && !scrolled && !open;

  // Shared outline-pill style for the two auth buttons (Player + Operator login).
  const outlinePill = cn(
    "hidden md:inline-flex rounded-full font-button-text text-button-text uppercase px-4 py-2 border transition-colors",
    overlay ? "border-white/70 text-white hover:bg-surface-container-lowest hover:text-court-green" : "border-deep-ink text-deep-ink hover:bg-surface-container"
  );

  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <nav
      className={cn(
        "top-0 z-50 w-full transition-colors duration-300",
        isHome ? "fixed" : "sticky",
        overlay ? "bg-transparent" : "bg-background/95 backdrop-blur border-b border-outline-variant"
      )}
    >
      <div
        className={cn(
          "flex justify-between items-center w-full py-4 mx-auto",
          isFullBleed ? "px-4" : "px-margin-mobile md:px-margin-desktop max-w-container-max"
        )}
      >
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className={cn("font-display-lg text-headline-md uppercase tracking-tighter", overlay ? "text-white" : "text-court-green")}
          >
            PickleWhere
          </Link>
          <div className="hidden md:flex gap-6 items-center">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  // pt-2 balances the pb-1 + border-b-4 (8px) below, so the link
                  // text is vertically centered with the logo, not pushed up.
                  "font-label-bold text-label-bold uppercase pt-2 pb-1 transition-colors duration-200 flex items-center gap-1 border-b-4 border-transparent",
                  overlay
                    ? isActive(l.href)
                      ? "text-white border-pickle-volt"
                      : "text-white/85 hover:text-white"
                    : isActive(l.href)
                    ? "text-court-green border-pickle-volt"
                    : "text-on-surface-variant hover:text-court-green"
                )}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <ThemeToggle className={overlay ? "text-white hover:bg-white/10 hover:text-white" : undefined} />
          {isPlayer ? (
            <Link href="/account" className={cn(buttonClass("accent", "sm"), "hidden md:inline-flex")}>
              <Icon name="person" className="text-base" /> My Account
            </Link>
          ) : isOperator ? (
            // Signed in as an operator, browsing the public site.
            <Link href="/account/login" className={cn(outlinePill, "gap-1.5")}>
              <Icon name="swap_horiz" className="text-base" /> Switch to Player
            </Link>
          ) : (
            <Link href="/account/login" className={outlinePill}>
              Player Login
            </Link>
          )}
          {switchToOperator ? (
            // The ask: an owner/admin browsing as a player sees a switch, not a login.
            <Link
              href="/admin/login"
              title={`You're browsing as a player — switch to your ${operatorLabel.toLowerCase()} portal`}
              className={cn(outlinePill, "gap-1.5", overlay ? "border-pickle-volt text-pickle-volt" : "border-court-green text-court-green")}
            >
              <Icon name="swap_horiz" className="text-base" /> Switch to {operatorLabel}
            </Link>
          ) : isOperator ? (
            <Link href="/admin" className={cn(outlinePill, "gap-1.5")}>
              <Icon name="shield_person" className="text-base" /> Operator Portal
            </Link>
          ) : (
            <Link href="/admin/login" className={outlinePill}>
              Operator Login
            </Link>
          )}
          {/* A 44px tap target around the bare icon; the negative margins keep
              the glyph on the page edge and the navbar height unchanged. */}
          <button
            className={cn(
              "md:hidden inline-flex items-center justify-center w-11 h-11 -my-2 -mr-2 rounded-full transition-colors",
              overlay ? "text-white hover:bg-white/10" : "text-court-green hover:bg-surface-container"
            )}
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <Icon name={open ? "close" : "menu"} className="text-3xl" />
          </button>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t border-outline-variant bg-background px-margin-mobile py-3 flex flex-col">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-3.5 font-label-bold text-label-bold uppercase transition-colors",
                isActive(l.href)
                  ? "bg-lime-soft text-court-green"
                  : "text-deep-ink hover:bg-surface-container"
              )}
            >
              {l.label}
              <Icon name="chevron_right" className="text-lg text-on-surface-variant" />
            </Link>
          ))}
          <div className="mt-3 pt-3 border-t border-outline-variant flex flex-col gap-3">
            {isPlayer ? (
              <>
                <Link href="/account" onClick={() => setOpen(false)} className={buttonClass("accent", "sm")}>
                  <Icon name="person" className="text-base" /> My Account
                </Link>
                <button
                  onClick={() => {
                    setOpen(false);
                    signOut({ callbackUrl: "/" });
                  }}
                  className={buttonClass("outline", "sm")}
                >
                  <Icon name="logout" className="text-base" /> Sign Out
                </button>
              </>
            ) : isOperator ? (
              <Link href="/account/login" onClick={() => setOpen(false)} className={buttonClass("outline", "sm")}>
                <Icon name="swap_horiz" className="text-base" /> Switch to Player
              </Link>
            ) : (
              <Link href="/account/login" onClick={() => setOpen(false)} className={buttonClass("outline", "sm")}>
                Player Login
              </Link>
            )}
            {switchToOperator ? (
              <Link
                href="/admin/login"
                onClick={() => setOpen(false)}
                className={cn(buttonClass("outline", "sm"), "border-court-green text-court-green")}
              >
                <Icon name="swap_horiz" className="text-base" /> Switch to {operatorLabel}
              </Link>
            ) : isOperator ? (
              <Link href="/admin" onClick={() => setOpen(false)} className={buttonClass("outline", "sm")}>
                <Icon name="shield_person" className="text-base" /> Operator Portal
              </Link>
            ) : (
              <Link href="/admin/login" onClick={() => setOpen(false)} className={buttonClass("outline", "sm")}>
                Operator Login
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
