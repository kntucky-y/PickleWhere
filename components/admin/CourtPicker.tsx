"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CourtDTO } from "@/types";
import { Icon } from "@/components/shared/Icon";

/**
 * Type-to-search court picker for assigning an existing unclaimed court.
 *
 * Replaces a plain <select>: production carries ~50 imported discovery courts,
 * so picking one meant scrolling a long native dropdown with no way to search.
 * Filters on name, city, municipality and address.
 */
export function CourtPicker({
  courts,
  value,
  onChange,
  disabled = false,
}: {
  courts: CourtDTO[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = "court-picker-list";

  const selected = courts.find((c) => c._id === value) ?? null;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courts;
    return courts.filter((c) =>
      [c.name, c.city, c.municipality, c.address].some((v) => v?.toLowerCase().includes(q))
    );
  }, [courts, query]);

  // Close when clicking away, so the panel doesn't stay open over the form.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  // Keep the highlighted option in range as the query narrows the list.
  useEffect(() => setActive(0), [query]);

  function choose(id: string) {
    onChange(id);
    setOpen(false);
    setQuery("");
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((i) => {
        const next = e.key === "ArrowDown" ? i + 1 : i - 1;
        return Math.max(0, Math.min(matches.length - 1, next));
      });
    } else if (e.key === "Enter") {
      if (open && matches[active]) {
        e.preventDefault();
        choose(matches[active]._id);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={boxRef} className="relative mt-1">
      {/* Trigger — shows the current selection until the field is focused.
          The whole row is clickable: hitting the padding either side of the text
          should open the list, not do nothing. */}
      <div
        onClick={() => {
          if (disabled) return;
          inputRef.current?.focus();
          setOpen(true);
        }}
        className={`flex items-center gap-2 rounded-lg border bg-surface-container-lowest px-3 py-2 transition-colors ${
          disabled ? "opacity-50" : "cursor-text border-outline focus-within:border-court-green"
        } ${open ? "border-court-green" : "border-outline"}`}
      >
        <Icon name="search" className="text-on-surface-variant text-base flex-shrink-0" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Search unclaimed courts"
          disabled={disabled}
          value={open ? query : selected ? `${selected.name} · ${selected.city}` : ""}
          placeholder={selected ? "" : "Search a court by name, city or address…"}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent border-none outline-none focus:ring-0 p-0 font-body-md text-body-md text-deep-ink placeholder:text-on-surface-variant/60"
        />
        {selected && !open && !disabled && (
          <span className="font-label-bold text-[10px] uppercase rounded-full px-2 py-0.5 bg-surface-variant text-deep-ink flex-shrink-0">
            {selected.isBookable ? "Bookable" : "Discovery"}
          </span>
        )}
        <Icon name="expand_more" className="text-on-surface-variant text-base flex-shrink-0" />
      </div>

      {open && !disabled && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 mt-1 w-full max-h-64 overflow-y-auto rounded-lg border border-outline-variant bg-surface-container-lowest shadow-hard-lg py-1"
        >
          {matches.length === 0 && (
            <li className="px-3 py-3 font-body-md text-sm text-on-surface-variant">
              No unclaimed court matches &ldquo;{query}&rdquo;.
            </li>
          )}
          {matches.map((c, i) => {
            const isSel = c._id === value;
            return (
              <li key={c._id} role="option" aria-selected={isSel}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(c._id)}
                  className={`w-full text-left px-3 py-2 flex items-center gap-2 transition-colors ${
                    i === active ? "bg-lime-soft" : "bg-transparent"
                  }`}
                >
                  <Icon
                    name="stadium"
                    className={`text-base flex-shrink-0 ${isSel ? "text-court-green" : "text-on-surface-variant"}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-body-md text-body-md text-deep-ink truncate">{c.name}</span>
                    <span className="block font-body-md text-xs text-on-surface-variant truncate">
                      {c.city}
                      {c.address ? ` · ${c.address}` : ""}
                    </span>
                  </span>
                  <span className="font-label-bold text-[10px] uppercase rounded-full px-2 py-0.5 bg-surface-variant text-deep-ink flex-shrink-0">
                    {c.isBookable ? "Bookable" : "Discovery"}
                  </span>
                  {isSel && <Icon name="check" className="text-court-green text-base flex-shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Count hint — tells the admin how big the pool is without opening it. */}
      {!open && (
        <p className="mt-1 font-body-md text-xs text-on-surface-variant">
          {courts.length} unclaimed court{courts.length === 1 ? "" : "s"} available
        </p>
      )}
    </div>
  );
}
