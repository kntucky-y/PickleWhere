import mongoose, { Schema, Document } from "mongoose";

export type AdminRole = "OWNER" | "STAFF";

export interface IAdmin extends Document {
  courtId: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  role: AdminRole;
  name: string;
  isActive: boolean;
  createdAt: Date;
}

const AdminSchema = new Schema<IAdmin>(
  {
    courtId: { type: Schema.Types.ObjectId, ref: "Court", required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["OWNER", "STAFF"], default: "STAFF" },
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.models.Admin ||
  mongoose.model<IAdmin>("Admin", AdminSchema);
