import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import Admin from "@/models/Admin";
import Player from "@/models/Player";
import { env } from "@/lib/env";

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
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        await connectDB();
        const admin = await Admin.findOne({ email: credentials.email.toLowerCase(), isActive: true });
        if (!admin) return null;
        const valid = await bcrypt.compare(credentials.password, admin.passwordHash);
        if (!valid) return null;
        return {
          id: admin._id.toString(),
          email: admin.email,
          name: admin.name,
          courtId: admin.courtId ? admin.courtId.toString() : undefined,
          role: admin.role,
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
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        await connectDB();
        const player = await Player.findOne({ email: credentials.email.toLowerCase() });
        if (!player) return null;
        const valid = await bcrypt.compare(credentials.password, player.passwordHash);
        if (!valid) return null;
        return {
          id: player._id.toString(),
          email: player.email,
          name: player.name,
          role: "PLAYER" as const,
          userType: "player" as const,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.courtId = (user as any).courtId;
        token.role = (user as any).role;
        token.uid = (user as any).id;
        token.userType = (user as any).userType;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.courtId = token.courtId as string | undefined;
        session.user.role = token.role as "ADMIN" | "OWNER" | "PLAYER";
        session.user.userType = token.userType as "admin" | "player";
      }
      return session;
    },
  },
};
