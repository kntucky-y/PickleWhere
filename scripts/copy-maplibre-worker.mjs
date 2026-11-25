// Copies MapLibre's web worker into public/ so it is served, untouched, from our
// own origin (allowed by the CSP's `worker-src 'self'`). Runs before `dev` and
// `build`, so the copy always matches the installed maplibre-gl version.
//
// Why not let webpack emit it (`new URL(..., import.meta.url)`)? It works in dev,
// but the production minifier then re-parses the emitted .mjs as a classic script
// and fails the build on its `export`. The worker is self-contained, so serving
// it as a static file needs nothing else.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("maplibre-gl/package.json"));
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

mkdirSync(join(root, "public"), { recursive: true });
copyFileSync(join(pkgDir, "dist", "maplibre-gl-worker.mjs"), join(root, "public", "maplibre-gl-worker.js"));
