import mongoose, { Schema, Document } from "mongoose";

/**
 * An individual playing court within a venue (Court). A venue can hold several
 * units, each with its own type and day/night pricing — e.g. "Court 1" indoor
 * hard with night rates, "Court 2" outdoor concrete at a flat rate.
 */
export interface ICourtUnit extends Document {
  courtId: mongoose.Types.ObjectId; // parent venue
  label: string; // "Court 1"
  surfaceType: "hard" | "wood" | "synthetic" | "concrete" | "acrylic";
  isIndoor: boolean;
  pricing: {
    day: number; // rate before nightStart
    night: number; // rate from nightStart onward (== day when no night pricing)
    nightStart: number; // hour 0–23 when night pricing begins (default 18 = 6 PM)
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CourtUnitSchema = new Schema<ICourtUnit>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    label: { type: String, required: true, trim: true },
    surfaceType: {
      type: String,
      enum: ["hard", "wood", "synthetic", "concrete", "acrylic"],
      default: "hard",
    },
    isIndoor: { type: Boolean, default: false },
    pricing: {
      day: { type: Number, required: true },
      night: { type: Number, required: true },
      nightStart: { type: Number, default: 18, min: 0, max: 23 },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

CourtUnitSchema.index({ courtId: 1 });

export default mongoose.models.CourtUnit ||
  mongoose.model<ICourtUnit>("CourtUnit", CourtUnitSchema);
