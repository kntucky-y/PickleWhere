import type { Config } from "tailwindcss";

/**
 * Design system — polished, photographic tennis-club look (redesign 2026-07-01).
 * Deep court-green primary, softened "tennis lime" accent (was neon), royal-blue
 * secondary, navy ink (was pure black), paper-white background. Soft shadows,
 * rounded corners, uppercase Sora headlines + Space Grotesk / Hanken Grotesk body.
 *
 * THEMING (dark mode, 2026-07-05): every color is `rgb(var(--token) / <alpha>)`
 * so utilities + `/opacity` work in both themes. The RGB triplets live in
 * `app/globals.css` (`:root` = light, `.dark` = overrides). Most semantic tokens
 * (surface*, on-*, outline*, deep-ink, court-green) flip; brand backgrounds that
 * must stay dark use the fixed `deep-ink-fixed` / `court-green-fixed` tokens.
 */
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "on-tertiary-container": "rgb(var(--on-tertiary-container) / <alpha-value>)",
        "on-primary-fixed-variant": "rgb(var(--on-primary-fixed-variant) / <alpha-value>)",
        "surface-tint": "rgb(var(--surface-tint) / <alpha-value>)",
        "on-tertiary": "rgb(var(--on-tertiary) / <alpha-value>)",
        "tertiary-fixed": "rgb(var(--tertiary-fixed) / <alpha-value>)",
        "on-primary-container": "rgb(var(--on-primary-container) / <alpha-value>)",
        "tertiary-fixed-dim": "rgb(var(--tertiary-fixed-dim) / <alpha-value>)",
        "outline-variant": "rgb(var(--outline-variant) / <alpha-value>)",
        "on-background": "rgb(var(--on-background) / <alpha-value>)",
        "pickle-volt": "rgb(var(--pickle-volt) / <alpha-value>)",
        "lime-soft": "rgb(var(--lime-soft) / <alpha-value>)",
        "royal-blue": "rgb(var(--royal-blue) / <alpha-value>)",
        "royal-blue-dark": "rgb(var(--royal-blue-dark) / <alpha-value>)",
        "on-primary-fixed": "rgb(var(--on-primary-fixed) / <alpha-value>)",
        "background": "rgb(var(--background) / <alpha-value>)",
        "surface": "rgb(var(--surface) / <alpha-value>)",
        "inverse-surface": "rgb(var(--inverse-surface) / <alpha-value>)",
        "surface-container-low": "rgb(var(--surface-container-low) / <alpha-value>)",
        "error-container": "rgb(var(--error-container) / <alpha-value>)",
        "surface-off-white": "rgb(var(--surface-off-white) / <alpha-value>)",
        "on-secondary-container": "rgb(var(--on-secondary-container) / <alpha-value>)",
        "on-secondary": "rgb(var(--on-secondary) / <alpha-value>)",
        "deep-ink": "rgb(var(--deep-ink) / <alpha-value>)",
        "primary-fixed-dim": "rgb(var(--primary-fixed-dim) / <alpha-value>)",
        "on-error": "rgb(var(--on-error) / <alpha-value>)",
        "surface-container-lowest": "rgb(var(--surface-container-lowest) / <alpha-value>)",
        "primary": "rgb(var(--primary) / <alpha-value>)",
        "secondary-container": "rgb(var(--secondary-container) / <alpha-value>)",
        "on-surface": "rgb(var(--on-surface) / <alpha-value>)",
        "tertiary-container": "rgb(var(--tertiary-container) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--surface-container-highest) / <alpha-value>)",
        "on-secondary-fixed": "rgb(var(--on-secondary-fixed) / <alpha-value>)",
        "primary-fixed": "rgb(var(--primary-fixed) / <alpha-value>)",
        "clay-orange": "rgb(var(--clay-orange) / <alpha-value>)",
        "surface-container-high": "rgb(var(--surface-container-high) / <alpha-value>)",
        "surface-bright": "rgb(var(--surface-bright) / <alpha-value>)",
        "surface-variant": "rgb(var(--surface-variant) / <alpha-value>)",
        "surface-dim": "rgb(var(--surface-dim) / <alpha-value>)",
        "outline": "rgb(var(--outline) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--on-surface-variant) / <alpha-value>)",
        "court-green": "rgb(var(--court-green) / <alpha-value>)",
        "surface-container": "rgb(var(--surface-container) / <alpha-value>)",
        "on-error-container": "rgb(var(--on-error-container) / <alpha-value>)",
        "on-tertiary-fixed": "rgb(var(--on-tertiary-fixed) / <alpha-value>)",
        "error": "rgb(var(--error) / <alpha-value>)",
        "error-fixed": "rgb(var(--error-fixed) / <alpha-value>)",
        "secondary": "rgb(var(--secondary) / <alpha-value>)",
        "on-tertiary-fixed-variant": "rgb(var(--on-tertiary-fixed-variant) / <alpha-value>)",
        "secondary-fixed-dim": "rgb(var(--secondary-fixed-dim) / <alpha-value>)",
        "primary-container": "rgb(var(--primary-container) / <alpha-value>)",
        "inverse-on-surface": "rgb(var(--inverse-on-surface) / <alpha-value>)",
        "secondary-fixed": "rgb(var(--secondary-fixed) / <alpha-value>)",
        "inverse-primary": "rgb(var(--inverse-primary) / <alpha-value>)",
        "on-primary": "rgb(var(--on-primary) / <alpha-value>)",
        "on-secondary-fixed-variant": "rgb(var(--on-secondary-fixed-variant) / <alpha-value>)",
        "tertiary": "rgb(var(--tertiary) / <alpha-value>)",
        // Fixed brand darks (never flip) — for backgrounds with white text and
        // for text that sits on the lime accents.
        "deep-ink-fixed": "rgb(var(--deep-ink-fixed) / <alpha-value>)",
        "court-green-fixed": "rgb(var(--court-green-fixed) / <alpha-value>)",
      },
      borderRadius: {
        DEFAULT: "0.625rem",
        lg: "0.5rem",
        xl: "0.75rem",
        "2xl": "1rem",
        full: "9999px",
      },
      spacing: {
        "margin-mobile": "16px",
        "margin-desktop": "64px",
        gutter: "24px",
        "container-max": "1280px",
        unit: "4px",
      },
      maxWidth: {
        "container-max": "1280px",
      },
      fontFamily: {
        "button-text": ["var(--font-space-grotesk)", "sans-serif"],
        "body-lg": ["var(--font-hanken-grotesk)", "sans-serif"],
        "headline-lg-mobile": ["var(--font-sora)", "sans-serif"],
        "headline-md": ["var(--font-sora)", "sans-serif"],
        "headline-lg": ["var(--font-sora)", "sans-serif"],
        "label-bold": ["var(--font-space-grotesk)", "sans-serif"],
        "body-md": ["var(--font-hanken-grotesk)", "sans-serif"],
        "display-lg": ["var(--font-sora)", "sans-serif"],
      },
      fontSize: {
        "button-text": ["14px", { lineHeight: "20px", fontWeight: "700" }],
        "body-lg": ["18px", { lineHeight: "28px", fontWeight: "400" }],
        "headline-lg-mobile": ["32px", { lineHeight: "38px", letterSpacing: "-0.01em", fontWeight: "700" }],
        "headline-md": ["24px", { lineHeight: "30px", letterSpacing: "-0.005em", fontWeight: "700" }],
        "headline-lg": ["48px", { lineHeight: "52px", letterSpacing: "-0.01em", fontWeight: "700" }],
        "label-bold": ["12px", { lineHeight: "16px", letterSpacing: "0.1em", fontWeight: "700" }],
        "body-md": ["16px", { lineHeight: "24px", fontWeight: "400" }],
        "display-lg": ["80px", { lineHeight: "82px", letterSpacing: "-0.02em", fontWeight: "700" }],
      },
      // The one easing curve for UI feedback and reveals (`ease-soft`).
      transitionTimingFunction: {
        soft: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  // `hover:` only applies where a real hover exists (mouse/trackpad). On touch
  // screens a tap used to leave the hover colour stuck on until the next tap
  // elsewhere, which made buttons look pressed or broken on phones.
  future: {
    hoverOnlyWhenSupported: true,
  },
  plugins: [require("@tailwindcss/forms"), require("tailwindcss-animate")],
};
export default config;
