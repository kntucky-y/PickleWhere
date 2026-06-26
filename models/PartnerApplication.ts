import mongoose, { Schema, Document } from "mongoose";

/**
 * A court owner's request to join PickleWhere. Submitted from the public
 * "List your court" page; reviewed by platform admins who then onboard the
 * owner (create their account + venue).
 */
export type ApplicationStatus = "PENDING" | "CONTACTED" | "APPROVED" | "REJECTED";

export interface IPartnerApplication extends Document {
  venueName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  numberOfCourts?: number;
  message?: string;
  status: ApplicationStatus;
  createdAt: Date;
  updatedAt: Date;
}

const PartnerApplicationSchema = new Schema<IPartnerApplication>(
  {
    venueName: { type: String, required: true, trim: true },
    contactName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String },
    numberOfCourts: { type: Number },
    message: { type: String },
    status: {
      type: String,
      enum: ["PENDING", "CONTACTED", "APPROVED", "REJECTED"],
      default: "PENDING",
    },
  },
  { timestamps: true }
);

export default mongoose.models.PartnerApplication ||
  mongoose.model<IPartnerApplication>("PartnerApplication", PartnerApplicationSchema);
