import { getServerSession } from "next-auth";
import { authOptions } from "./auth";

/** Get the current session (operator or player), or null. */
export async function getAdminSession() {
  return getServerSession(authOptions);
}

/** Returns the current operator (ADMIN or OWNER), or null. Players are rejected. */
export async function requireAdmin() {
  const session = await getAdminSession();
  const user = session?.user;
  if (!user || user.userType !== "admin") return null;
  return user;
}

/** Returns the current platform ADMIN, or null. */
export async function requirePlatformAdmin() {
  const user = await requireAdmin();
  return user && user.role === "ADMIN" ? user : null;
}

/** Returns the current court OWNER, or null. */
export async function requireOwner() {
  const user = await requireAdmin();
  return user && user.role === "OWNER" ? user : null;
}

/** Returns the current logged-in player, or null. */
export async function requirePlayer() {
  const session = await getAdminSession();
  const user = session?.user;
  if (!user || user.userType !== "player") return null;
  return user;
}

/**
 * True when `user` may act on `courtId`: platform ADMINs may act on any court;
 * OWNERs only on their own court.
 */
export function canAccessCourt(
  user: { role: string; courtId?: string } | null | undefined,
  courtId: string | undefined | null
): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "OWNER") return !!courtId && user.courtId === String(courtId);
  return false;
}
