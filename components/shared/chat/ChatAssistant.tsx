"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import axios from "axios";
import { CHAT_HISTORY, CHAT_MAX_CHARS, type ChatMessage, type ChatReply } from "@/lib/chatTypes";
import { cn } from "@/lib/utils";
import type { LatLng } from "@/lib/geo";
import { LocationError, requestDeviceLocation } from "@/lib/deviceLocation";
import { Icon } from "@/components/shared/Icon";
import { SidePanel } from "@/components/shared/ui/SidePanel";
import { buttonClass } from "@/components/shared/ui/Button";
import { Spinner } from "@/components/shared/ui/Spinner";
import { ChatReplyView } from "./ChatReplyView";

type Turn = { id: number; role: "user"; text: string } | { id: number; role: "assistant"; reply: ChatReply };

const EXAMPLES = ["Courts near me", "Indoor courts in Cebu City", "Book a court tomorrow from 3 to 5 PM"];
const HERE_EXAMPLES = ["Book this court tomorrow at 5 PM", "What do players say about this court?", "Is it open tonight?"];
const FAILED = "Something went wrong reaching the assistant. Check your connection and try again.";

// Pages that already have their own way to search or are mid-booking.
function hiddenOn(path: string) {
  return path === "/courts" || path.startsWith("/checkout") || /^\/courts\/[^/]+\/book/.test(path);
}

/**
 * "Ask PickleWhere": a chat that finds courts, sums up what players say and
 * sets up a booking. Every fact in a reply comes from the server; a booking
 * is only made when the player confirms the card, and paying is up to them.
 */
