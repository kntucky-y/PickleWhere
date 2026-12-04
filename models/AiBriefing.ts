import mongoose, { Schema, Document } from "mongoose";

/**
 * Cached AI output for an operator dashboard's "Today at a glance" card, one
 * document per scope ("court:<id>" for an owner's court, "platform" for admins):
 * the headline and the order of the rows.
 *
 * Derived data like `Court.reviewDigest`: rewritten when the facts behind it
 * change (`sourceHash`), never edited by hand. It holds only the model's
 * sentence about counts and times plus fact keys — no names, contact details or
 * references — so it carries no personal data.
 */
export interface IAiBriefing extends Document {
  scope: string;
  sourceHash: string;
  headline: string;
  order: string[];
  generatedAt: Date;
}

const AiBriefingSchema = new Schema<IAiBriefing>({
  scope: { type: String, required: true, unique: true },
  sourceHash: { type: String, required: true },
  headline: { type: String, required: true },
  order: { type: [String], default: [] },
  generatedAt: { type: Date, required: true },
});

export default mongoose.models.AiBriefing || mongoose.model<IAiBriefing>("AiBriefing", AiBriefingSchema);
