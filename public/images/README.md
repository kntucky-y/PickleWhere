# Home page images

Drop your photos here to replace the fallback pickleball court photo used on the
home page (`app/(public)/page.tsx`). Each section tries the local file first, then
falls back to a stock photo, so the page never breaks if a file is missing.

| File | Where it shows | Suggested photo |
|------|----------------|-----------------|
| `hero.jpg` | Full-bleed hero background (top of home) | A player with a paddle on a court (landscape, ~1600px wide) |
| `join.jpg` | Diagonal "List your court" band | A blue/green court with paddles + balls (landscape) |
| `cta.jpg`  | Closing "Ready to play?" band | A court / net / paddle scene (landscape) |
| `court.jpg` | Every court's photo (cards + detail gallery) — set by `scripts/seed.ts` (`COURT_PHOTO`) | A paddle/ball/court shot (landscape) |

Notes:
- Keep them landscape and reasonably large (~1600px wide) but compressed (< ~400 KB) for fast loads.
- The hero has a green wash and the band has a blue wash over the photo for text legibility, so busy photos still work.
