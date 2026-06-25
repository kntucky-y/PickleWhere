import mongoose, { Schema, Document } from "mongoose";

/**
 * Optional player accounts. Booking remains possible as a guest (by email);
 * registering simply lets a player track their bookings under one login.
 */
export interface IPlayer extends Document {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string;
  createdAt: Date;
}

const PlayerSchema = new Schema<IPlayer>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.Player ||
  mongoose.model<IPlayer>("Player", PlayerSchema);
