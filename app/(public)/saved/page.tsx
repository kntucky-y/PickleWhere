"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { CourtDTO } from "@/types";
import { CourtCard } from "@/components/shared/CourtCard";
import { Icon } from "@/components/shared/Icon";
import { SkeletonCard } from "@/components/shared/ui/Skeleton";
import { useBookmarkStore } from "@/store/bookmarks";

export default function SavedPage() {
  const bookmarked = useBookmarkStore((s) => s.bookmarked);
  const toggleBookmark = useBookmarkStore((s) => s.toggle);
  const [courts, setCourts] = useState<CourtDTO[]>([]);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    if (bookmarked.length === 0) {
      setCourts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(
      bookmarked.map((id) => axios.get(`/api/courts/${id}`).then((r) => r.data.court).catch(() => null))
    ).then((list) => {
      setCourts(list.filter(Boolean));
      // Self-heal: drop saved ids that no longer resolve (removed/reseeded).
      bookmarked.forEach((id, i) => {
        if (!list[i]) toggleBookmark(id);
      });
      setLoading(false);
    });
  }, [bookmarked, mounted, toggleBookmark]);

  return (
    <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-12">
      <h1 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-deep-ink uppercase mb-8">Saved Courts</h1>
      {!mounted || loading ? (
        <div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          role="status"
          aria-busy="true"
          aria-label="Loading saved courts"
        >
          {Array.from({ length: mounted ? Math.max(bookmarked.length, 1) : 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : courts.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-outline-variant p-12 text-center">
          <Icon name="favorite" className="text-5xl text-on-surface-variant mb-2" />
          <p className="font-body-md text-body-md text-on-surface-variant mb-4">
            You haven&apos;t saved any courts yet. Tap the heart on a court to save it.
          </p>
          <Link href="/courts" className="inline-block bg-pickle-volt text-deep-ink-fixed rounded-full font-button-text text-button-text uppercase px-6 py-3 shadow-hard-sm hover:bg-court-green-fixed hover:text-white transition-colors">
            Find Courts
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {courts.map((c) => (
            <CourtCard key={c._id} court={c} showActions />
          ))}
        </div>
      )}
    </main>
  );
}
