/** @type {import('next').NextConfig} */

const isProd = process.env.NODE_ENV === "production";

// Content-Security-Policy. Scripts stay 'unsafe-inline'/'unsafe-eval' because
// Next's hydration inlines scripts; the value is still in restricting
// default/img/connect/frame-ancestors to known origins. The map (MapLibre)
// fetches its style, vector tiles, fonts and sprites from OpenFreeMap and runs
// its worker from /maplibre-gl-worker.js ('self'); "Find from address"
// geocodes via Nominatim (admin only).
// Dev adds ws: for HMR.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://placehold.co https://tiles.openfreemap.org",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https://tiles.openfreemap.org https://nominatim.openstreetmap.org https://res.cloudinary.com${isProd ? "" : " ws: wss:"}`,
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
  // OpenFreeMap served from our own origin, because EasyPrivacy blocks its
  // tiles host (see `viaOwnOrigin` in components/shared/mapStyle.ts). An
  // external rewrite is proxied by Vercel's CDN, which caches it per
  // OpenFreeMap's own Cache-Control (tiles are versioned and immutable).
  async rewrites() {
    return [{ source: "/ofm/:path*", destination: "https://tiles.openfreemap.org/:path*" }];
  },
};

export default nextConfig;
