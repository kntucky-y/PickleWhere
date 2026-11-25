/** @type {import('next').NextConfig} */

const isProd = process.env.NODE_ENV === "production";

// Content-Security-Policy. Scripts stay 'unsafe-inline'/'unsafe-eval' because
// Next's hydration inlines scripts and the Google Maps JS API needs eval; the
// value is still in restricting default/img/connect/frame-ancestors to known
// origins. OpenFreeMap serves the MapLibre map's style, tiles, fonts and
// sprites; "Find from address" geocodes via Nominatim (admin only). Dev adds
// ws: for HMR.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://placehold.co https://tiles.openfreemap.org https://*.googleapis.com https://*.gstatic.com https://*.ggpht.com",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://maps.googleapis.com https://maps.gstatic.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https://tiles.openfreemap.org https://nominatim.openstreetmap.org https://*.googleapis.com https://*.gstatic.com https://res.cloudinary.com${isProd ? "" : " ws: wss:"}`,
  "worker-src 'self' blob:",
  "frame-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Deny camera/mic; allow geolocation for the "courts near me" search.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "placehold.co" },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
