// API Route: Upload Document
// POST /api/documents/upload
// Uses Supabase Storage (works on BOTH local AND Vercel)
// Files are encrypted with AES-256-GCM BEFORE upload — owner cannot read stored files

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  generateStandardizedFilename,
  isValidFileType,
  getFileExtension,
} from "@/lib/document-vault/file-utils";
import { generateDocumentId, getNextVersionNumber } from "@/lib/document-vault/storage-client";
import { DocumentDatabaseStorage } from "@/lib/document-vault/storage-database";
import { calculateExpirationDate } from "@/lib/document-vault/expiration-tracker";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import { UploadedDocument, DocumentRole, DocumentCategory } from "@/lib/document-vault/types";
import { isDocumentApplicableToJourney } from "@/lib/document-vault/journey-mapping";
import { isDocumentShareableAcrossCandidates } from "@/lib/document-vault/candidate-sharing";
import { findCandidateForJourneyKey } from "@/lib/candidate/candidateKeys";
import { buildApplicantRoster } from "@/lib/journey/applicantHelpers";
import { isF4JourneyType } from "@/lib/journey/f4ApplicantProjection";
import type { CandidateProfile } from "@/types/candidate";
import { createClient as createClientJs } from "@supabase/supabase-js";
import { encryptFile } from "@/lib/document-vault/file-encryption";
import { assertRequestBodySize } from "@/lib/security/request-body";
import { validateUploadedFile } from "@/lib/security/file-content";
import { UPLOAD_PROFILES } from "@/lib/security/upload-limits";
import { requireActiveSession } from "@/lib/security/session-guard";

// NVC/USCIS file size limit (4MB)
const NVC_FILE_SIZE_LIMIT = 4 * 1024 * 1024;
// Python backend URL for PDF compression
const COMPRESSION_API_URL = (
  process.env.COMPRESSION_API_URL ?? "http://127.0.0.1:8000/api/v1"
).replace("://localhost:", "://127.0.0.1:");

/**
 * Get Supabase client with SERVICE ROLE key (bypasses RLS)
 */
function getStorageSupabase() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase credentials not configured");
  }
  // Service role key bypasses RLS
  return createClientJs(supabaseUrl, serviceRoleKey);
}

/**
 * Upload file to Supabase Storage
 */
async function uploadToStorage(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  userId: string,
  documentId: string
): Promise<{ success: boolean; storagePath?: string; error?: string }> {
  try {
    const supabase = getStorageSupabase();
    const bucketName = "document-vault";
    const storagePath = `${userId}/${documentId}/${fileName}`;

    const { error } = await supabase.storage.from(bucketName).upload(storagePath, buffer, {
      contentType: mimeType,
      upsert: false,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, storagePath };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Upload failed",
    };
  }
}

/**
 * Compress PDF file using Python backend
 */
