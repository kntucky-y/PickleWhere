import { create } from "zustand";
import { persist } from "zustand/middleware";

interface BookmarkStore {
  bookmarked: string[];
  toggle: (courtId: string) => void;
  isBookmarked: (courtId: string) => boolean;
}

/** Client-side saved courts (no player accounts). Persisted to localStorage. */
export const useBookmarkStore = create<BookmarkStore>()(
  persist(
    (set, get) => ({
      bookmarked: [],
      toggle: (id) =>
        set((s) => ({
          bookmarked: s.bookmarked.includes(id)
            ? s.bookmarked.filter((b) => b !== id)
            : [...s.bookmarked, id],
        })),
      isBookmarked: (id) => get().bookmarked.includes(id),
    }),
    { name: "picklewhere-bookmarks" }
  )
);

interface CompareStore {
  compared: string[];
  toggle: (courtId: string) => void;
  remove: (courtId: string) => void;
  clear: () => void;
  isCompared: (courtId: string) => boolean;
}

/**
 * Up to 3 courts selected for side-by-side comparison. **Session-only** (NOT
 * persisted): comparison is a "compare these now" action, so persisting it to
 * localStorage left stale/phantom selections showing in the compare tray across
 * reloads (and after a re-seed, IDs pointing at courts that no longer exist).
 */
export const useCompareStore = create<CompareStore>()((set, get) => ({
  compared: [],
  toggle: (id) =>
    set((s) => {
      if (s.compared.includes(id)) {
        return { compared: s.compared.filter((c) => c !== id) };
      }
      if (s.compared.length >= 3) return s; // cap at 3
      return { compared: [...s.compared, id] };
    }),
  remove: (id) => set((s) => ({ compared: s.compared.filter((c) => c !== id) })),
  clear: () => set({ compared: [] }),
  isCompared: (id) => get().compared.includes(id),
}));
