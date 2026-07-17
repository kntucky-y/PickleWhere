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
 * Upload a PRIVATE asset — a payment proof or a proof-of-ownership document.
 *
 * These are only ever shown to the court owner / platform admin, so they must not
 * be reachable by URL alone: `type: "authenticated"` makes Cloudinary reject any
 * request that isn't signed with our API secret (verified: unsigned → 401).
 *
 * PDFs must go up as `raw`. Cloudinary refuses to deliver a PDF stored under the
 * `image` resource type (a default account restriction), which is why partner PDFs
 * used to 401 for admins as well — `raw` + a signed URL delivers them.
 *
 * Returns an opaque id ("<resourceType>:<publicId>") to store; call signedUrl()
 * to turn it into a viewable link. Never store the signed URL itself.
 */
export async function uploadPrivate(
  dataUri: string,
  folder = "picklewhere/applications"
): Promise<string> {
  if (!isCloudinaryConfigured) {
    return `https://placehold.co/600x800/004B23/CCFF00/png?text=${encodeURIComponent("Document")}`;
  }
  const isPdf = dataUri.startsWith("data:application/pdf");
  const resourceType = isPdf ? "raw" : "image";
  const res = await cloudinary.uploader.upload(dataUri, {
    folder,
    resource_type: resourceType,
    type: "authenticated",
  });
  // raw keeps the extension in the public_id; image doesn't, and needs it to deliver.
  const id = resourceType === "raw" ? res.public_id : `${res.public_id}.${res.format}`;
  return `${resourceType}:${id}`;
}

/**
 * Turn a stored private id into a signed, viewable URL.
 *
 * Records created before proofs were made private hold a plain https URL — those
 * are already public and are passed through unchanged, so old rows keep working.
 */
export function signedUrl(stored?: string | null): string {
  if (!stored) return "";
  if (/^https?:\/\//.test(stored)) return stored; // legacy public asset
  const sep = stored.indexOf(":");
  if (sep === -1 || !isCloudinaryConfigured) return stored;
  const resourceType = stored.slice(0, sep);
  const publicId = stored.slice(sep + 1);
  return cloudinary.url(publicId, {
    type: "authenticated",
    resource_type: resourceType,
    sign_url: true,
    secure: true,
  });
}

export default cloudinary;
