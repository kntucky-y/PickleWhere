import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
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
        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          courtId: user.courtId ? user.courtId.toString() : undefined,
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
        const user = await User.findOne({
          email: credentials.email.toLowerCase(),
          role: "PLAYER",
          isActive: true,
          isArchived: { $ne: true },
        });
        if (!user) return null;
        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;
        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          role: "PLAYER" as const,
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
