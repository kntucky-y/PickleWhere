import mongoose, { Schema, Document } from "mongoose";

/**
 * Single user entity for everyone on PickleWhere, distinguished by role:
 *  - ADMIN:  platform administrator (no court).
 *  - OWNER:  court owner, scoped to exactly one court (courtId required).
 *  - PLAYER: optional player account for tracking bookings (no court).
 *
 * Replaces the former separate Admin and Player collections.
 */
export type UserRole = "ADMIN" | "OWNER" | "PLAYER";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  courtId?: mongoose.Types.ObjectId; // OWNER only
  phone?: string;
  isActive: boolean;
  /** Soft delete. An archived owner is hidden from the admin list but kept for
   *  the audit trail (their bookings/payments still reference them). */
  isArchived: boolean;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["ADMIN", "OWNER", "PLAYER"], default: "PLAYER" },
    // Required for OWNER, absent for ADMIN/PLAYER.
    courtId: {
      type: Schema.Types.ObjectId,
      ref: "Court",
      validate: {
        validator: function (this: IUser, v: mongoose.Types.ObjectId | undefined) {
          return this.role === "OWNER" ? !!v : !v;
        },
        message: "Owners must be linked to a court; admins and players must not be.",
      },
    },
    phone: { type: String },
    isActive: { type: Boolean, default: true },
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1 });

export default mongoose.models.User || mongoose.model<IUser>("User", UserSchema);