async function compressPdf(
  buffer: Buffer,
  filename: string
): Promise<{ success: boolean; buffer?: Buffer; error?: string }> {
  try {
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(buffer)], {
      type: "application/pdf",
    });
    formData.append("file", blob, filename);

    const response = await fetch(`${COMPRESSION_API_URL}/compress`, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: "Compression failed" }));
      return {
        success: false,
        error: errorData.detail || "Compression failed",
      };
    }

    const compressedBlob = await response.blob();
    const compressedBuffer = Buffer.from(await compressedBlob.arrayBuffer());

    return { success: true, buffer: compressedBuffer };
  } catch (error) {
    console.error("PDF compression error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Compression failed",
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const supabase = await createClient();
    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;
    const { user } = sessionGuard.context;

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const documentDefId = formData.get("documentDefId") as string;
    const role = formData.get("role") as DocumentRole;
    const personName = formData.get("personName") as string;
    const caseId = formData.get("caseId") as string | undefined;
    const expirationDateStr = formData.get("expirationDate") as string | undefined;
    const notes = formData.get("notes") as string | undefined;
    const journeyId = formData.get("journeyId") as string | undefined;
    const rawApplicantId = formData.get("applicantId");
    const applicantId =
      typeof rawApplicantId === "string" && rawApplicantId.trim()
        ? rawApplicantId.trim()
        : null;
    const shareWithJourneyIdsStr = formData.get("shareWithJourneyIds") as string | undefined;

    let shareWithJourneyIds: string[] = [];
    if (shareWithJourneyIdsStr) {
      try {
        const tooLarge = assertRequestBodySize(request);
        if (tooLarge) return tooLarge;

        shareWithJourneyIds = JSON.parse(shareWithJourneyIdsStr);
      } catch (e) {
        console.error("Failed to parse shareWithJourneyIds:", e);
      }
    }

    // Validate required fields — Document Vault is strictly tied to an active journey
    if (!file || !documentDefId || !role || !personName || !journeyId) {
      return NextResponse.json(
        { error: "Missing required fields: Document Vault uploads strictly require an active journey." },
        { status: 400 }
      );
    }

    // Verify journey exists and belongs to the authenticated user
    const { data: journeyRow, error: journeyError } = await supabase
      .from("journeys")
      .select("id, journey_type")
      .eq("id", journeyId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (journeyError || !journeyRow) {
      return NextResponse.json(
        { error: "Invalid journey. Document Vault is strictly tied to an active journey." },
        { status: 403 }
      );
    }

    let effectivePersonName = personName;
    if (applicantId) {
      if (!isF4JourneyType(journeyRow.journey_type)) {
        return NextResponse.json(
          { error: "Applicant-scoped document uploads are only supported on F-4 journeys." },
          { status: 400 }
        );
      }
      const { data: profileRow, error: profileError } = await supabase
        .from("user_profiles")
        .select("profile_details")
        .eq("id", user.id)
        .maybeSingle();

      if (profileError) {
        return NextResponse.json({ error: profileError.message }, { status: 500 });
      }

      const roster: CandidateProfile[] = Array.isArray(
        (profileRow?.profile_details as Record<string, unknown> | undefined)?.candidates
      )
        ? ((profileRow!.profile_details as Record<string, unknown>)
            .candidates as CandidateProfile[])
        : [];
      const candidate = findCandidateForJourneyKey(roster, journeyRow.journey_type);
      const validApplicant = candidate
        ? buildApplicantRoster(candidate).find(
            (a) => a.id === applicantId && !a.removed && a.status !== "removed"
          )
        : undefined;

      if (!validApplicant) {
        return NextResponse.json(
          { error: "Applicant not found or removed on this F-4 journey." },
          { status: 400 }
        );
      }
      if (validApplicant.fullName?.trim()) {
        effectivePersonName = validApplicant.fullName.trim();
      }
    }

    // Fast reject on declared MIME/extension (keep — cheap first pass)
    const fileTypeValidation = isValidFileType(file.name, file.type);
    if (!fileTypeValidation.valid) {
      return NextResponse.json({ error: fileTypeValidation.message }, { status: 400 });
    }

    // Magic-byte validation (authoritative)
    const checked = await validateUploadedFile(file, UPLOAD_PROFILES.vault);
    if (!checked.ok) {
      return NextResponse.json({ error: checked.error }, { status: checked.status });
    }

    // Find document definition
    let documentDef = ALL_DOCUMENTS.find((d) => d.id === documentDefId);

    // If not found in static list, check if it's a dynamic sponsor/household member definition
    if (!documentDef) {
      const baseIds = [
        "joint-i864",
        "joint-tax-returns",
        "joint-w2",
        "joint-employment-letter",
        "joint-pay-stubs",
        "joint-assets",
        "joint-citizenship-proof",
        "i-864a-contract",
        "household-member-income",
        "household-member-residence",
        "hh-marriage",
        "hh-id",
        "hh-birth",
        "hh-family-link",
      ];
      for (const baseId of baseIds) {
        if (documentDefId.startsWith(baseId)) {
          const baseDoc = ALL_DOCUMENTS.find((d) => d.id === baseId);
          if (baseDoc) {
            let customName = baseDoc.name;
            if (documentDefId.includes("-joint-sponsor-")) {
              const match = documentDefId.match(/-joint-sponsor-(\d+)/);
              const index = match ? match[1] : "1";
              customName = `${baseDoc.name} Joint Sponsor ${index}`;
            } else if (documentDefId.includes("-household-member-")) {
              const match = documentDefId.match(/-household-member-(\d+)/);
              const index = match ? match[1] : "1";
              customName = `${baseDoc.name} Household Member ${index}`;
            }
            documentDef = {
              ...baseDoc,
              id: documentDefId,
              name: customName,
            };
            break;
          }
        }
      }
    }

    // If not found in static list, check if it's a dynamic definition
    if (!documentDef && documentDefId.startsWith("dynamic-")) {
      const dynamicName = formData.get("dynamicName") as string;
      const dynamicCategory = (formData.get("dynamicCategory") as DocumentCategory) || "MISC";

      if (dynamicName) {
        // Create a synthetic definition for dynamic slots
        documentDef = {
          id: documentDefId,
          key: `DYNAMIC_${dynamicCategory.toUpperCase()}`, // generic key for filename
          name: dynamicName,
          description: `Custom document: ${dynamicName}`,
          category: dynamicCategory,
          roles: ["BENEFICIARY"], // Default, can be refined if needed
          stages: ["NVC"],
          required: false,
          multipleFilesAllowed: true,
          validityType: "none",
        };
      }
    }

    if (!documentDef) {
      return NextResponse.json({ error: "Invalid document definition" }, { status: 400 });
    }

    // Get existing documents for this definition in this journey (scoped by applicant if provided)
    const dbStorage = new DocumentDatabaseStorage(supabase);
    let existingDocs = await dbStorage.getDocumentsByDefId(
      documentDefId,
      user.id,
      journeyId || undefined,
      applicantId || undefined
    );

    // Safety check for rapid sequential uploads
    // If the specific query missed a very recent upload, fallback to global list
    if (existingDocs.length === 0) {
      const allDocs = await dbStorage.getAllDocuments(
        user.id,
        journeyId || undefined,
        applicantId || undefined
      );
      const recentDocs = allDocs.filter(
        (d) =>
          d.documentDefId === documentDefId &&
          (applicantId ? (d.applicantId ?? null) === applicantId : true) &&
          Date.now() - new Date(d.uploadedAt).getTime() < 10000
      );
      if (recentDocs.length > 0) {
        existingDocs = recentDocs;
      }
    }

    // ROBUST VERSIONING: For dynamic documents, also check if there are documents
    // with the SAME Type in notes, even if they have a different documentDefId.
    // This handles cases where multiple dynamic slots were accidentally created for the same thing.
    const currentNotes = formData.get("notes") as string;
    const currentTypeMatch = currentNotes?.startsWith("Type: ")
      ? currentNotes.split("\n")[0].replace("Type: ", "").trim().toLowerCase()
      : null;

    if (documentDefId.startsWith("dynamic-") && currentTypeMatch) {
      const allDocs = await dbStorage.getAllDocuments(user.id, journeyId || undefined);
      const docsWithSameType = allDocs.filter((d) => {
        if (!d.notes || !d.notes.startsWith("Type: ")) return false;
        const typeLabel = d.notes.split("\n")[0].replace("Type: ", "").trim().toLowerCase();
        return typeLabel === currentTypeMatch;
      });

      // Merge these into existingDocs for version calculation
      // We use a Map to avoid duplicates by ID
      const mergedDocs = new Map<string, any>();
      existingDocs.forEach((d) => mergedDocs.set(d.id, d));
      docsWithSameType.forEach((d) => mergedDocs.set(d.id, d));
      existingDocs = Array.from(mergedDocs.values());
    }

    const version = getNextVersionNumber(existingDocs);

    // Generate standardized filename
    const extension = getFileExtension(file.name, file.type);
    const standardizedFilename = generateStandardizedFilename({
      caseId,
      role,
      personName: effectivePersonName,
      docKey: documentDef.key,
      date: new Date(),
      version,
      originalExtension: extension,
    });

    // Generate document ID
    const documentId = generateDocumentId();
    const rawBuffer = checked.buffer;

    // ─── ENCRYPT FILE BEFORE UPLOAD ───────────────────────────────────────────
    // File is encrypted with AES-256-GCM using a per-user key derived from
    // PORTAL_WALLET_SECRET + userId. Owner (or anyone accessing Supabase
    // Storage directly) will only see an unreadable encrypted blob.
    const buffer = encryptFile(rawBuffer, user.id);
    // ──────────────────────────────────────────────────────────────────────────

    // Check if file needs compression
    // NOTE: We use rawBuffer size for NVC limit check (real file size)
    const isPdf = file.type === "application/pdf";
    const needsCompression = rawBuffer.length > NVC_FILE_SIZE_LIMIT && isPdf;

    // Determine filename for original file
    const originalFilename = needsCompression
      ? standardizedFilename.replace(/\.pdf$/i, "_master.pdf")
      : standardizedFilename;

    // Upload encrypted buffer to Supabase Storage
    const uploadResult = await uploadToStorage(
      buffer, // <-- encrypted bytes go to storage
      originalFilename,
      "application/octet-stream", // always store as binary blob
      user.id,
      documentId
    );

    if (!uploadResult.success) {
      return NextResponse.json(
        { error: uploadResult.error || "Failed to upload file" },
        { status: 500 }
      );
    }

    // Auto-compress PDF files larger than 4MB (NVC/USCIS requirement)
    // Compress FIRST on raw bytes, then encrypt the compressed version
    let hasCompressedVersion = false;
    let compressedFilename: string | undefined;
    let compressedFileSize: number | undefined;
    let compressedStoragePath: string | undefined;

    if (needsCompression) {
      console.log(
        `File ${file.name} is ${(rawBuffer.length / 1024 / 1024).toFixed(2)}MB - auto-compressing...`
      );

      const compressionResult = await compressPdf(rawBuffer, file.name);

      if (compressionResult.success && compressionResult.buffer) {
        const rawCompressedSize = compressionResult.buffer.length;

        if (rawCompressedSize < rawBuffer.length) {
          compressedFilename = standardizedFilename;

          // Encrypt the compressed buffer before uploading
          const encryptedCompressedBuffer = encryptFile(compressionResult.buffer, user.id);

          // Upload encrypted-compressed file to Supabase Storage
          const compressedUploadResult = await uploadToStorage(
            encryptedCompressedBuffer,
            compressedFilename,
            "application/octet-stream", // store as binary blob
            user.id,
            documentId
          );

          if (compressedUploadResult.success) {
            hasCompressedVersion = true;
            compressedFileSize = rawCompressedSize; // store real size for UI display
            compressedStoragePath = compressedUploadResult.storagePath;

            console.log(
              `Compression + Encryption successful: ${(rawBuffer.length / 1024 / 1024).toFixed(2)}MB -> ${(rawCompressedSize / 1024 / 1024).toFixed(2)}MB (then encrypted)`
            );
          }
        }
      }
    }

    // Calculate expiration date
    const uploadDate = new Date();
    const expirationDate = expirationDateStr
      ? new Date(expirationDateStr)
      : calculateExpirationDate(documentDef, uploadDate);

    // Create document metadata
    // NOTE: fileSize stores the ORIGINAL (pre-encryption) file size for UI display
    // The actual stored file is larger due to encryption overhead (~37 bytes)
    const uploadedDocument: UploadedDocument = {
      id: documentId,
      userId: user.id,
      documentDefId,
      originalFilename: file.name,
      standardizedFilename: originalFilename,
      fileSize: file.size, // real size shown to user
      mimeType: file.type, // original MIME type preserved
      storagePath: uploadResult.storagePath!,
      hasCompressedVersion,
      compressedFilename,
      compressedFileSize, // real compressed size shown to user
      compressedStoragePath,
      uploadedAt: uploadDate,
      uploadedBy: role,
      version,
      expirationDate,
      isExpired: false,
      isRead: false,
      status: "UPLOADED",
      notes,
      journeyId: journeyId || null,
      applicantId,
    };

    // Save document metadata to database
    const savedDocument = await dbStorage.saveDocument(uploadedDocument);

    // Save duplicates for each shared journey (cross-sharing without files duplication).
    //
    // SERVER-SIDE ENFORCEMENT: never trust the client's share list. Each target journey must
    //   (a) belong to THIS user (own-row lookup below inherently drops any foreign id), and
    //   (b) actually accept this document: it must be a shareable petitioner/sponsor-side
    //       document AND applicable to the target journey's visa category.
    // Beneficiary-specific documents, or documents that do not apply to a target category, are
    // silently dropped even if a tampered request asks to share them.
    if (shareWithJourneyIds && shareWithJourneyIds.length > 0) {
      // Own journeys only (RLS-scoped authenticated client) -> id => journey_type map.
      const { data: ownJourneys } = await supabase
        .from("journeys")
        .select("id, journey_type")
        .eq("user_id", user.id);
      const ownJourneyType = new Map<string, string>(
        (ownJourneys ?? []).map((j: { id: string; journey_type: string }) => [j.id, j.journey_type])
      );

      const isShareableDoc = isDocumentShareableAcrossCandidates(documentDef);

      const allowedShareIds = shareWithJourneyIds.filter((targetId) => {
        if (targetId === journeyId) return false; // never re-share to the source journey
        const targetType = ownJourneyType.get(targetId);
        if (!targetType) return false; // not the user's journey
        if (!isShareableDoc) return false; // beneficiary-specific: never cross-shared
        return isDocumentApplicableToJourney(documentDefId, documentDef.name, targetType);
      });

      for (const sharedJourneyId of allowedShareIds) {
        try {
          // Calculate version for this definition in the target shared journey
          const sharedExisting = await dbStorage.getDocumentsByDefId(
            documentDefId,
            user.id,
            sharedJourneyId
          );
          const sharedVersion = getNextVersionNumber(sharedExisting);

          const sharedDocId = generateDocumentId();
          const sharedDocument: UploadedDocument = {
            ...uploadedDocument,
            id: sharedDocId,
            version: sharedVersion,
            journeyId: sharedJourneyId,
            isRead: false,
            status: "UPLOADED", // shared doc starts as fresh upload
          };
          await dbStorage.saveDocument(sharedDocument);
          console.log(`Document cross-shared to journey ${sharedJourneyId} successfully.`);
        } catch (shareErr) {
          console.error(`Failed to cross-share document to journey ${sharedJourneyId}:`, shareErr);
        }
      }
    }

    return NextResponse.json({
      success: true,
      document: savedDocument,
      message: "Document uploaded successfully",
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
