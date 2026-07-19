import mongoose, { Schema, Document } from "mongoose";

/**
 * An owner-defined closed time range for one court (unit) on one date. Every
 * operating hour is bookable unless a Blackout covers it (or a booking does).
 * Replaces the old per-hour Slot "isAvailable=false" toggle.
 */
export interface IBlackout extends Document {
  courtId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId;
  date: string; // 'YYYY-MM-DD'
  startTime: string; // 'HH:00'
  endTime: string; // 'HH:00'
  reason?: string;
  /** Soft delete — reopening an hour archives the blackout instead of erasing
   *  it, so the closure history survives. Availability counts active ones only. */
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BlackoutSchema = new Schema<IBlackout>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    unitId: { type: Schema.Types.ObjectId, ref: "CourtUnit", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    reason: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

BlackoutSchema.index({ unitId: 1, date: 1, isActive: 1 });

export default mongoose.models.Blackout ||
  mongoose.model<IBlackout>("Blackout", BlackoutSchema);
