import { UPLOAD_PROFILES, type UploadProfile } from "@/lib/security/upload-limits";
import { validateUploadedFile } from "@/lib/security/file-content";

export type ValidatedDocumentUpload =
  | { ok: true; file: File; buffer: Buffer; detectedMime: string }
  | { ok: false; status: number; error: string };

/**
 * Reads the one document accepted by these extraction endpoints and validates
 * the file's actual content, not just the filename or browser MIME type.
 */
export async function readValidatedDocumentUpload(
  request: Request,
  profile: UploadProfile = UPLOAD_PROFILES.ocrExtract,
): Promise<ValidatedDocumentUpload> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return { ok: false, status: 400, error: "Invalid multipart/form-data request." };
  }

  const uploaded = formData.get("file");
  if (!(uploaded instanceof File)) {
    return { ok: false, status: 400, error: "No uploaded file was provided." };
  }

  const checked = await validateUploadedFile(uploaded, profile);
  if (!checked.ok) {
    return { ok: false, status: checked.status, error: checked.error };
  }

  const file = new File(
    [new Uint8Array(checked.buffer)],
    uploaded.name.replace(/[^a-zA-Z0-9._-]/g, "_"),
    { type: checked.detectedMime },
  );

  return {
    ok: true,
    file,
    buffer: checked.buffer,
    detectedMime: checked.detectedMime,
  };
}
