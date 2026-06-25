import { withAuth } from "next-auth/middleware";

// Protect the operator portal. withAuth whitelists the signIn page itself,
// so /admin/login stays reachable without a session (no redirect loop).
export default withAuth({
  pages: { signIn: "/admin/login" },
});

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
