// Server-side Database Storage Manager for Document Vault
// Handles document metadata storage in Supabase (SERVER-SIDE ONLY)

import { SupabaseClient } from "@supabase/supabase-js";
import { UploadedDocument, DocumentVaultConfig, DocumentRole, VisaCategory } from "./types";

/**
 * Server-side database storage manager
 * Handles document metadata storage in Supabase
 * NOTE: This file should ONLY be imported in API routes (server-side)
 */
export class DocumentDatabaseStorage {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Gets all documents for a user, optionally filtered by journey ID and/or applicant ID
   */
  async getAllDocuments(
    userId: string,
    journeyId?: string,
    applicantId?: string
  ): Promise<UploadedDocument[]> {
    let query = this.supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId);

    if (journeyId) {
      query = query.eq("journey_id", journeyId);
    }
    if (applicantId) {
      query = query.eq("applicant_id", applicantId);
    }

    let { data, error } = await query.order("uploaded_at", { ascending: false });

    if (error && applicantId && error.message?.includes("applicant_id")) {
      let fallbackQuery = this.supabase.from("documents").select("*").eq("user_id", userId);
      if (journeyId) fallbackQuery = fallbackQuery.eq("journey_id", journeyId);
      const retry = await fallbackQuery.order("uploaded_at", { ascending: false });
      data = retry.data;
      error = retry.error;
      if (!error) {
        return (data || [])
          .map((row) => this.mapDatabaseToDocument(row))
          .filter((doc) => doc.applicantId === applicantId);
      }
    }

    if (error) {
      console.error("Error fetching documents:", error);
      throw error;
    }

