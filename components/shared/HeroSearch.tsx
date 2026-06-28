"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";

export function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [date, setDate] = useState("");

  function search(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (date) params.set("date", date);
    router.push(`/courts?${params.toString()}`);
  }

  return (
    <form
      onSubmit={search}
      className="mt-10 max-w-2xl bg-white border-4 border-deep-ink flex flex-col md:flex-row shadow-hard-lg"
    >
      <div className="flex-grow flex items-center px-4 py-3 border-b-2 md:border-b-0 md:border-r-2 border-deep-ink bg-white focus-within:bg-surface-off-white transition-colors">
        <Icon name="search" className="text-deep-ink mr-3" />
        <input
          aria-label="Search by location or court name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="w-full bg-transparent border-none focus:ring-0 text-deep-ink font-body-lg text-body-lg placeholder-outline outline-none"
          placeholder="Search by location or court name..."
          type="text"
        />
      </div>
      <div className="flex items-center px-4 py-3 border-b-2 md:border-b-0 md:border-r-2 border-deep-ink bg-white">
        <Icon name="calendar_today" className="text-deep-ink mr-3" />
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
        className="bg-pickle-volt hover:bg-secondary-fixed font-button-text text-button-text text-deep-ink uppercase px-8 py-4 transition-colors"
      >
        Search
      </button>
    </form>
  );
}
