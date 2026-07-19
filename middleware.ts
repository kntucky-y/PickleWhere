import { withAuth } from "next-auth/middleware";

// Protect the operator portal. withAuth whitelists the signIn page itself,
// so /admin/login stays reachable without a session (no redirect loop).
//
// The `authorized` check is what enforces "a player is never an operator": a
// session alone isn't enough, it must be an OPERATOR session (userType "admin",
// which only the ADMIN|OWNER provider issues). Without it any signed-in player
// could open /admin/* — and now that an owner can also sign in through the
// player portal, that same account arrives here holding a player session.
export default withAuth({
  pages: { signIn: "/admin/login" },
  callbacks: {
    authorized: ({ token }) => token?.userType === "admin",
  },
});

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