    return (data || []).map((row) => this.mapDatabaseToDocument(row));
  }

  /**
   * Saves document metadata to database
   * Handles case where optional compressed or applicant_id columns may not exist yet
   */
  async saveDocument(document: UploadedDocument): Promise<UploadedDocument> {
    const dbDocument = this.mapDocumentToDatabase(document);

    // First try with all columns
    let { data, error } = await this.supabase
      .from("documents")
      .upsert(dbDocument)
      .select()
      .single();

    // If error mentions unknown compressed or applicant_id column, strip missing fields and retry
    if (
      error &&
      error.message &&
      (error.message.includes("compressed") || error.message.includes("applicant_id"))
    ) {
      console.warn("Optional document columns missing in DB, retrying with compatible fields...");
      const retryDoc: Record<string, unknown> = { ...dbDocument };
      if (error.message.includes("compressed")) {
        delete retryDoc.has_compressed_version;
        delete retryDoc.compressed_filename;
        delete retryDoc.compressed_file_size;
        delete retryDoc.compressed_storage_path;
      }
      if (error.message.includes("applicant_id")) {
        delete retryDoc.applicant_id;
        // Preserve applicantId inside notes until migration 20261205_add_applicant_id_to_documents.sql is applied
        if (document.applicantId) {
          const cleanNotes = (document.notes || "").replace(/\n?\[applicantId:[^\]]+\]/g, "").trim();
          retryDoc.notes = cleanNotes
            ? `${cleanNotes}\n[applicantId:${document.applicantId}]`
            : `[applicantId:${document.applicantId}]`;
        }
      }

      const retryResult = await this.supabase.from("documents").upsert(retryDoc).select().single();

      data = retryResult.data;
      error = retryResult.error;
    }

    if (error) {
      console.error("Error saving document:", error);
      throw error;
    }

    return this.mapDatabaseToDocument(data);
  }

  /**
   * Deletes document from database
   */
  async deleteDocument(documentId: string, userId: string): Promise<boolean> {
    const { error } = await this.supabase
      .from("documents")
      .delete()
      .eq("id", documentId)
      .eq("user_id", userId);

    if (error) {
      console.error("Error deleting document:", error);
      throw error;
    }

    return true;
  }

  /**
   * Gets document by ID
   */
  async getDocument(documentId: string, userId: string): Promise<UploadedDocument | null> {
    const { data, error } = await this.supabase
      .from("documents")
      .select("*")
      .eq("id", documentId)
      .eq("user_id", userId)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        // Not found
        return null;
      }
      console.error("Error fetching document:", error);
      throw error;
    }

    return data ? this.mapDatabaseToDocument(data) : null;
  }

  /**
   * Gets documents by definition ID
   */
  /**
   * Gets documents by definition ID, optionally filtered by journey ID and applicant ID
   */
  async getDocumentsByDefId(
    documentDefId: string,
    userId: string,
    journeyId?: string,
    applicantId?: string
  ): Promise<UploadedDocument[]> {
    let query = this.supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .eq("document_def_id", documentDefId);

    if (journeyId) {
      query = query.eq("journey_id", journeyId);
    }
    if (applicantId) {
      query = query.eq("applicant_id", applicantId);
    }

    let { data, error } = await query.order("version", { ascending: true });

    if (error && applicantId && error.message?.includes("applicant_id")) {
      let fallbackQuery = this.supabase
        .from("documents")
        .select("*")
        .eq("user_id", userId)
        .eq("document_def_id", documentDefId);
      if (journeyId) fallbackQuery = fallbackQuery.eq("journey_id", journeyId);
      const retry = await fallbackQuery.order("version", { ascending: true });
      data = retry.data;
      error = retry.error;
      if (!error) {
        return (data || [])
          .map((row) => this.mapDatabaseToDocument(row))
          .filter((doc) => doc.applicantId === applicantId);
      }
    }

    if (error) {
      console.error("Error fetching documents by def ID:", error);
      throw error;
    }

    return (data || []).map((row) => this.mapDatabaseToDocument(row));
  }

  /**
   * Gets all document rows that reference the same physical file (storage_path) for a user.
   * Used to reference-count a shared blob before deleting it, so removing one journey's copy
   * of a cross-shared document never orphans the file for the others.
   */
  async getDocumentsByStoragePath(
    storagePath: string,
    userId: string
  ): Promise<UploadedDocument[]> {
    const { data, error } = await this.supabase
      .from("documents")
      .select("*")
      .eq("user_id", userId)
      .eq("storage_path", storagePath);

    if (error) {
      console.error("Error fetching documents by storage path:", error);
      throw error;
    }

    return (data || []).map((row) => this.mapDatabaseToDocument(row));
  }

  /**
   * Updates document status
   */
  async updateDocumentStatus(
    documentId: string,
    userId: string,
    status: UploadedDocument["status"]
  ): Promise<UploadedDocument> {
    const { data, error } = await this.supabase
      .from("documents")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", documentId)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) {
      console.error("Error updating document status:", error);
      throw error;
    }

    return this.mapDatabaseToDocument(data);
  }

  /**
   * Updates document metadata
   */
  async updateDocument(
    documentId: string,
    userId: string,
    updates: Partial<UploadedDocument>
  ): Promise<UploadedDocument> {
    const dbUpdates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.expirationDate !== undefined) {
      dbUpdates.expiration_date = updates.expirationDate?.toISOString();
    }
    if (updates.notes !== undefined) {
      dbUpdates.notes = updates.notes;
    }
    if (updates.status !== undefined) {
      dbUpdates.status = updates.status;
    }
    if (updates.isExpired !== undefined) {
      dbUpdates.is_expired = updates.isExpired;
    }

    const { data, error } = await this.supabase
      .from("documents")
      .update(dbUpdates)
      .eq("id", documentId)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) {
      console.error("Error updating document:", error);
      throw error;
    }

    return this.mapDatabaseToDocument(data);
  }

  /**
   * Saves vault configuration
   */
  async saveVaultConfig(config: DocumentVaultConfig): Promise<DocumentVaultConfig> {
    const dbConfig = {
      user_id: config.userId,
      visa_category: config.visaCategory,
      scenario_flags: config.scenarioFlags || {},
      case_id: config.caseId,
      petitioner_name: config.petitionerName,
      beneficiary_name: config.beneficiaryName,
      joint_sponsor_name: config.jointSponsorName,
      dynamic_documents: config.dynamicDocuments || {},
      journey_id: config.journeyId || null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await this.supabase
      .from("document_vault_config")
      .upsert(dbConfig, {
        onConflict: "user_id,journey_id", // Specify the unique constraint columns
      })
      .select()
      .single();

    if (error) {
      console.error("Error saving vault config:", error);
      throw error;
    }

    return this.mapDatabaseToConfig(data);
  }

  /**
   * Gets vault configuration
   */
  async getVaultConfig(userId: string, journeyId?: string): Promise<DocumentVaultConfig | null> {
    let query = this.supabase
      .from("document_vault_config")
      .select("*")
      .eq("user_id", userId);

    if (journeyId) {
      query = query.eq("journey_id", journeyId);
    } else {
      query = query.is("journey_id", null);
    }

    const { data, error } = await query.single();

    if (error) {
      if (error.code === "PGRST116") {
        // Not found
        return null;
      }
      console.error("Error fetching vault config:", error);
      throw error;
    }

    return data ? this.mapDatabaseToConfig(data) : null;
  }

  /**
   * Deletes all vault data for user
   */
  async clearAllData(userId: string): Promise<boolean> {
    // Delete all documents
    const { error: docsError } = await this.supabase
      .from("documents")
      .delete()
      .eq("user_id", userId);

    if (docsError) {
      console.error("Error deleting documents:", docsError);
      throw docsError;
    }

    // Delete config
    const { error: configError } = await this.supabase
      .from("document_vault_config")
      .delete()
      .eq("user_id", userId);

    if (configError) {
      console.error("Error deleting config:", configError);
      throw configError;
    }

    return true;
  }

  // Mark as Read
  async markDocumentAsRead(documentId: string, userId: string): Promise<UploadedDocument> {
    const { data, error } = await this.supabase
      .from("documents")
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq("id", documentId)
      .eq("user_id", userId)
      .select()
      .single();

    if (error) {
      console.error("Error marking document as read:", error);
      throw error;
    }

    return this.mapDatabaseToDocument(data);
  }

  // Mark all documents as Read
  async markAllDocumentsAsRead(userId: string): Promise<UploadedDocument[]> {
    const { data, error } = await this.supabase
      .from("documents")
      .update({ is_read: true, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("is_read", false) // Only update unread documents
      .select();

    if (error) {
      console.error("Error marking documents as read:", error);
      throw error;
    }

    return data.map((row) => this.mapDatabaseToDocument(row));
  }

  /**
   * Maps database row to UploadedDocument
   */
  private mapDatabaseToDocument(data: Record<string, unknown>): UploadedDocument {
    const rawNotes = typeof data.notes === "string" ? data.notes : undefined;
    const noteApplicantMatch = rawNotes?.match(/\[applicantId:([^\]]+)\]/);
    const cleanedNotes = rawNotes
      ? rawNotes.replace(/\n?\[applicantId:[^\]]+\]/g, "").trim() || undefined
      : undefined;
    const resolvedApplicantId =
      (data.applicant_id as string | null | undefined) ?? noteApplicantMatch?.[1] ?? null;

    return {
      id: data.id as string,
      userId: data.user_id as string,
      documentDefId: data.document_def_id as string,
      originalFilename: data.original_filename as string,
      standardizedFilename: data.standardized_filename as string,
      fileSize: Number(data.file_size),
      mimeType: data.mime_type as string,
      storagePath: data.storage_path as string,
      // Compressed file info
      hasCompressedVersion: (data.has_compressed_version as boolean) || false,
      compressedFilename: data.compressed_filename as string | undefined,
      compressedFileSize: data.compressed_file_size ? Number(data.compressed_file_size) : undefined,
      compressedStoragePath: data.compressed_storage_path as string | undefined,
      // Metadata
      uploadedAt: new Date(data.uploaded_at as string),
      uploadedBy: data.uploaded_by as DocumentRole,
      version: data.version as number,
      expirationDate: data.expiration_date ? new Date(data.expiration_date as string) : undefined,
      isExpired: data.is_expired as boolean,
      isRead: data.is_read as boolean,
      status: data.status as UploadedDocument["status"],
      notes: cleanedNotes,
      journeyId: data.journey_id as string | null | undefined,
      applicantId: resolvedApplicantId,
    };
  }

  /**
   * Maps UploadedDocument to database row
   * Note: Compressed file columns are optional - will be ignored if not in DB
   */
  private mapDocumentToDatabase(document: UploadedDocument): Record<string, unknown> {
    const dbDoc: Record<string, unknown> = {
      id: document.id,
      user_id: document.userId,
      document_def_id: document.documentDefId,
      original_filename: document.originalFilename,
      standardized_filename: document.standardizedFilename,
      file_size: document.fileSize,
      mime_type: document.mimeType,
      storage_path: document.storagePath,
      // Metadata
      uploaded_at: document.uploadedAt.toISOString(),
      uploaded_by: document.uploadedBy,
      version: document.version,
      expiration_date: document.expirationDate?.toISOString(),
      is_expired: document.isExpired,
      is_read: document.isRead,
      status: document.status,
      notes: document.notes,
      journey_id: document.journeyId,
      applicant_id: document.applicantId ?? null,
    };

    // Add compressed file info if available (columns may not exist in DB yet)
    if (document.hasCompressedVersion) {
      dbDoc.has_compressed_version = true;
      dbDoc.compressed_filename = document.compressedFilename;
      dbDoc.compressed_file_size = document.compressedFileSize;
      dbDoc.compressed_storage_path = document.compressedStoragePath;
    }

    return dbDoc;
  }

  /**
   * Maps database row to DocumentVaultConfig
   */
  private mapDatabaseToConfig(data: Record<string, unknown>): DocumentVaultConfig {
    return {
      userId: data.user_id as string,
      visaCategory: data.visa_category as VisaCategory,
      scenarioFlags: (data.scenario_flags as Record<string, unknown>) || {},
      caseId: data.case_id as string | undefined,
      journeyId: data.journey_id as string | null | undefined,
      petitionerName: data.petitioner_name as string | undefined,
      beneficiaryName: data.beneficiary_name as string | undefined,
      jointSponsorName: data.joint_sponsor_name as string | undefined,
      dynamicDocuments:
        (data.dynamic_documents as Record<string, { id: string; name: string }[]>) || {},
    };
  }
}
