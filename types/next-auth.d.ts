import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      courtId: string;
      role: "OWNER" | "STAFF";
    };
  }
  interface User {
    courtId: string;
    role: "OWNER" | "STAFF";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid: string;
    courtId: string;
    role: "OWNER" | "STAFF";
  }
}