export function ChatAssistant() {
  const pathname = usePathname() ?? "";
  const here = pathname.match(/^\/courts\/([a-z0-9-]+)$/)?.[1] ?? null;

  const [open, setOpen] = useState(false);
  const [focusSel, setFocusSel] = useState("[data-chat-input]");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState(FAILED);
  // Turn id → the booking its card made. Kept here, not in the card, because
  // the panel unmounts on checkout and the card would come back bookable.
  const [booked, setBooked] = useState<Record<number, string>>({});
  // Only set when the player taps "Use my location"; it lives in this tab's
  // memory and goes with each message until they tap Stop or start over.
  const [location, setLocation] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const nextId = useRef(0);
  // Bumped on Start over, so a reply still in flight for the old chat is dropped.
  const generation = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  const ask = useCallback(
    async (history: Turn[], loc: LatLng | null) => {
      const gen = generation.current;
      setStatus("loading");
      // A "share your location" prompt carries nothing the server needs, and
      // leaving it out means the question it answered is asked again as is.
      const messages: ChatMessage[] = history
        .filter((t) => t.role === "user" || !t.reply.askLocation)
        .slice(-CHAT_HISTORY)
        .map((t) => ({
          role: t.role,
          text: (t.role === "user" ? t.text : t.reply.text).slice(0, 1000),
        }));
      try {
        const { data } = await axios.post<{ reply: ChatReply }>("/api/ai/chat", { messages, court: here, location: loc });
        if (gen !== generation.current) return;
        setTurns((prev) => [...prev, { id: nextId.current++, role: "assistant", reply: data.reply }]);
        setStatus("idle");
      } catch (e) {
        if (gen !== generation.current) return;
        const said = axios.isAxiosError<{ error?: string }>(e) ? e.response?.data?.error : undefined;
        setError(said ?? FAILED);
        setStatus("error");
      }
    },
    [here]
  );

  const send = (text: string) => {
    const t = text.replace(/\s+/g, " ").trim().slice(0, CHAT_MAX_CHARS);
    if (!t || status === "loading") return;
    const history: Turn[] = [...turns, { id: nextId.current++, role: "user", text: t }];
    setTurns(history);
    setDraft("");
    void ask(history, location);
  };

  const shareLocation = async () => {
    if (locating || status === "loading") return;
    const gen = generation.current;
    setLocating(true);
    setLocError(null);
    try {
      const loc = await requestDeviceLocation();
      if (gen !== generation.current) return;
      setLocation(loc);
      void ask(turns, loc);
    } catch (e) {
      if (gen !== generation.current) return;
      setLocError(e instanceof LocationError ? e.message : "Couldn't find your location. Try again.");
    } finally {
      setLocating(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  const startOver = () => {
    generation.current++;
    setTurns([]);
    setBooked({});
    setLocation(null);
    setLocError(null);
    setStatus("idle");
    setDraft("");
  };

  // Keep the newest turn in view: a player's message at the bottom, a reply
  // from its first line, so a tall card doesn't scroll its question away.
  const lastTurn = turns[turns.length - 1];
  useEffect(() => {
    const box = logRef.current;
    if (!box || !lastTurn) return;
    const el = box.querySelector<HTMLElement>(`[data-turn="${lastTurn.id}"]`);
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = lastTurn.role === "assistant" ? el.offsetTop - 16 : box.scrollHeight;
    box.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
  }, [lastTurn]);

  // Status rows (typing, error) sit after the last turn; reveal them too.
  useEffect(() => {
    const box = logRef.current;
    if (box && status !== "idle") box.scrollTo({ top: box.scrollHeight, behavior: "auto" });
  }, [status]);

  if (hiddenOn(pathname)) return null;

  const latestAssistant = [...turns].reverse().find((t) => t.role === "assistant");
  const chips =
    status === "loading"
      ? []
      : latestAssistant && latestAssistant === lastTurn
        ? latestAssistant.reply.suggestions
        : [];

  return (
    <>
      <button
        type="button"
        onClick={() => {
          // Phones get the keyboard only when they tap the box, so the opening
          // view isn't half hidden behind it.
          setFocusSel(window.matchMedia("(pointer: fine)").matches ? "[data-chat-input]" : "[data-close]");
          setOpen(true);
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="pw-chat"
        aria-label="Ask PickleWhere"
        className={cn(
          "fixed right-4 z-30 inline-flex h-14 items-center justify-center gap-2 rounded-full bg-court-green-fixed text-white shadow-hard",
          "w-14 sm:w-auto sm:px-5 transition duration-200 ease-soft motion-safe:hover:-translate-y-0.5 hover:bg-court-green-fixed/90",
          // On a court page below lg the sticky "Check availability" bar owns the bottom edge.
          here ? "bottom-24 lg:bottom-6" : "bottom-4 sm:bottom-6",
          "sm:right-6"
        )}
      >
        <Icon name="auto_awesome" className="text-[24px] text-pickle-volt" />
        <span className="hidden font-button-text text-button-text uppercase sm:inline">Ask PickleWhere</span>
      </button>

      <SidePanel open={open} onClose={close} title="Ask PickleWhere" initialFocus={focusSel} id="pw-chat">
        <div
          ref={logRef}
          role="log"
          aria-label="Conversation"
          className="relative flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
        >
          {turns.length === 0 && (
            <div className="space-y-4">
              <p className="font-body-md text-body-md text-deep-ink">
                {here
                  ? "Ask me about this court, or tell me when you'd like to play and I'll check what's open."
                  : "Ask me to find a court, tell you what players say about one, or set up a booking. You pay the court yourself."}
              </p>
              <Suggestions items={here ? HERE_EXAMPLES : EXAMPLES} onPick={send} />
            </div>
          )}

          {turns.map((t) => (
            <div key={t.id} data-turn={t.id} className="animate-card-in">
              {t.role === "user" ? (
                <p className="ml-auto w-fit max-w-[85%] break-words rounded-2xl rounded-br-md bg-court-green-fixed px-4 py-2.5 font-body-md text-body-md text-white">
                  {t.text}
                </p>
              ) : (
                <>
                  <ChatReplyView
                    reply={t.reply}
                    bookingId={booked[t.id] ?? null}
                    onBooked={(bookingId) => {
                      setBooked((prev) => ({ ...prev, [t.id]: bookingId }));
                      close();
                    }}
                  />
                  {t.reply.askLocation && t === lastTurn && !location && (
                    <div className="mt-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => void shareLocation()}
                        disabled={locating || status === "loading"}
                        className={buttonClass("primary", "sm", "gap-2 disabled:opacity-60")}
                      >
                        {locating ? <Spinner /> : <Icon name="my_location" className="text-[18px]" />}
                        {locating ? "Finding you" : "Use my location"}
                      </button>
                      <p className="font-body-md text-xs text-on-surface-variant">
                        Only used to sort courts by distance. It isn&apos;t saved.
                      </p>
                      {locError && (
                        <p role="alert" className="font-body-md text-sm text-error">
                          {locError}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          ))}

          {status === "loading" && (
            <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border border-outline-variant bg-surface-container-lowest px-4 py-3.5">
              <span className="sr-only">PickleWhere is thinking</span>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  aria-hidden
                  className="h-2 w-2 rounded-full bg-on-surface-variant motion-safe:animate-pulse"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
          )}

          {status === "error" && (
            <div role="alert" className="rounded-2xl border border-error/40 bg-error/10 px-4 py-3">
              <p className="font-body-md text-body-md text-error">{error}</p>
              <button
                type="button"
                onClick={() => void ask(turns, location)}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 font-label-bold text-label-bold uppercase text-deep-ink hover:underline"
              >
                <Icon name="refresh" className="text-[18px]" />
                Try again
              </button>
            </div>
          )}

          {chips.length > 0 && <Suggestions items={chips} onPick={send} />}
        </div>

        <form onSubmit={onSubmit} className="border-t border-outline-variant px-4 pb-4 pt-3 sm:px-6">
          {location && (
            <div className="mb-2 flex items-center gap-1.5 font-body-md text-xs text-on-surface-variant">
              <Icon name="my_location" className="text-[16px] text-court-green" />
              <span>Using your location to sort courts by distance</span>
              <button
                type="button"
                onClick={() => setLocation(null)}
                className="ml-auto shrink-0 rounded-full px-1 py-1 font-label-bold uppercase text-court-green hover:underline"
              >
                Stop
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <label htmlFor="pw-chat-input" className="sr-only">
              Message
            </label>
            <input
              id="pw-chat-input"
              data-chat-input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={CHAT_MAX_CHARS}
              autoComplete="off"
              enterKeyHint="send"
              placeholder={here ? "Book this court tomorrow at 5 PM" : "Book a court tomorrow from 3 to 5 PM"}
              className="h-11 min-w-0 flex-1 rounded-full border border-outline bg-surface-container-lowest px-4 font-body-md text-body-md text-deep-ink outline-none transition-colors placeholder:text-on-surface-variant/60 focus:border-court-green focus:ring-2 focus:ring-court-green/20"
            />
            <button
              type="submit"
              disabled={!draft.trim() || status === "loading"}
              aria-label="Send"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-court-green-fixed text-white transition duration-200 ease-soft hover:bg-court-green-fixed/90 motion-safe:active:scale-95 disabled:opacity-40"
            >
              <Icon name="send" className="text-[20px]" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 font-body-md text-xs text-on-surface-variant">
            <span>AI can get things wrong. Check the booking card before you pay.</span>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={startOver}
                className="shrink-0 rounded-full px-1 py-1 font-label-bold uppercase text-court-green hover:underline"
              >
                Start over
              </button>
            )}
          </div>
        </form>
      </SidePanel>
    </>
  );
}

function Suggestions({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onPick(s)}
          className="min-h-10 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-left font-body-md text-sm text-deep-ink transition-colors duration-200 hover:border-court-green hover:text-court-green"
        >
          {s}
        </button>
      ))}
    </div>
  );
}
