"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/shared/Icon";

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
  { href: "/admin/analytics", label: "Analytics", icon: "analytics", roles: ["ADMIN"] },
];

export function AdminSidebar({
  user,
  badges = {},
}: {
  user: { name: string; role: Role; courtName?: string };
  badges?: Record<string, number>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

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
          <div className="w-12 h-12 border-2 border-deep-ink bg-court-green flex items-center justify-center">
            <Icon name="person" className="text-pickle-volt" fill />
          </div>
          <div>
            <div className="font-headline-md text-[16px] leading-5 text-deep-ink uppercase">{user.name}</div>
            <div className="font-label-bold text-label-bold text-court-green uppercase">
              {user.role === "ADMIN" ? "Platform Admin" : "Court Owner"}
            </div>
          </div>
        </div>
        {user.courtName && (
          <div className="text-on-surface-variant font-label-bold text-label-bold uppercase border border-deep-ink px-2 py-1">
            {user.courtName}
          </div>
        )}
      </div>

      <nav className="flex flex-col gap-2 flex-1">
        {links.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            className={cn(
              "flex items-center gap-3 px-4 py-3 font-label-bold text-label-bold border-2 transition-all",
              isActive(n.href)
                ? "bg-pickle-volt text-deep-ink border-deep-ink translate-x-1"
                : "text-on-surface-variant border-transparent hover:bg-surface-container-high hover:border-deep-ink"
            )}
          >
            <Icon name={n.icon} />
            {n.label}
            {n.badgeKey && badges[n.badgeKey] > 0 && (
              <span className="ml-auto bg-clay-orange text-white text-[10px] font-label-bold px-1.5 border border-deep-ink">
                {badges[n.badgeKey]}
              </span>
            )}
          </Link>
        ))}
        <button
          onClick={() => signOut({ callbackUrl: "/admin/login" })}
          className="flex items-center gap-3 px-4 py-3 text-on-surface-variant border-2 border-transparent hover:bg-surface-container-high hover:border-deep-ink transition-all mt-auto font-label-bold text-label-bold"
        >
          <Icon name="logout" /> Sign Out
        </button>
      </nav>
    </>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="md:hidden flex items-center justify-between border-b-2 border-deep-ink bg-surface-container-low px-4 py-3 sticky top-0 z-30">
        <span className="font-display-lg text-headline-md text-deep-ink uppercase">PickleWhere</span>
        <button onClick={() => setOpen((o) => !o)} className="text-deep-ink">
          <Icon name={open ? "close" : "menu"} className="text-3xl" />
        </button>
      </div>
      {open && (
        <aside className="md:hidden border-b-2 border-deep-ink bg-surface-container-low flex flex-col py-6 px-4 gap-2">
          {navContent}
        </aside>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:flex bg-surface-container-low w-64 border-r-2 border-deep-ink flex-col py-8 px-4 gap-4 flex-shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>
    </>
  );
}
