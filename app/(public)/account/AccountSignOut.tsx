"use client";

import { signOut } from "next-auth/react";

export function AccountSignOut() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/" })}
      className="font-button-text text-button-text uppercase border-2 border-deep-ink px-5 py-2 hover:bg-surface-container transition-colors"
    >
      Sign Out
    </button>
  );
}
