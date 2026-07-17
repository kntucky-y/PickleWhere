import mongoose, { Schema, Document } from "mongoose";

export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface IPayment extends Document {
  bookingId: mongoose.Types.ObjectId;
  courtId: mongoose.Types.ObjectId;
  amount: number;
  gcashRef: string;
  /** Legacy: a public Cloudinary URL. New proofs use screenshotId instead. */
  screenshotUrl?: string;
  /** Private Cloudinary id — resolve with signedUrl() before showing it. */
  screenshotId?: string;
  status: PaymentStatus;
  verifiedAt?: Date;
  verifiedBy?: mongoose.Types.ObjectId;
  rejectionReason?: string;
  createdAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: "Booking", required: true },
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    amount: { type: Number, required: true },
    gcashRef: { type: String, required: true },
    // Not required: rows created before proofs were private have screenshotUrl,
    // rows created after have screenshotId.
    screenshotUrl: { type: String },
    screenshotId: { type: String },
    status: {
      type: String,
      enum: ["PENDING", "VERIFIED", "REJECTED"],
      default: "PENDING",
    },
    verifiedAt: { type: Date },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

// Payment had no indexes at all, so every read was a collection scan — including
// the owner's verification queue, which the dashboard re-runs on each poll.
// The owner queue: find({courtId, status:"PENDING"}), sorted first-come-first-served.
PaymentSchema.index({ courtId: 1, status: 1, createdAt: 1 });
// Releasing a cancelled booking's payment: updateMany({bookingId, status:"PENDING"}).
PaymentSchema.index({ bookingId: 1 });
// Platform-admin queue across every court: find({status:"PENDING"}).
PaymentSchema.index({ status: 1 });

export default mongoose.models.Payment ||
  mongoose.model<IPayment>("Payment", PaymentSchema);
