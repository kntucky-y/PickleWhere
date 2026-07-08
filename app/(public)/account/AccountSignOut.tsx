"use client";

import { signOut } from "next-auth/react";
import { buttonClass } from "@/components/shared/ui/Button";

export function AccountSignOut() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/" })}
      className={buttonClass("outline", "sm", "whitespace-nowrap")}
    >
      Sign Out
    </button>
  );
}
