import { v2 as cloudinary } from "cloudinary";
import { env, isCloudinaryConfigured } from "./env";

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Upload a base64 data URI (or remote URL) to Cloudinary and return the secure
 * URL. When Cloudinary keys are absent (local dev before keys are wired), this
 * returns a deterministic placeholder so the booking/payment flow still works.
 */
export async function uploadImage(
  dataUri: string,
  folder = "picklewhere"
): Promise<string> {
  if (!isCloudinaryConfigured) {
    return `https://placehold.co/600x800/004B23/CCFF00/png?text=${encodeURIComponent(
      "Uploaded\\n" + folder
    )}`;
  }
  const res = await cloudinary.uploader.upload(dataUri, { folder });
  return res.secure_url;
}

/**
 * Upload a supporting document (image or PDF) and return its URL. Uses
 * resource_type "auto" so PDFs are accepted, not just images.
 */
export async function uploadDocument(
  dataUri: string,
  folder = "picklewhere/applications"
): Promise<string> {
  if (!isCloudinaryConfigured) {
    return `https://placehold.co/600x800/004B23/CCFF00/png?text=${encodeURIComponent("Document")}`;
  }
  const res = await cloudinary.uploader.upload(dataUri, { folder, resource_type: "auto" });
  return res.secure_url;
}

export default cloudinary;
