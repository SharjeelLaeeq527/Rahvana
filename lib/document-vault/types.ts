// Document Vault Type Definitions

import type { ApplicantRelation } from "@/types/applicant";

export type VisaCategory =
  | "IR-1" // Immediate Relative - Spouse of U.S. Citizen
  | "CR-1" // Conditional Resident - Spouse of U.S. Citizen (married < 2 years)
  | "IR-2" // Immediate Relative - Unmarried Child under 21 of U.S. Citizen
  | "CR-2" // Conditional Resident - Unmarried Child under 21 of U.S. Citizen
  | "IR-5" // Immediate Relative - Parent of U.S. Citizen
  | "F-4" // Family Fourth Preference - Brother or Sister of U.S. Citizen (plus derivative spouse / children)
  | "F-1 Student Visa"
  | "Australia Student Visa (Subclass 500)"
  | "China Student Visa (X1 & X2)";
// | "F2A" // Family Second Preference - Spouses/Children of LPR
// | "F2B" // Family Second Preference - Unmarried Sons/Daughters of LPR
// | "F3" // Family Third Preference - Married Sons/Daughters of U.S. Citizens

export type ProcessStage = "USCIS" | "NVC" | "INTERVIEW" | "DS260_SUBMISSION";

export type DocumentRole = "PETITIONER" | "BENEFICIARY" | "JOINT_SPONSOR" | "HOUSEHOLD_MEMBER";

export type DocumentCategory =
  // Original categories
  | "CIVIL"
  | "FINANCIAL"
  | "RELATIONSHIP"
  | "POLICE"
  | "MEDICAL"
  | "PHOTOS"
  | "TRANSLATIONS"
  | "MISC"
  // New comprehensive categories
  | "EDUCATION" // Degrees, transcripts, certificates
  | "WORK" // Employment letters, NOC, experience letters
  | "TRAVEL" // Previous visas, travel history
  | "IDENTITY" // ID cards, driving licenses, domicile
  | "PROPERTY" // Property ownership, assets
  | "IMMIGRATION" // Prior immigration documents, petitions
  | "TAX" // Tax returns (Pakistan FBR)
  | "LEGAL" // Legal documents, affidavits, notarized docs
  | "HEALTH_INSURANCE" // Health insurance documents
  | "SOCIAL_MEDIA" // Social media handles history
  | "ADDRESS_PROOF" // Utility bills, rent agreements
  | "CITIZENSHIP_PROOF" // Dynamic category for U.S. citizenship docs
  | "OTHER";

export type ValidityType =
  | "none" // Document doesn't expire
  | "fixed_days" // Fixed validity period (e.g., police cert - 1 year)
  | "user_set" // User manually sets expiration
  | "policy_variable"; // Depends on post/case specifics

export type DocumentStatus =
  | "MISSING" // No file uploaded
  | "UPLOADED" // File(s) uploaded
  | "NEEDS_ATTENTION" // Expiring soon or issue detected
  | "EXPIRED"; // Past expiration date

export interface ScenarioFlags {
  [key: string]: any;
  // Marriage/Relationship
  prior_marriage_petitioner?: boolean;
  prior_marriage_beneficiary?: boolean;
  prior_spouse_death?: boolean;
  name_change_any_party?: boolean;

  // Children
  has_children?: boolean;
  child_adopted?: boolean;
  child_stepchild?: boolean;
  child_legitimation_or_custody_complexity?: boolean;

  // Child beneficiary specific (IR-2 / CR-2, where the beneficiary is the child)
  child_relationship_type?:
    | "bio_mother"
    | "bio_father_married"
    | "bio_father_unmarried"
    | "stepchild"
    | "adopted";
  child_prior_marriages?: boolean;
  child_age_16_or_older?: boolean;
  child_custody_or_consent_required?: boolean;
  /** The marriage that created a step-relationship has since ended, so continuing ties must be shown. */
  step_relationship_ended?: boolean;

  // Financial
  joint_sponsor_used?: boolean;
  household_member_used?: boolean;
  domicile_needs_proof?: boolean;

  // Background
  police_certificate_required?: boolean;
  military_service?: boolean;
  previous_immigration_violations?: boolean;
  criminal_history?: boolean;

  // Parent / IR-5 Specific
  relationship_type?: "biological_mother" | "father_married" | "father_unmarried" | "stepparent" | "adoptive";
  stepparent_bio_parent_prior_marriages?: boolean;
  name_discrepancy?: boolean;
  primary_record_available?: boolean;
  parent_prior_marriages?: boolean;

  // Sibling / F-4 Specific (the petitioner and the beneficiary are brother and sister)
  /** How the two siblings are related, which decides the relationship evidence USCIS expects. */
  f4_sibling_relationship?:
    | "full_siblings"
    | "maternal_half"
    | "paternal_half"
    | "step_siblings"
    | "adopted";
  /** The petitioner or the beneficiary was born to parents who were not married to each other (claim runs through the father). */
  f4_born_out_of_wedlock?: boolean;
  /** A parent named in the relationship had a marriage before the one that links the siblings. */
  f4_parent_prior_marriages?: boolean;
  /** A primary birth record cannot be obtained, was late-registered, or has errors. */
  f4_primary_record_unavailable?: boolean;
  /** The beneficiary is married and the spouse will immigrate as a derivative. */
  f4_derivative_spouse?: boolean;
  /** A derivative child is 16 or older, so a police certificate is needed for that child. */
  f4_derivative_child_16_or_older?: boolean;
}

