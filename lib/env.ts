/**
 * Centralised, typed access to environment variables with safe fallbacks.
 * Integrations (Cloudinary, Mailgun, Maps) degrade to stubs when their keys are
 * absent so the app always boots — see lib/cloudinary.ts and lib/mailgun.ts.
 */

// Fail fast in production if the auth secret is missing — otherwise JWTs would
// be signed with the hardcoded dev fallback below, letting anyone forge a
// session. (Dev keeps the fallback for zero-config local runs.)
if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_SECRET) {
  throw new Error(
    "NEXTAUTH_SECRET is required in production — refusing to run with the insecure dev fallback."
  );
}

export const env = {
  MONGODB_URI: process.env.MONGODB_URI || "mongodb://localhost:27017/picklewhere",
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || "dev-insecure-secret-change-me",
  NEXTAUTH_URL: process.env.NEXTAUTH_URL || "http://localhost:3000",

  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || "",
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || "",
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || "",

  MAILGUN_API_KEY: process.env.MAILGUN_API_KEY || "",
  MAILGUN_DOMAIN: process.env.MAILGUN_DOMAIN || "",
  // Inbox that receives "list your court" partner applications.
  ADMIN_NOTIFY_EMAIL: process.env.ADMIN_NOTIFY_EMAIL || "adminpicklewhere@gmail.com",

  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "",
} as const;

export const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
);
export const isMailgunConfigured = Boolean(env.MAILGUN_API_KEY && env.MAILGUN_DOMAIN);
export const isMapsConfigured = Boolean(env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
