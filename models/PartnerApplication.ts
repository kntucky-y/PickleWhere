import mongoose, { Schema, Document } from "mongoose";

/**
 * A court owner's request to join PickleWhere. Submitted from the public
 * "List your court" page; reviewed by platform admins who then onboard the
 * owner (create their account + venue).
 */
export type ApplicationStatus =
  | "PENDING"
  | "CONTACTED"
  | "APPROVED"
  | "REJECTED"
  | "ONBOARDED";

export interface IPartnerApplication extends Document {
  venueName: string;
  contactName: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  numberOfCourts?: number;
  message?: string;
  documents: string[]; // proof-of-ownership uploads (≥1, required)
  status: ApplicationStatus;
  /** Soft delete — keeps the application and its proof documents on file. */
  isArchived: boolean;
  archivedAt?: Date;
  // Set when an admin approves: the court this owner will manage.
  courtId?: mongoose.Types.ObjectId;
  // One-time owner-setup invite. Only the hash is stored; the raw token is emailed.
  inviteTokenHash?: string;
  invitedAt?: Date;
  inviteExpiresAt?: Date;
  // Set when the owner completes setup — consumes the invite (single-use).
  onboardedAt?: Date;
  ownerId?: mongoose.Types.ObjectId;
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
    address: { type: String, required: true, trim: true },
    numberOfCourts: { type: Number },
    message: { type: String },
    documents: {
      type: [String],
      required: true,
      validate: { validator: (v: string[]) => Array.isArray(v) && v.length > 0, message: "At least one document is required." },
    },
    status: {
      type: String,
      enum: ["PENDING", "CONTACTED", "APPROVED", "REJECTED", "ONBOARDED"],
      default: "PENDING",
    },
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date },
    courtId: { type: Schema.Types.ObjectId, ref: "Court" },
    inviteTokenHash: { type: String },
    invitedAt: { type: Date },
    inviteExpiresAt: { type: Date },
    onboardedAt: { type: Date },
    ownerId: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.models.PartnerApplication ||
  mongoose.model<IPartnerApplication>("PartnerApplication", PartnerApplicationSchema);
