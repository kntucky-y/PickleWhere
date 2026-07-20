import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Court from "@/models/Court";
import { env } from "@/lib/env";
import { rateLimit, clientIp } from "@/lib/rateLimit";

export const authOptions: NextAuthOptions = {
  secret: env.NEXTAUTH_SECRET,
  session: { strategy: "jwt" },
  pages: { signIn: "/admin/login" },
  providers: [
    // Operator portal: platform ADMIN or court OWNER.
    CredentialsProvider({
      id: "admin",
      name: "Operator",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        // Throttle brute-force by IP (fails closed on this attempt if exceeded).
        const ip = clientIp((req?.headers ?? {}) as Record<string, string | undefined>);
        if (!(await rateLimit(`login:${ip}`, { limit: 20, windowSec: 600 })).ok) return null;
        await connectDB();
        // Operator login: only ADMIN or OWNER roles.
        const user = await User.findOne({
          email: credentials.email.toLowerCase(),
          role: { $in: ["ADMIN", "OWNER"] },
          isActive: true,
          isArchived: { $ne: true },
        });
        if (!user) return null;
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

        // Ownership lives on Court.adminId (an owner may hold several courts);
        // User.courtId only remembers which one they were last managing. Resolve
        // the active court from real ownership so a stale or unset preference
        // can't strand an owner with no court selected.
        let activeCourtId: string | undefined;
        if (user.role === "OWNER") {
          const remembered =
            user.courtId && (await Court.exists({ _id: user.courtId, adminId: user._id }))
              ? user.courtId.toString()
              : undefined;
          if (remembered) {
            activeCourtId = remembered;
          } else {
            const first = await Court.findOne({ adminId: user._id })
              .sort({ createdAt: 1 })
              .select("_id")
              .lean<{ _id: unknown }>();
            activeCourtId = first ? String(first._id) : undefined;
          }
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          courtId: activeCourtId,
          role: user.role,
          userType: "admin" as const,
        };
      },
    }),
    // Optional player accounts.
    CredentialsProvider({
      id: "player",
      name: "Player",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const ip = clientIp((req?.headers ?? {}) as Record<string, string | undefined>);
        if (!(await rateLimit(`login:${ip}`, { limit: 20, windowSec: 600 })).ok) return null;
        await connectDB();
        // Anyone may play. A court owner books courts like everyone else, and a
        // platform admin can have a player life too — so the player portal takes
        // ANY account, not just role:"PLAYER". (An account upgraded from player
        // to owner used to be locked out of this login entirely.)
        // The reverse does not hold: the operator provider above still requires
        // ADMIN|OWNER, so a player can never reach the operator portal.
        // NOTE: we deliberately do NOT require `isActive` here. `isActive:false`
        // means an owner's OPERATOR access was suspended by an admin — it must not
        // lock the same person out of booking courts as a player. Only a fully
        // archived account (a real account removal) is blocked from playing.
        const user = await User.findOne({
          email: credentials.email.toLowerCase(),
          isArchived: { $ne: true },
        });
        if (!user) return null;
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;
        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          // Their real role is kept for display; `userType` is what grants portal
          // access, so signing in here never confers operator rights.
          role: user.role,
          userType: "player" as const,
          // Carried into the session so the booking form can prefill it.
          phone: user.phone ?? "",
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Profile edits call useSession().update(...) so the token (and any
      // prefill that reads it) refreshes without forcing a re-login.
      if (trigger === "update" && session) {
        if (typeof session.name === "string") token.name = session.name;
        if (typeof session.phone === "string") token.phone = session.phone;

        // An owner with several courts switches which one they're managing.
        // `courtId` scopes every operator query, so NEVER trust the value the
        // client sends — confirm this account actually owns that court first.
        if (typeof session.courtId === "string" && token.uid) {
          await connectDB();
          const owns = await Court.exists({ _id: session.courtId, adminId: token.uid });
          if (owns) token.courtId = session.courtId;
        }
      }
      if (user) {
        token.courtId = (user as any).courtId;
        token.role = (user as any).role;
        token.uid = (user as any).id;
        token.userType = (user as any).userType;
        token.phone = (user as any).phone;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.courtId = token.courtId as string | undefined;
        session.user.role = token.role as "ADMIN" | "OWNER" | "PLAYER";
        session.user.userType = token.userType as "admin" | "player";
        session.user.phone = token.phone as string | undefined;
      }
      return session;
    },
  },
};
