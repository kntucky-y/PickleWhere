"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";
import { CourtSwitcher } from "@/components/admin/CourtSwitcher";

type Role = "ADMIN" | "OWNER";

const NAV: { href: string; label: string; icon: string; roles: Role[]; badgeKey?: string }[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", roles: ["ADMIN", "OWNER"] },
  { href: "/admin/courts", label: "Courts", icon: "stadium", roles: ["ADMIN"] },
  { href: "/admin/bookings", label: "Bookings", icon: "event_note", roles: ["ADMIN", "OWNER"] },
  { href: "/admin/payments", label: "Payments", icon: "payments", roles: ["ADMIN", "OWNER"] },
  { href: "/admin/slots", label: "Availability", icon: "calendar_today", roles: ["OWNER"] },
  { href: "/admin/courts", label: "Court Profile", icon: "stadium", roles: ["OWNER"] },
  { href: "/admin/owners", label: "Owners", icon: "group", roles: ["ADMIN"] },
  { href: "/admin/applications", label: "Applications", icon: "inbox", roles: ["ADMIN"], badgeKey: "applications" },
];

type OwnedCourt = { _id: string; name: string; city?: string };

export function AdminSidebar({
  user,
  ownedCourts = [],
  badges = {},
}: {
  user: { name: string; role: Role; courtName?: string; activeCourtId?: string };
  ownedCourts?: OwnedCourt[];
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const [themeMounted, setThemeMounted] = useState(false);
  useEffect(() => setThemeMounted(true), []);
  const isDark = resolvedTheme === "dark";

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const links = NAV.filter((n) => n.roles.includes(user.role));

  const navContent = (
    <>
      <div className="mb-6 px-2 flex flex-col gap-4">
        <Link href="/" className="font-display-lg text-headline-md text-deep-ink uppercase">
          PickleWhere
        </Link>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-court-green-fixed flex items-center justify-center">
            <Icon name="person" className="text-pickle-volt" fill />
          </div>
          <div>
            <div className="font-headline-md text-[16px] leading-5 text-deep-ink uppercase">{user.name}</div>
            <div className="font-label-bold text-label-bold text-court-green uppercase">
              {user.role === "ADMIN" ? "Platform Admin" : "Court Owner"}
            </div>
          </div>
        </div>
        {/* One court: just name it. Several: let the owner switch between them —
            every operator page is scoped to whichever is active. */}
        {ownedCourts.length > 1 ? (
          <CourtSwitcher
            courts={ownedCourts}
            activeId={user.activeCourtId}
            onSwitched={() => setOpen(false)}
          />
        ) : (
          user.courtName && (
            <div className="text-on-surface-variant font-label-bold text-label-bold uppercase rounded-full border border-outline-variant px-3 py-1 w-fit">
              {user.courtName}
            </div>
          )
        )}
      </div>

      <nav className="flex flex-col gap-2 flex-1">
        {links.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg font-label-bold text-label-bold transition-colors",
              isActive(n.href)
                ? "bg-pickle-volt text-deep-ink-fixed shadow-hard-sm"
                : "text-on-surface-variant hover:bg-surface-container-high"
            )}
          >
            <Icon name={n.icon} />
            {n.label}
            {n.badgeKey && badges[n.badgeKey] > 0 && (
              <span className="ml-auto bg-clay-orange text-white text-[10px] font-label-bold rounded-full px-2 py-0.5">
                {badges[n.badgeKey]}
              </span>
            )}
          </Link>
        ))}
        <div className="mt-auto flex flex-col gap-1">
          {/* Same account can wear both hats: an owner/admin also books courts as
              a player. This switches to the player portal (re-auth at /account/login,
              which prefills the email). Mirrors the navbar's "Switch to …" pill. */}
          <Link
            href="/account/login"
            onClick={() => setOpen(false)}
            title="Switch to the player portal — book courts with this account"
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-court-green hover:bg-surface-container-high transition-colors font-label-bold text-label-bold"
          >
            <Icon name="swap_horiz" /> Switch to Player
          </Link>
          <button
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors font-label-bold text-label-bold"
          >
            <Icon name={themeMounted && isDark ? "light_mode" : "dark_mode"} />
            {themeMounted && isDark ? "Light Mode" : "Dark Mode"}
          </button>
          <button
            onClick={() => signOut({ callbackUrl: "/admin/login" })}
            className="flex items-center gap-3 px-4 py-3 rounded-lg text-on-surface-variant hover:bg-surface-container-high transition-colors font-label-bold text-label-bold"
          >
            <Icon name="logout" /> Sign Out
          </button>
        </div>
      </nav>
    </>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden flex items-center justify-between border-b border-outline-variant bg-surface-container-low px-4 py-3 sticky top-0 z-30">
        <span className="font-display-lg text-headline-md text-deep-ink uppercase">PickleWhere</span>
        {/* Same 44px tap target as the public navbar's menu button. */}
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={open}
          className="inline-flex items-center justify-center w-11 h-11 -my-2 -mr-2 rounded-full text-deep-ink transition-colors hover:bg-surface-container"
        >
          <Icon name={open ? "close" : "menu"} className="text-3xl" />
        </button>
      </div>
      {open && (
        <aside className="md:hidden border-b border-outline-variant bg-surface-container-low flex flex-col py-6 px-4 gap-2">
          {navContent}
        </aside>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:flex bg-surface-container-low w-64 border-r border-outline-variant flex-col py-8 px-4 gap-4 flex-shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>
    </>
  );
}
