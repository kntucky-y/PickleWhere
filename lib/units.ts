import { connectDB } from "./db";
import CourtUnit from "@/models/CourtUnit";
import Court from "@/models/Court";

/** Keep a venue's denormalised numberOfCourts in step with its active units. */
export async function syncCourtCount(courtId: string) {
  await connectDB();
  const count = await CourtUnit.countDocuments({ courtId, isActive: true });
  await Court.findByIdAndUpdate(courtId, { numberOfCourts: count });
}
