"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ForgotPasswordForm } from "@/components/shared/ForgotPasswordForm";

function ForgotInner() {
  const type = useSearchParams().get("type") === "admin" ? "admin" : "player";
  const loginHref = type === "admin" ? "/admin/login" : "/account/login";
  return (
    <main className="flex-grow flex items-center justify-center px-4 py-16">
      <ForgotPasswordForm userType={type} loginHref={loginHref} />
    </main>
  );
}

export default function ForgotPage() {
  return (
    <Suspense
      fallback={
        <main className="flex-grow flex items-center justify-center px-4 py-16">
          <div className="w-full max-w-md min-h-[460px]" />
        </main>
      }
    >
      <ForgotInner />
    </Suspense>
  );
}
