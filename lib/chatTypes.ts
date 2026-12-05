/**
 * What the chat assistant (POST /api/ai/chat) sends and returns. Shared by the
 * route and the chat panel, so nothing here may touch the server.
 *
 * Every field of a reply is built by the server from the database. The model
 * only reads the player's words into fields (lib/aiChat.ts); it never writes a
 * price, a time or a court here.
 */

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

/** A court as a chat card: enough to recognise it and open its page. */
export interface ChatCourt {
  slug: string;
  name: string;
  city: string;
  rating: number;
  reviewCount: number;
  pricePerHour: number;
  isIndoor: boolean;
  isBookable: boolean;
  /** From the player, when they shared their location; else null. */
  distanceKm: number | null;
  /** Where the card links: the court page, with ?date= when a day was asked. */
  href: string;
}

/** "What players say", copied from the court's cached review summary. */
export interface ChatSummary {
  courtName: string;
  text: string;
  pros: string[];
  cons: string[];
  basedOn: number;
}

/**
 * A booking the server checked against live availability. Nothing is booked
 * until the player confirms it on the card, which posts to POST /api/bookings —
 * and that re-checks the time and the price itself.
 */
export interface ChatProposal {
  courtId: string;
  courtSlug: string;
  courtName: string;
  unitId: string;
  unitLabel: string;
  date: string;
  startTime: string;
  hours: number;
  dateLabel: string;
  timeLabel: string;
  total: number;
}

export interface ChatReply {
  text: string;
  courts: ChatCourt[];
  summary: ChatSummary | null;
  proposal: ChatProposal | null;
  /** Quick replies; tapping one sends its text as the player's next message. */
  suggestions: string[];
  link: { href: string; label: string } | null;
  /** The answer needs the player's location: the panel offers to share it and asks again. */
  askLocation: boolean;
}

/** Longest message the player may send, and how much history goes back to the server. */
export const CHAT_MAX_CHARS = 300;
export const CHAT_HISTORY = 8;
