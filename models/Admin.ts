import mongoose, { Schema, Document } from "mongoose";

/**
 * Operator accounts. Two kinds:
 *  - ADMIN: platform administrator, not tied to a court (courtId is empty).
 *  - OWNER: court owner, scoped to exactly one court (courtId required).
 */
export type AdminRole = "ADMIN" | "OWNER";

export interface IAdmin extends Document {
  courtId?: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  role: AdminRole;
  name: string;
  isActive: boolean;
  createdAt: Date;
}

const AdminSchema = new Schema<IAdmin>(
  {
    // Required for OWNER, absent for platform ADMIN.
    courtId: {
      type: Schema.Types.ObjectId,
      ref: "Court",
      validate: {
        validator: function (this: IAdmin, v: mongoose.Types.ObjectId | undefined) {
          return this.role === "ADMIN" ? !v : !!v;
        },
        message: "Owners must be linked to a court; admins must not be.",
      },
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["ADMIN", "OWNER"], default: "OWNER" },
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Admin ||
  mongoose.model<IAdmin>("Admin", AdminSchema);
