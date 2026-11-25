import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// ESLint 9 flat config (Next 16 removed `next lint` and the legacy .eslintrc).
// The rule overrides are carried over unchanged from the old .eslintrc.json.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@next/next/no-img-element": "off",
      "@next/next/no-page-custom-font": "off",
      // New React Compiler rules arrived with eslint-plugin-react-hooks 7 (via eslint-config-next 16).
      // They flag existing, working effects (22 hits in 18 files, plus 3 ref reads in the map
      // components), so they warn rather than fail until those are reworked on purpose.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  // Build output, plus MapLibre's worker, which prebuild copies into public/ from node_modules.
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "public/maplibre-gl-worker.js"]),
]);