export interface DocumentDefinition {
  id: string;
  key: string; // Stable key for naming (e.g., BIRTH_CERT, NIKAH_NAMA)
  name: string;
  description: string;
  category: DocumentCategory;
  roles: DocumentRole[]; // Who provides this document
  stages: ProcessStage[]; // Where it's used
  required: boolean;
  multipleFilesAllowed: boolean;

  // Determines which visas this document applies to. If undefined, applies to all.
  applicableVisas?: VisaCategory[];

  // Validity tracking
  validityType: ValidityType;
  validityDays?: number; // For fixed_days type
  defaultWarnDays?: number; // Days before expiry to warn

  // Wizard guidance
  wizardSteps?: DocumentWizardStep[];

  // Conditional logic
  requiredWhen?: {
    visaCategories?: VisaCategory[];
    scenarioFlags?: Partial<ScenarioFlags>;
  };
  hideUntilUploaded?: boolean;
  translationOf?: string; // ID of the original document this is a translation for

  // Dynamic Category Support
  isDynamicCategory?: boolean; // If true, this document acts as a container for multiple sub-documents
  suggestions?: string[]; // List of suggested document types/names for this dynamic category

  // Cross-candidate sharing (multi-candidate journeys, e.g. IR-5 two parents).
  // When the share target is a SIBLING candidate (another parent in the same case), only
  // documents that are shareable are offered. Eligibility defaults to a role-based rule in
  // lib/document-vault/candidate-sharing.ts; this optional flag overrides that default in
  // either direction (config-driven, so the UI never hardcodes document names).
  shareableAcrossCandidates?: boolean;

  // F-4 per-applicant scoping metadata (optional; omitted means inferred by role/category)
  applicantScope?: "case" | "per_applicant";
  applicantRelations?: ApplicantRelation[];
  minAge?: number;
}

export interface DocumentWizardStep {
  stepNumber: number;
  title: string;
  description: string;
  resources?: {
    name: string;
    url: string;
    type: "link" | "pdf" | "video";
  }[];
  tips?: string[];
  estimatedTime?: string;
  cost?: string;
}

export interface UploadedDocument {
  isRead: unknown;
  id: string;
  userId: string;
  documentDefId: string; // References DocumentDefinition

  // File info
  originalFilename: string;
  standardizedFilename: string;
  fileSize: number;
  mimeType: string;
  storagePath: string; // Local path for now

  // Compressed file info (for files >4MB - NVC/USCIS requirement)
  hasCompressedVersion: boolean;
  compressedFilename?: string;
  compressedFileSize?: number;
  compressedStoragePath?: string;

  // Metadata
  uploadedAt: Date;
  uploadedBy: DocumentRole;
  version: number;

  // Expiration tracking
  expirationDate?: Date;
  isExpired: boolean;

  // Status
  status: DocumentStatus;
  notes?: string;
  journeyId?: string | null;
  applicantId?: string | null;
}

export interface DocumentVaultConfig {
  userId: string;
  visaCategory: VisaCategory;
  scenarioFlags: ScenarioFlags;
  caseId?: string; // USCIS receipt or NVC case number
  journeyId?: string | null;

  // User info for naming
  petitionerName?: string;
  beneficiaryName?: string;
  jointSponsorName?: string;
  dynamicDocuments?: Record<string, { id: string; name: string }[]>;
}

export type NotificationType =
  | "DOC_MISSING"
  | "DOC_EXPIRING_SOON"
  | "DOC_EXPIRED"
  | "DOC_RENAMED"
  | "DOC_UPLOADED";

export type NotificationSeverity = "info" | "warning" | "error";

export interface NotificationMessage {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  documentId?: string;
  documentDefId?: string;
  actionRequired: boolean;
  createdAt: Date;
  read: boolean;
  snoozedUntil?: Date;
}

export interface NotificationConfig {
  userId: string;

  // Channels (only in-app for now)
  emailEnabled: boolean; // Future: email notifications
  email?: string;

  // Reminder frequency
  missingDocReminderDays: number; // 0 = disabled, 1 = daily, 7 = weekly, 30 = monthly
  expiryReminderDays: number[]; // Days before expiry (e.g., [90, 60, 30, 7])

  // Snooze - global snooze for all notifications
  snoozedUntil?: Date;

  // Last reminder tracking (to prevent spam)
  lastMissingDocReminder?: Date;
  lastExpiryReminder?: Record<string, Date>; // documentId -> last reminder date
}

export interface NotificationPreferences {
  // Enable/disable notification types
  enableMissingDocNotifications: boolean;
  enableExpiringNotifications: boolean;
  enableExpiredNotifications: boolean;

  // Reminder cadence
  missingDocReminderCadence: "disabled" | "daily" | "weekly" | "monthly";
  expiryReminderThresholds: number[]; // [90, 60, 30, 7] days before expiry
}

export interface ExportOptions {
  includeArchived: boolean;
  structureByCategory: boolean;
  includeMetadata: boolean; // Export a metadata.json file
}

export interface ValidationRule {
  type: "file_size" | "file_type" | "file_count" | "expiration_date";
  value: string | number | string[] | boolean;
  message: string;
}
