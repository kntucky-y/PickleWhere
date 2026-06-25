import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

/** Get the current operator session (or null). */
export async function getAdminSession() {
  return getServerSession(authOptions);
}

/** Throw-style guard for API routes; returns the session user or null. */
export async function requireAdmin() {
  const session = await getAdminSession();
  return session?.user ?? null;
}
