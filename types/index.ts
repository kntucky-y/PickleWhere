/** Plain (serialised) shapes returned by the API to client components. */

export type SurfaceType = "hard" | "wood" | "synthetic" | "concrete" | "acrylic";

export type PaymentMethodType = "GCASH" | "QRPH" | "INSTAPAY" | "MAYA";

export interface PaymentMethod {
  type: PaymentMethodType;
  accountName?: string;
  accountNumber?: string;
  qrUrl?: string;
}

export interface CourtDTO {
  _id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  city: string;
  municipality: string;
  coordinates: { lat: number; lng: number };
  pricePerHour: number;
  // Min/max hourly rate across the venue's units (from GET /api/courts/[id]) —
  // used to show a price range in Compare. Optional: the list endpoint omits them.
  priceMin?: number;
  priceMax?: number;
  surfaceType: SurfaceType;
  isIndoor: boolean;
  numberOfCourts: number;
  operatingHours: { open: string; close: string; days: string[] };
  amenities: string[];
  photos: string[];
  rating: number;
  reviewCount: number;
  reviewDigest?: ReviewDigestDTO;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  gcashNumber?: string;
  gcashName?: string;
  paymentMethods?: PaymentMethod[];
  isBookable: boolean;
  isActive: boolean;
}

/** AI-written "What players say" summary, cached on the court. */
export interface ReviewDigestDTO {
  summary: string;
  pros: string[];
  cons: string[];
  basedOn: number;
  generatedAt: string;
}

export interface ReviewDTO {
  _id: string;
  courtId: string;
  playerId?: string;
  playerName: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface CourtUnitDTO {
  _id: string;
  courtId: string;
  label: string;
  surfaceType: SurfaceType;
  isIndoor: boolean;
  pricing: { day: number; night: number; nightStart: number };
  isActive: boolean;
}

export interface SlotDTO {
  _id: string;
  courtId: string;
  unitId: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  maxBookings: number;
  currentBookings: number;
  isAvailable: boolean;
  /** Hour already started (or date already passed) in Cebu — unbookable, but
   *  shown differently from a booked slot so the two aren't confused. */
  isPast?: boolean;
  price: number;
}

export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export interface BookingDTO {
  _id: string;
  courtId: string | CourtDTO;
  unitId?: string;
  unitLabel?: string;
  bookingRef: string;
  date: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  amount: number;
  playerName: string;
  playerEmail: string;
  playerPhone: string;
  status: BookingStatus;
  paymentId?: string | PaymentDTO;
  notes?: string;
  createdAt: string;
}

export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface PaymentDTO {
  _id: string;
  bookingId: string;
  courtId: string;
  amount: number;
  gcashRef: string;
  screenshotUrl: string;
  status: PaymentStatus;
  rejectionReason?: string;
  createdAt: string;
}
