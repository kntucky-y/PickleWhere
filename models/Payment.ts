import mongoose, { Schema, Document } from "mongoose";

export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface IPayment extends Document {
  bookingId: mongoose.Types.ObjectId;
  courtId: mongoose.Types.ObjectId;
  amount: number;
  gcashRef: string;
  screenshotUrl: string;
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
    screenshotUrl: { type: String, required: true },
    status: {
      type: String,
      enum: ["PENDING", "VERIFIED", "REJECTED"],
      default: "PENDING",
    },
    verifiedAt: { type: Date },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "Admin" },
    rejectionReason: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.Payment ||
  mongoose.model<IPayment>("Payment", PaymentSchema);
