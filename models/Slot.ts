import mongoose, { Schema, Document } from "mongoose";

export interface ISlot extends Document {
  courtId: mongoose.Types.ObjectId;
  unitId: mongoose.Types.ObjectId; // the individual court this slot belongs to
  date: string; // 'YYYY-MM-DD'
  startTime: string; // '09:00'
  endTime: string; // '10:00'
  durationHours: number;
  maxBookings: number;
  currentBookings: number;
  isAvailable: boolean;
  price: number;
}

const SlotSchema = new Schema<ISlot>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    unitId: { type: Schema.Types.ObjectId, ref: "CourtUnit", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    durationHours: { type: Number, default: 1 },
    maxBookings: { type: Number, default: 1 },
    currentBookings: { type: Number, default: 0 },
    isAvailable: { type: Boolean, default: true },
    price: { type: Number, required: true },
  },
  { timestamps: true }
);

SlotSchema.index({ courtId: 1, date: 1 });
SlotSchema.index({ unitId: 1, date: 1 });

export default mongoose.models.Slot || mongoose.model<ISlot>("Slot", SlotSchema);
