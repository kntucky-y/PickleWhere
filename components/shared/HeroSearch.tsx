"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { Spinner } from "./ui/Spinner";

export function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");
  const [searching, setSearching] = useState(false);

  function search(e: React.FormEvent) {
    e.preventDefault();
    setSearching(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (date) params.set("date", date);
    router.push(`/courts?${params.toString()}`);
  }

  return (
    <form
      onSubmit={search}
      className="mt-10 max-w-2xl bg-surface-container-lowest rounded-2xl md:rounded-full border border-outline-variant flex flex-col md:flex-row shadow-hard-lg overflow-hidden p-1.5"
    >
      <div className="flex-grow flex items-center px-4 py-2.5 bg-surface-container-lowest">
        <Icon name="search" className="text-court-green mr-3" />
        <input
          aria-label="Search by location or court name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full bg-transparent border-none focus:ring-0 text-deep-ink font-body-lg text-body-lg placeholder-outline outline-none"
          placeholder="Search by location or court name..."
          type="text"
        />
      </div>
      <div className="flex items-center px-4 py-2.5 border-t md:border-t-0 md:border-l border-outline-variant bg-surface-container-lowest">
        <Icon name="calendar_today" className="text-court-green mr-3" />
        <input
          aria-label="Date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="bg-transparent border-none focus:ring-0 text-deep-ink font-body-lg text-body-lg outline-none cursor-pointer"
          type="date"
        />
      </div>
      <button
        type="submit"
        disabled={searching}
        className="bg-court-green-fixed hover:bg-pickle-volt hover:text-deep-ink-fixed font-button-text text-button-text text-white uppercase px-8 py-4 rounded-xl md:rounded-full transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
      >
        {searching ? (
          <>
            <Spinner /> Searching…
          </>
        ) : (
          "Search"
        )}
      </button>
    </form>
  );
}
