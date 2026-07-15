import "next-auth";

type AppRole = "ADMIN" | "OWNER" | "PLAYER";
type UserType = "admin" | "player";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      // Present only for court OWNER accounts; empty for ADMIN and PLAYER.
      courtId?: string;
      role: AppRole;
      userType: UserType;
      // PLAYER contact number — lets the booking form prefill it.
      phone?: string;
    };
  }
  interface User {
    courtId?: string;
    role: AppRole;
    userType: UserType;
    phone?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid: string;
    courtId?: string;
    role: AppRole;
    userType: UserType;
    phone?: string;
  }
}
