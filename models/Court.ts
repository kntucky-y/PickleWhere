import mongoose, { Schema, Document } from "mongoose";

export interface ICourt extends Document {
  name: string;
  slug: string;
  description: string;
  address: string;
  city: string;
  municipality: string;
  coordinates: { lat: number; lng: number };
  pricePerHour: number;
  surfaceType: "hard" | "wood" | "synthetic" | "concrete" | "acrylic";
  isIndoor: boolean;
  numberOfCourts: number;
  operatingHours: { open: string; close: string; days: string[] };
  amenities: string[];
  photos: string[];
  rating: number;
  reviewCount: number;
  /** AI summary of the reviews — a derived cache like rating (lib/reviewDigest.ts). */
  reviewDigest?: {
    summary: string;
    pros: string[];
    cons: string[];
    /** How many commented reviews it was written from. */
    basedOn: number;
    /** Hash of the reviews it was written from, so an unchanged set isn't re-sent. */
    sourceHash: string;
    generatedAt: Date;
  };
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  /** Legacy GCash details (kept for back-compat; superseded by paymentMethods). */
  gcashNumber?: string;
  gcashName?: string;
  /** Accepted payment options shown to players at checkout (each can carry a QR image). */
  paymentMethods: {
    type: "GCASH" | "QRPH" | "INSTAPAY" | "MAYA";
    accountName?: string;
    accountNumber?: string;
    qrUrl?: string;
  }[];
  /** Whether the operator has joined PickleWhere (bookable) or is discovery-only. */
  isBookable: boolean;
  adminId?: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentMethodSchema = new Schema(
  {
    type: { type: String, enum: ["GCASH", "QRPH", "INSTAPAY", "MAYA"], required: true },
    accountName: { type: String },
    accountNumber: { type: String },
    qrUrl: { type: String },
  },
  { _id: false }
);

const CourtSchema = new Schema<ICourt>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: "" },
    address: { type: String, required: true },
    city: { type: String, required: true },
    municipality: { type: String, required: true },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    pricePerHour: { type: Number, required: true },
    surfaceType: {
      type: String,
      enum: ["hard", "wood", "synthetic", "concrete", "acrylic"],
      default: "hard",
    },
    isIndoor: { type: Boolean, default: false },
    numberOfCourts: { type: Number, default: 1 },
    operatingHours: {
      open: { type: String, default: "07:00" },
      close: { type: String, default: "21:00" },
      days: [{ type: String }],
    },
    amenities: [{ type: String }],
    photos: [{ type: String }],
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    reviewDigest: {
      type: new Schema(
        {
          summary: { type: String, required: true },
          pros: [{ type: String }],
          cons: [{ type: String }],
          basedOn: { type: Number, required: true },
          sourceHash: { type: String, required: true },
          generatedAt: { type: Date, required: true },
        },
        { _id: false }
      ),
      default: undefined,
    },
    contactName: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    contactEmail: { type: String, default: "" },
    gcashNumber: { type: String },
    gcashName: { type: String },
    paymentMethods: { type: [PaymentMethodSchema], default: [] },
    isBookable: { type: Boolean, default: true },
    adminId: { type: Schema.Types.ObjectId, ref: "User" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

CourtSchema.index({ city: 1, municipality: 1 });
CourtSchema.index({ pricePerHour: 1 });
// Common public queries: filter by active + city/price, and sort by rating.
CourtSchema.index({ isActive: 1, city: 1, pricePerHour: 1 });
CourtSchema.index({ isActive: 1, rating: -1 });

export default mongoose.models.Court ||
  mongoose.model<ICourt>("Court", CourtSchema);
