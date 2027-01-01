"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  FileCheck2,
  FileText,
  Loader2,
  Pencil,
  RotateCcw,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";

import FileUpload from "@/app/components/shared/FileUpload";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import CurrencyInput from "@/app/components/shared/CurrencyInput";
import { useToast } from "@/app/components/shared/ToastProvider";
import type { ToolModeProps } from "@/types/tool-mode";
import type {
  AdmissionSessionFields,
  FieldReview,
  FinancialInformation,
  I20SessionFields,
  PassportSessionFields,
  VerificationReport,
} from "@/lib/i20-verification/types";
import I20VerificationReportView, { type ReportVersion } from "./I20VerificationReportView";
import {
  restrictFinancialInformation,
  restrictOriginalExtraction,
  restrictReviewFields,
} from "@/lib/i20-verification/field-scope";
import { I20VerificationHistoryModal } from "./I20VerificationHistoryModal";
import { ToolLayout } from "./layout";

interface Props extends ToolModeProps {
  showHeader?: boolean;
  className?: string;
}

type ReviewMap = Record<string, FieldReview>;
type DocumentKind = "i20" | "passport" | "admission";
type FundingSource = Exclude<FinancialInformation["primaryFundingSource"], "">;
const ARRIVAL_CONTACT_FIELDS = ["contactName", "office"] as const;

const FUNDING_SOURCE_OPTIONS: Array<{ value: FundingSource; label: string }> = [
  { value: "personal_savings", label: "Personal savings" },
  { value: "parents_family", label: "Parents / family" },
  { value: "scholarship", label: "Scholarship" },
  { value: "education_loan", label: "Education loan" },
  { value: "government_employer_sponsorship", label: "Government or employer sponsorship" },
  { value: "other", label: "Other" },
];

function isFundingSource(value: string): value is FundingSource {
  return FUNDING_SOURCE_OPTIONS.some((option) => option.value === value);
}

const EMPTY_FINANCIAL: FinancialInformation = {
  primaryFundingSource: "",
  availableFundingAmount: null,
  currency: "USD",
  sponsorRelationship: "",
};

// Utility functions
function hasSavedDraftProgress(session: {
  status?: string;
  current_step?: number;
  state?: Record<string, unknown> | null;
}): boolean {
  if (session.status !== "draft") return false;
  if ((session.current_step ?? 1) > 1) return true;
  const state = session.state;
  if (!state || typeof state !== "object") return false;
  const hasEntries = (value: unknown) =>
    Boolean(value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length > 0);
  if (hasEntries(state.i20) || hasEntries(state.passport) || hasEntries(state.admissionLetter)) {
    return true;
  }
  const financial = state.financialInformation;
  if (financial && typeof financial === "object" && !Array.isArray(financial)) {
    const fin = financial as Record<string, unknown>;
    return Boolean(fin.primaryFundingSource) || fin.availableFundingAmount != null;
  }
  return false;
}
function flattenExtraction(
  extracted: Record<string, unknown>,
  source: "i20" | "passport" | "admission_letter"
): ReviewMap {
  const fields: ReviewMap = {};
  const scopedExtraction = restrictOriginalExtraction(extracted, source);

  const visit = (value: unknown, path: string[]) => {
    if (!value || typeof value !== "object") return;

    if ("status" in value && "value" in value) {
      const field = value as {
        value: unknown;
        status: FieldReview["status"];
        confidence?: FieldReview["confidence"];
        evidence?: string | null;
      };
      const key = path.join(".");
      fields[key] = {
        value: field.value ?? null,
        originalValue: field.value ?? null,
        status: field.status ?? "missing",
        confidence: field.confidence ?? null,
        evidence: field.evidence ?? null,
        sourceDocument: source,
        extractionMethod:
          source === "i20" || source === "passport"
            ? "OCR.space"
            : "embedded_pdf_text_or_ocr_and_gemini",
      };
      return;
    }

    Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
      visit(child, [...path, key]);
    });
  };

  visit(scopedExtraction, []);
  return restrictReviewFields(fields, source);
}

function editableValue(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.raw === "string") return record.raw;
    if (typeof record.original === "string") return record.original;
    if (typeof record.iso === "string") return record.iso;
    if (typeof record.normalized === "string") return record.normalized;
    if (typeof record.value === "number") return String(record.value);
  }

  return "";
}

function isStringifiedObjectValue(value: unknown): value is Record<string, unknown> {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      (value as Record<string, unknown>).raw === "[object Object]"
  );
}

function dateEditorValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const record = value as Record<string, unknown>;
  if (typeof record.iso === "string") return record.iso;
  return typeof record.normalized === "string" ? record.normalized : "";
}

function displayValue(value: unknown, originalValue?: unknown): string {
  if (isStringifiedObjectValue(value) && originalValue !== undefined) {
    return displayValue(originalValue);
  }

  if (value == null) return "Not detected";
  if (typeof value === "string" || typeof value === "number") return String(value);

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const normalized =
      typeof record.iso === "string"
        ? record.iso
        : typeof record.normalized === "string"
          ? record.normalized
          : null;

    if (normalized && /^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      const date = new Date(`${normalized}T00:00:00Z`);
      if (!Number.isNaN(date.getTime())) {
        return new Intl.DateTimeFormat("en-US", {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(date);
      }
    }
  }

  return editableValue(value) || "Not detected";
}

function hasReviewableValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object" || Array.isArray(value)) return false;

  const record = value as Record<string, unknown>;
  if ("raw" in record && "value" in record) {
    return typeof record.value === "number" || hasReviewableValue(record.raw);
  }
  if ("raw" in record && "iso" in record) {
    return hasReviewableValue(record.raw) || hasReviewableValue(record.iso);
  }
  if ("original" in record && "normalized" in record) {
    return hasReviewableValue(record.original) || hasReviewableValue(record.normalized);
  }
  return Object.values(record).some(hasReviewableValue);
}

export function valueFromEditor(
  draft: unknown,
  originalValue: unknown,
  fieldKey: string
): unknown {
  if (JSON.stringify(draft) === JSON.stringify(originalValue)) return originalValue;

  if (fieldKey.endsWith("schoolContactUponArrival")) {
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) return null;
    return Object.fromEntries(
      ARRIVAL_CONTACT_FIELDS.map((key) => {
        const value = (draft as Record<string, unknown>)[key];
        return [key, typeof value === "string" ? value.trim() || null : value ?? null] as const;
      })
    );
  }

  if (fieldKey.includes("Date") || fieldKey.includes("date")) {
    // Handle date fields - if it's a simple string from date picker, preserve it
    if (typeof draft === "string") {
      const trimmed = draft.trim();
      if (!trimmed) return null;
      // If original has iso/normalized structure, preserve that structure
      if (originalValue && typeof originalValue === "object" && !Array.isArray(originalValue)) {
        const original = originalValue as Record<string, unknown>;
        if ("iso" in original || "normalized" in original) {
          return {
            ...original,
            iso: trimmed,
            normalized: trimmed,
            raw: trimmed,
          };
        }
      }
      return trimmed;
    }
    // Otherwise fall through to handle object structure
  }

  if (fieldKey.startsWith("financials.") && !fieldKey.endsWith("Period")) {
    const raw = String(draft ?? "").trim();
    const amount = raw.replace(/[$,\s]/g, "");
    const numericValue = amount ? Number(amount) : null;
    if (amount && (numericValue === null || !Number.isFinite(numericValue))) {
      throw new Error("Enter a valid amount.");
    }
    const original =
      originalValue && typeof originalValue === "object" && !Array.isArray(originalValue)
        ? (originalValue as Record<string, unknown>)
        : {};
    return {
      ...original,
      raw: raw || null,
      value: numericValue !== null && Number.isFinite(numericValue) ? numericValue : null,
      currency: original.currency ?? "USD",
    };
  }

  if (originalValue && typeof originalValue === "object" && !Array.isArray(originalValue)) {
    const original = originalValue as Record<string, unknown>;

    if ("raw" in original && "iso" in original) {
      const raw = String(draft ?? "").trim();
      return {
        ...original,
        raw: raw || null,
        iso: raw === editableValue(original) ? original.iso : null,
      };
    }

    if ("original" in original && "normalized" in original) {
      const value = String(draft ?? "").trim();
      return {
        ...original,
        original: value,
        normalized: value === editableValue(original) ? original.normalized : null,
      };
    }
  }

  const value = String(draft ?? "").trim();
  return value || null;
}

function statusLabel(status: FieldReview["status"]) {
  return status.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function sectionLabel(key: string) {
  const labels: Record<string, string> = {
    sevisId: "SEVIS ID",
    surnamePrimaryName: "Surname",
    givenNames: "Given name",
    schoolApprovalDate: "Approval date",
    major1: "Major 1",
    startOfClasses: "Start of classes date",
  };

  if (labels[key]) return labels[key];

  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/^\./, "")
    .replace(/\./g, " / ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

// Component: FieldReviewRow
function FieldReviewRow({
  fieldKey,
  label,
  field,
  editing,
  disabled,
  draft,
  onDraftChange,
}: {
  fieldKey: string;
  label: string;
  field: FieldReview;
  editing: boolean;
  disabled: boolean;
  draft: unknown;
  onDraftChange: (value: unknown) => void;
}) {
  const statusClass =
    field.status === "extracted" || field.status === "user_confirmed"
      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : field.status === "missing"
        ? "border-tool-line bg-tool-card-sunken text-tool-muted"
        : "border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300";

  const isArrivalContact = fieldKey.endsWith("schoolContactUponArrival");
  const contactDraft =
    draft && typeof draft === "object" && !Array.isArray(draft)
      ? (draft as Record<string, unknown>)
      : {};
  const contactLabels: Record<(typeof ARRIVAL_CONTACT_FIELDS)[number], string> = {
    contactName: "Name",
    office: "Office",
  };

  return (
    <div className="group border-tool-line bg-tool-card rounded-2xl border p-4 transition-colors hover:border-[var(--tool-accent)]/35">
      <div className="mb-3 flex items-start justify-between gap-3">
        <label className="text-tool-ink text-[13px] leading-snug font-semibold">{label}</label>
        <span
          className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold tracking-wide uppercase ${statusClass}`}
        >
          {statusLabel(field.status)}
        </span>
      </div>

      {isArrivalContact ? (
        <div className="space-y-2.5">
          {Object.entries(contactLabels).map(([key, contactLabel]) => {
            const value = String(contactDraft[key] ?? "");
            return (
              <label key={key} className="text-tool-muted block text-xs font-semibold">
                {contactLabel}
                {editing ? (
                  <input
                    value={value}
                    onChange={(event) =>
                      onDraftChange({ ...contactDraft, [key]: event.target.value })
                    }
                    aria-label={contactLabel}
                    disabled={disabled}
                    className="border-tool-line bg-tool-card-sunken text-tool-ink mt-1.5 min-h-11 w-full rounded-xl border px-3.5 text-sm font-normal outline-none focus:border-[var(--tool-accent)]"
                  />
                ) : (
                  <span className="bg-tool-card-sunken text-tool-ink mt-1 block rounded-xl px-3.5 py-2.5 text-sm leading-relaxed font-normal">
                    {value || "Not provided"}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      ) : (
        <div
          className={`border-tool-line min-h-11 w-full rounded-xl border px-3.5 py-2.5 text-sm ${
            editing ? "bg-tool-card-sunken text-tool-ink" : "bg-tool-card-sunken/70 text-tool-ink"
          }`}
        >
          {editing ? (
            fieldKey.includes("dateOfBirth") || fieldKey.includes("Date") || fieldKey.includes("date") ? (
              <input
                type="date"
                value={dateEditorValue(draft)}
                onChange={(event) => onDraftChange(event.target.value)}
                disabled={disabled}
                aria-label={label}
                className="placeholder:text-tool-muted w-full bg-transparent outline-none"
              />
            ) : (
              <input
                value={editableValue(draft)}
                onChange={(event) => onDraftChange(event.target.value)}
                disabled={disabled}
                aria-label={label}
                className="placeholder:text-tool-muted w-full bg-transparent outline-none"
              />
            )
          ) : (
            <span>{displayValue(field.value, field.originalValue)}</span>
          )}
        </div>
      )}

      {field.evidence && (
        <details className="mt-2">
          <summary className="text-tool-muted hover:text-tool-link flex cursor-pointer list-none items-center gap-1 text-[11px] font-semibold">
            Evidence
            <ChevronDown className="h-3 w-3" />
          </summary>
          <p className="bg-tool-card-sunken text-tool-muted mt-1.5 rounded-lg px-3 py-2 text-[11px] leading-relaxed">
            {field.evidence}
          </p>
        </details>
      )}
    </div>
  );
}

function createFieldDraft(key: string, value: unknown, originalValue?: unknown): unknown {
  const safeValue = isStringifiedObjectValue(value) ? (originalValue ?? null) : value;

  if (key.endsWith("schoolContactUponArrival")) {
    const contact =
      safeValue && typeof safeValue === "object" && !Array.isArray(safeValue)
        ? (safeValue as Record<string, unknown>)
        : {};
    return Object.fromEntries(
      ARRIVAL_CONTACT_FIELDS.map((field) => [field, contact[field] ?? null] as const)
    );
  }

  return safeValue && typeof safeValue === "object" && !Array.isArray(safeValue)
    ? { ...(safeValue as Record<string, unknown>) }
    : editableValue(safeValue);
}

// Component: ReviewSection
function ReviewSection({
  title,
  entries,
  open,
  onOpenChange,
  onSave,
  onConfirm,
}: {
  title: string;
  entries: Array<[string, FieldReview]>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (fields: Array<[string, FieldReview]>) => Promise<void>;
  onConfirm: (fields: Array<[string, FieldReview]>) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, unknown>>({});
  const [currentEntries, setCurrentEntries] = useState(entries);

  // Update currentEntries when entries prop changes
  React.useEffect(() => {
    setCurrentEntries(entries);
    // Reset drafts when section is not being edited
    if (!editing) {
      setDrafts({});
    }
  }, [entries, editing]);

  const startEditing = () => {
    setDrafts(
      Object.fromEntries(
        currentEntries.map(([key, field]) => [
          key,
          createFieldDraft(key, field.value, field.originalValue),
        ])
      )
    );
    setEditing(true);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = currentEntries.map(([key, field]) => {
        const hadStringifiedObject = isStringifiedObjectValue(field.value);
        const startingValue = hadStringifiedObject ? field.originalValue : field.value;
        const draft = hadStringifiedObject
          ? createFieldDraft(key, startingValue)
          : drafts[key];
        const value = valueFromEditor(draft, startingValue, key);
        const changed =
          !hadStringifiedObject && JSON.stringify(value) !== JSON.stringify(field.value);
        return [
          key,
          {
            ...field,
            value,
            status: changed ? "user_corrected" : field.status,
          },
        ] as [string, FieldReview];
      });
      await onSave(updated);
      setCurrentEntries(updated);
      setDrafts({});
      setEditing(false);
      showToast("Section saved.", "success");
    } catch (caught: unknown) {
      showToast(caught instanceof Error ? caught.message : "Unable to save section.", "error");
    } finally {
      setSaving(false);
    }
  };

  const confirm = async () => {
    if (saving) return;
    const updated = currentEntries.map(([key, field]) => [
      key,
      !hasReviewableValue(field.value)
        ? field
        : { ...field, status: "user_confirmed" },
    ] as [string, FieldReview]);

    setSaving(true);
    try {
      await onConfirm(updated);
      setCurrentEntries(updated);
      showToast("Section confirmed.", "success");
    } catch (caught: unknown) {
      showToast(
        caught instanceof Error ? caught.message : "Unable to confirm section.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <details
      open={open}
      className="group border-tool-line bg-tool-card overflow-hidden rounded-2xl border"
    >
      <summary
        aria-expanded={open}
        onClick={(event) => {
          event.preventDefault();
          onOpenChange(!open);
        }}
        className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 [&::-webkit-details-marker]:hidden"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </span>
          <span className="text-tool-ink truncate text-sm font-bold">{title}</span>
          <span className="bg-tool-card-sunken text-tool-muted rounded-full px-2 py-1 text-[10px] font-semibold">
            {currentEntries.length}
          </span>
        </span>
        <span className="sr-only">Toggle {title}</span>
      </summary>

      <div className="border-tool-line border-t px-4 pt-3 pb-4">
        <div className="mb-3 flex flex-wrap justify-end gap-2">
          {editing ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setDrafts({});
                }}
                className="border-tool-line text-tool-muted hover:bg-tool-card-sunken min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="min-h-9 rounded-lg bg-[var(--tool-accent-btn)] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void confirm()}
                className="border-tool-line text-tool-ink hover:bg-tool-card-sunken min-h-9 rounded-lg border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Confirm section"}
              </button>
              <button
                type="button"
                onClick={startEditing}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--tool-accent-btn)] px-3 text-xs font-semibold text-white hover:opacity-90"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
            </>
          )}
        </div>
        <div className="grid gap-3">
          {currentEntries.map(([key, field]) => (
            <FieldReviewRow
              key={key}
              fieldKey={key}
              label={sectionLabel(key.split(".").slice(1).join(".") || key)}
              field={field}
              editing={editing}
              disabled={saving}
              draft={editing ? drafts[key] : field.value}
              onDraftChange={(value) => setDrafts((current) => ({ ...current, [key]: value }))}
            />
          ))}
        </div>
      </div>
    </details>
  );
}

// Main Component
export default function I20DocumentVerificationTool({
  mode = "standalone",
  journeyContext,
  showHeader = true,
  className = "",
}: Props) {
  const { showToast } = useToast();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionCreationPromise = useRef<Promise<string | null> | null>(null);
  const toastRef = useRef(showToast);
  toastRef.current = showToast;

  // Document states
  const [step, setStep] = useState(1);
  const [expandedReviewGroup, setExpandedReviewGroup] = useState<{
    scope: string;
    key: string | null;
  } | null>(null);
  const [i20, setI20] = useState<I20SessionFields>({});
  const [passport, setPassport] = useState<PassportSessionFields>({});
  const [admission, setAdmission] = useState<AdmissionSessionFields>({});
  const [financial, setFinancial] = useState<FinancialInformation>(EMPTY_FINANCIAL);
  const [fundingError, setFundingError] = useState<string>("");

  // Loading & UI states
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<VerificationReport | null>(null);
  const [reportVersions, setReportVersions] = useState<ReportVersion[]>([]);
  const [selectedReportVersion, setSelectedReportVersion] = useState<number | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<Array<{ id: string; status: string; updated_at: string }>>(
    []
  );

  // File states
  const [i20File, setI20File] = useState<File | null>(null);
  const [passportFile, setPassportFile] = useState<File | null>(null);
  const [admissionFile, setAdmissionFile] = useState<File | null>(null);

  // Lazily create a session only when the user actually saves or uploads data
  const ensureSession = async (): Promise<string> => {
    if (sessionId) return sessionId;
    if (!sessionCreationPromise.current) {
      sessionCreationPromise.current = (async () => {
        try {
          const response = await fetch("/api/i20-verification", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              journeyId: mode === "journey" ? (journeyContext?.backendId ?? null) : null,
            }),
          });

          const data = await response.json();
          if (!response.ok || typeof data.session?.id !== "string") {
            throw new Error(data.error || "Failed to create session");
          }

          if (mode === "standalone") {
            setHistory((current) => [
              {
                id: data.session.id,
                status: data.session.status ?? "draft",
                updated_at: data.session.updated_at ?? new Date().toISOString(),
              },
              ...current.filter((item) => item.id !== data.session.id),
            ]);
          }
          return data.session.id;
        } catch (error) {
          sessionCreationPromise.current = null;
          throw error;
        }
      })();
    }

    const createdId = await sessionCreationPromise.current;
    if (!createdId) throw new Error("Unable to create verification session");
    setSessionId(createdId);
    return createdId;
  };

  // Load history and automatically restore the latest in-progress draft (no empty session created on visit)
  useEffect(() => {
    if (mode !== "standalone") return;
    let cancelled = false;

    fetch("/api/i20-verification")
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const sessions = Array.isArray(data.sessions) ? data.sessions : [];
        setHistory(sessions);

        const latestDraft = sessions.find(hasSavedDraftProgress);
        if (!latestDraft || sessionCreationPromise.current) return;

        const state = (latestDraft.state ?? {}) as Record<string, unknown>;
        setSessionId(latestDraft.id);
        setI20(restrictReviewFields((state.i20 as ReviewMap) ?? {}, "i20"));
        setPassport(restrictReviewFields((state.passport as ReviewMap) ?? {}, "passport"));
        setAdmission(
          restrictReviewFields((state.admissionLetter as ReviewMap) ?? {}, "admission_letter")
        );
        setFinancial(restrictFinancialInformation(state.financialInformation));
        setStep(Math.min(5, Math.max(1, Number(latestDraft.current_step ?? 1))));
        toastRef.current("Resumed your in-progress draft.", "info");
      })
      .catch(() => {
        /* silent */
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  // Reset local state to start a fresh review without creating an empty DB row immediately
  const startOver = () => {
    sessionCreationPromise.current = null;
    setSessionId(null);
    setStep(1);
    setExpandedReviewGroup(null);
    setI20({});
    setPassport({});
    setAdmission({});
    setFinancial(EMPTY_FINANCIAL);
    setI20File(null);
    setPassportFile(null);
    setAdmissionFile(null);
    setReport(null);
    setReportVersions([]);
    setSelectedReportVersion(null);
    showToast("Started a new review.", "info");
  };

  // Persist changes
  const persist = async (
    nextI20 = i20,
    nextPassport = passport,
    nextAdmission = admission,
    nextFinancial = financial,
    nextStep = step
  ) => {
    const activeId = await ensureSession();

    const response = await fetch("/api/i20-verification", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeId,
        currentStep: nextStep,
        state: {
          i20: nextI20,
          passport: nextPassport,
          admissionLetter: nextAdmission,
          financialInformation: nextFinancial,
        },
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.error || "Failed to save");
    }
  };

  // Extract document
  const extractDocument = async (kind: DocumentKind, file: File) => {
    setLoading(true);
    if (kind === "i20") setI20File(file);
    if (kind === "passport") setPassportFile(file);
    if (kind === "admission") setAdmissionFile(file);

    const endpoint =
      kind === "i20"
        ? "/api/ocr/i20"
        : kind === "passport"
          ? "/api/ocr/passport"
          : "/api/documents/extract-admission-letter";

    const form = new FormData();
    form.append("file", file);

    try {
      const response = await fetch(endpoint, { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Extraction failed");

      const source = kind === "i20" ? "i20" : kind === "passport" ? "passport" : "admission_letter";
      const fields = flattenExtraction(data.extracted, source);

      if (source === "i20") {
        await persist(fields, passport, admission, financial, 1);
        setI20(fields);
      } else if (source === "passport") {
        await persist(i20, fields, admission, financial, 2);
        setPassport(fields);
      } else {
        await persist(i20, passport, fields, financial, 3);
        setAdmission(fields);
      }
      setReport(null);
      setSelectedReportVersion(null);

      showToast(
        `${kind === "i20" ? "I-20" : kind === "passport" ? "Passport" : "Admission letter"} extracted successfully.`,
        "success"
      );
    } catch (error) {
      if (kind === "i20") setI20File(null);
      if (kind === "passport") setPassportFile(null);
      if (kind === "admission") setAdmissionFile(null);
      showToast(error instanceof Error ? error.message : "Extraction failed", "error");
    } finally {
      setLoading(false);
    }
  };

  // Update review section
  const setReviewSection = async (
    source: "i20" | "passport" | "admission",
    updates: Array<[string, FieldReview]>
  ) => {
    const updateMap = (current: ReviewMap) => ({
      ...current,
      ...Object.fromEntries(updates),
    });

    if (source === "i20") {
      const next = updateMap(i20);
      await persist(next);
      setI20(next);
    } else if (source === "passport") {
      const next = updateMap(passport);
      await persist(i20, next);
      setPassport(next);
    } else {
      const next = updateMap(admission);
      await persist(i20, passport, next);
      setAdmission(next);
    }
    setReport(null);
    setSelectedReportVersion(null);
  };

  // Update financial
  const updateFinancial = (updates: Partial<FinancialInformation>) => {
    setFinancial((prev) => {
      const next = { ...prev, ...updates };
      
      // Validate funding amount
      if (next.availableFundingAmount !== null && next.availableFundingAmount <= 0) {
        setFundingError("Funding amount must be greater than 0");
      } else {
        setFundingError("");
      }
      
      // Persist changes
      persist(i20, passport, admission, next, 4).catch((error) =>
        showToast(error instanceof Error ? error.message : "Failed to save", "error")
      );
      
      setReport(null);
      setSelectedReportVersion(null);
      
      return next;
    });
  };

  // Generate report
  const generateReport = async () => {
    setLoading(true);

    try {
      const activeId = await ensureSession();
      const response = await fetch(`/api/i20-verification/${activeId}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          i20,
          passport,
          admissionLetter: admission,
          financialInformation: financial,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Report generation failed");

      setReport(data.report);
      if (mode === "standalone") {
        setHistory((current) =>
          current.map((item) =>
            item.id === activeId
              ? { ...item, status: "completed", updated_at: new Date().toISOString() }
              : item
          )
        );
      }
      if (typeof data.version === "number" && typeof data.reportId === "string") {
        const version: ReportVersion = {
          id: data.reportId,
          version: data.version,
          generated_at: data.generatedAt ?? data.report.generatedAt,
          report: data.report,
        };
        setReportVersions((current) =>
          [version, ...current.filter((item) => item.id !== version.id)].sort(
            (a, b) => b.version - a.version
          )
        );
        setSelectedReportVersion(data.version);
      }
      showToast("Report generated.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to generate report", "error");
    } finally {
      setLoading(false);
    }
  };

  // Open history session
  const openHistorySession = async (id: string) => {
    try {
      const response = await fetch(`/api/i20-verification?id=${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to load session");

      const session = data.session;
      const state = session.state ?? {};
      setSessionId(session.id);
      setI20(restrictReviewFields(state.i20 ?? {}, "i20"));
      setPassport(restrictReviewFields(state.passport ?? {}, "passport"));
      setAdmission(restrictReviewFields(state.admissionLetter ?? {}, "admission_letter"));
      setFinancial(restrictFinancialInformation(state.financialInformation));
      setStep(session.current_step ?? 1);
      setI20File(null);
      setPassportFile(null);
      setAdmissionFile(null);

      const versions: ReportVersion[] = Array.isArray(session.i20_verification_reports)
        ? session.i20_verification_reports
            .filter(
              (item: Partial<ReportVersion>) =>
                typeof item.id === "string" &&
                typeof item.version === "number" &&
                Boolean(item.report)
            )
            .map((item: ReportVersion) => ({
              ...item,
              generated_at: item.generated_at ?? item.report.generatedAt,
            }))
            .sort((a: ReportVersion, b: ReportVersion) => b.version - a.version)
        : [];

      setReportVersions(versions);
      setSelectedReportVersion(versions[0]?.version ?? null);
      setReport(versions[0]?.report ?? null);
      setHistoryOpen(false);
      showToast("Session loaded.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Failed to load session", "error");
    }
  };

  // Calculate UI state
  const activeMap = step === 1 ? i20 : step === 2 ? passport : step === 3 ? admission : null;
  const activeSource = step === 1 ? "i20" : step === 2 ? "passport" : "admission";
  const activeGroups = useMemo(() => {
    if (!activeMap) return [];
    const grouped = new Map<string, Array<[string, FieldReview]>>();
    Object.entries(activeMap).forEach((entry) => {
      const [key] = entry;
      const group =
        activeSource === "passport"
          ? "student"
          : activeSource === "admission"
            ? key === "schoolContactUponArrival"
              ? "arrival"
              : ["schoolName", "schoolAddress", "schoolCode", "approvalDate"].includes(key)
                ? "school"
                : "program"
            : key === "sevisId"
              ? "student"
              : key.split(".")[0];
      grouped.set(group, [...(grouped.get(group) ?? []), entry]);
    });

    const labels: Record<string, string> = {
      student: activeSource === "i20" ? "Student information" : "Passport details",
      school: "School information",
      program: "Program information",
      financials: "Financial information",
      arrival: "Arrival contact",
    };
    return [...grouped.entries()].map(([key, entries]) => ({
      key,
      title: labels[key] ?? sectionLabel(key),
      entries,
    }));
  }, [activeMap, activeSource]);

  const reviewAccordionScope = `${step}:${activeSource}`;
  const expandedReviewGroupKey =
    expandedReviewGroup?.scope === reviewAccordionScope
      ? expandedReviewGroup.key
      : activeGroups[0]?.key ?? null;

  const completedCount =
    (Object.keys(i20).length > 0 ? 1 : 0) +
    (Object.keys(passport).length > 0 ? 1 : 0) +
    (Object.keys(admission).length > 0 ? 1 : 0) +
    (financial.primaryFundingSource && financial.availableFundingAmount !== null ? 1 : 0);

  const sponsorDetailsRequired =
    financial.primaryFundingSource === "parents_family" ||
    financial.primaryFundingSource === "government_employer_sponsorship" ||
    financial.primaryFundingSource === "other";

  const fundingComplete =
    financial.primaryFundingSource !== "" &&
    financial.availableFundingAmount !== null &&
    (!sponsorDetailsRequired || financial.sponsorRelationship.trim().length > 0);

  const activeDocumentTitle =
    step === 1 ? "I-20" : step === 2 ? "Passport" : step === 3 ? "Admission letter" : "";
  const canContinue =
    step === 1
      ? Object.keys(i20).length > 0
      : step === 2
        ? Object.keys(passport).length > 0
        : step === 3
          ? Object.keys(admission).length > 0
          : step === 4
            ? fundingComplete
            : true;

  const reportDocuments = useMemo(() => {
    const labels: Record<"i20" | "passport" | "admission_letter", string> = {
      i20: "Form I-20",
      passport: "Passport",
      admission_letter: "Admission letter",
    };
    const byType = new Map(
      (report?.documents ?? []).map((doc) => [doc.documentType, doc]),
    );
    return (["i20", "passport", "admission_letter"] as const).map((type) => {
      const doc = byType.get(type);
      return {
        type,
        label: doc?.label ?? labels[type],
        processed: doc?.status === "processed",
        fieldCount: doc?.fieldCount ?? 0,
        reviewedFieldCount: doc?.reviewedFieldCount ?? 0,
        recorded: Boolean(doc),
      };
    });
  }, [report?.documents]);

  const checklistItems = [
    {
      stepNumber: 1,
      label: "Form I-20",
      detail:
        Object.keys(i20).length > 0
          ? `${Object.keys(i20).length} fields extracted`
          : "Primary document",
      done: Object.keys(i20).length > 0,
    },
    {
      stepNumber: 2,
      label: "Passport",
      detail:
        Object.keys(passport).length > 0
          ? `${Object.keys(passport).length} fields extracted`
          : "Identity details",
      done: Object.keys(passport).length > 0,
    },
    {
      stepNumber: 3,
      label: "Admission letter",
      detail:
        Object.keys(admission).length > 0
          ? `${Object.keys(admission).length} fields extracted`
          : "School & program",
      done: Object.keys(admission).length > 0,
    },
    {
      stepNumber: 4,
      label: "Funding estimate",
      detail: fundingComplete
        ? `${financial.currency === "USD" ? "$" : "Rs"} ${financial.availableFundingAmount?.toLocaleString("en-US")} ${financial.currency}`
        : "Applicant-provided",
      done: fundingComplete,
    },
  ];

  const answerPanel = (
    <div className="flex h-full flex-col">
      <p className="text-tool-muted text-[11px] font-semibold tracking-[0.16em] uppercase">
        {step === 5 && report ? "Documents reviewed" : "Verification status"}
      </p>
      <h2 className="text-tool-ink mt-1 font-serif text-2xl font-semibold tracking-tight">
        {step === 5 ? (report ? "Review inputs" : "Ready to generate") : `${activeDocumentTitle} Review`}
      </h2>
      <p className="text-tool-muted mt-1.5 text-xs leading-relaxed">
        {step <= 3
          ? "Upload each document and review extracted values before continuing."
          : step === 4
            ? "Funding details are self-reported estimates kept separate from document evidence."
            : report
              ? "Extraction status only; no document is authenticated by this report."
              : "Generate the report to compare all available values across your documents."}
      </p>

      <div className="mt-5 space-y-3">
        {/* Progress bar */}
        <div className="border-tool-line bg-tool-card rounded-xl border px-4 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-tool-muted font-medium">Completion</span>
            <span className="text-tool-ink font-bold tabular-nums">{completedCount}/4 ready</span>
          </div>
          <div className="bg-tool-card-sunken mt-2 h-1.5 overflow-hidden rounded-full">
            <div
              className="h-full rounded-full bg-[var(--tool-accent)] transition-all duration-500"
              style={{ width: `${Math.min(100, (completedCount / 4) * 100)}%` }}
            />
          </div>
        </div>

        {/* Report mode: Documents reviewed list */}
        {step === 5 && report ? (
          <div className="border-tool-line bg-tool-card divide-y divide-tool-line overflow-hidden rounded-xl border">
            {reportDocuments.map((doc) => (
              <div key={doc.type} className="flex items-center gap-3 px-3.5 py-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    doc.processed
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "bg-tool-card-sunken text-tool-muted"
                  }`}
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-tool-ink truncate text-xs font-semibold">{doc.label}</p>
                  <p className="text-tool-muted truncate text-[11px]">
                    {doc.recorded
                      ? doc.processed
                        ? `${doc.fieldCount} extracted · ${doc.reviewedFieldCount} reviewed`
                        : "Not provided"
                      : "Not recorded"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    doc.processed
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-tool-line bg-tool-card-sunken text-tool-muted"
                  }`}
                >
                  {doc.recorded ? (doc.processed ? "Done" : "Skipped") : "—"}
                </span>
              </div>
            ))}
          </div>
        ) : (
          /* Steps 1-4 (or pre-report Step 5): Interactive checklist */
          <div className="border-tool-line bg-tool-card divide-y divide-tool-line overflow-hidden rounded-xl border">
            {checklistItems.map((item) => {
              const active = step === item.stepNumber;
              return (
                <button
                  key={item.stepNumber}
                  type="button"
                  onClick={() => setStep(item.stepNumber)}
                  className={`flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                    active ? "bg-[var(--tool-accent-tint)]/55" : "hover:bg-tool-card-sunken/60"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      item.done
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : active
                          ? "border-[var(--tool-accent)] bg-tool-card text-[var(--tool-accent-ink)]"
                          : "border-tool-line bg-tool-card-sunken text-tool-muted"
                    }`}
                  >
                    {item.done ? <Check className="h-3.5 w-3.5" /> : item.stepNumber}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-tool-ink truncate text-xs font-semibold">{item.label}</p>
                    <p className="text-tool-muted truncate text-[11px]">{item.detail}</p>
                  </div>
                  {active && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tool-accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Recommended next steps (Step 5 report view) */}
        {step === 5 && report && report.recommendedNextSteps.length > 0 && (
          <div className="border-tool-line bg-tool-card rounded-xl border px-4 py-3.5">
            <p className="text-tool-ink text-xs font-semibold">Recommended next steps</p>
            <ol className="mt-2.5 space-y-2">
              {report.recommendedNextSteps.map((nextStep, index) => (
                <li
                  key={`${index}-${nextStep}`}
                  className="text-tool-muted flex items-start gap-2.5 text-[11.5px] leading-relaxed"
                >
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--tool-accent-tint)] text-[9px] font-bold text-[var(--tool-accent-ink)]">
                    {index + 1}
                  </span>
                  <span>{nextStep}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <p className="text-tool-muted mt-auto pt-6 text-[11px] leading-relaxed">
        This tool checks document consistency only. It does not authenticate documents or verify
        official government records.
      </p>
    </div>
  );

  const workArea = (
    <div>
      {step <= 3 && (
        <div className="space-y-6">
          <section>
            <p className="dark:text-tool-accent-ink text-[11px] font-bold tracking-[0.14em] text-[var(--tool-accent)] uppercase">
              Step {step} of 5
            </p>
            <h2 className="text-tool-ink mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-[26px]">
              Upload {activeDocumentTitle}
            </h2>
            <p className="text-tool-muted mt-1.5 max-w-2xl text-sm leading-relaxed">
              {step === 1
                ? "Use the I-20 you plan to present. The file is kept in this verification workflow."
                : step === 2
                  ? "Upload the passport used for the applicant's identity details."
                  : "Upload the university admission or acceptance letter."}
            </p>

            <div className="mt-5">
              <FileUpload
                fieldName={`i20-${step}-document`}
                accept=".pdf,image/jpeg,image/png"
                multiple={false}
                file={step === 1 ? i20File : step === 2 ? passportFile : admissionFile}
                completedLabel={
                  Object.keys(step === 1 ? i20 : step === 2 ? passport : admission).length > 0
                    ? `${activeDocumentTitle} processed in this draft`
                    : undefined
                }
                height="230px"
                variant="premium"
                showPreview
                title={`Upload ${activeDocumentTitle}`}
                description="Drag and drop the document here"
                buttonText="Choose document"
                helperText="PDF, JPG or PNG · maximum 10 MB"
                icon={<UploadCloud className="h-8 w-8 text-[var(--tool-accent)]" />}
                onFileUpload={(_, uploadedFile) => {
                  if (uploadedFile instanceof File) {
                    void extractDocument(
                      step === 1 ? "i20" : step === 2 ? "passport" : "admission",
                      uploadedFile
                    );
                  } else if (uploadedFile === null) {
                    if (step === 1) setI20File(null);
                    if (step === 2) setPassportFile(null);
                    if (step === 3) setAdmissionFile(null);
                  }
                }}
              />
            </div>

            {loading && (
              <div className="border-tool-line bg-tool-card-sunken text-tool-ink mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--tool-accent)]" />
                Reading and organizing the document...
              </div>
            )}
          </section>

          {activeMap && Object.keys(activeMap).length > 0 && (
            <section className="border-tool-line border-t pt-6">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-tool-muted text-[11px] font-bold tracking-[0.14em] uppercase">
                    Extracted information
                  </p>
                  <h3 className="text-tool-ink mt-1 font-serif text-xl font-semibold">
                    Review before continuing
                  </h3>
                </div>
                <span className="border-tool-line bg-tool-card-sunken text-tool-muted hidden rounded-full border px-3 py-1.5 text-[11px] font-semibold sm:inline-flex">
                  {Object.keys(activeMap).length} fields
                </span>
              </div>

              <div className="space-y-3">
                {activeGroups.map((group) => (
                  <ReviewSection
                    key={group.key}
                    title={group.title}
                    entries={group.entries}
                    open={expandedReviewGroupKey === group.key}
                    onOpenChange={(open) =>
                      setExpandedReviewGroup({
                        scope: reviewAccordionScope,
                        key: open ? group.key : null,
                      })
                    }
                    onSave={(updates) =>
                      setReviewSection(
                        activeSource as "i20" | "passport" | "admission",
                        updates
                      )
                    }
                    onConfirm={(updates) =>
                      setReviewSection(
                        activeSource as "i20" | "passport" | "admission",
                        updates
                      )
                    }
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {step === 4 && (
        <section>
          <p className="dark:text-tool-accent-ink text-[11px] font-bold tracking-[0.14em] text-[var(--tool-accent)] uppercase">
            Step 4 of 5
          </p>
          <h2 className="text-tool-ink mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-[26px]">
            Funding information
          </h2>
          <p className="text-tool-muted mt-1.5 max-w-2xl text-sm leading-relaxed">
            Add a practical estimate of the funds available to the applicant.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="text-tool-ink mb-2 block text-sm font-semibold"
                htmlFor="primary-funding-source"
              >
                Primary funding source
              </label>
              <CustomDropdown
                id="primary-funding-source"
                value={financial.primaryFundingSource}
                onChange={(value) => {
                  if (!isFundingSource(value)) return;
                  updateFinancial({
                    primaryFundingSource: value,
                    sponsorRelationship: "",
                  });
                }}
                options={FUNDING_SOURCE_OPTIONS}
                placeholder="Select source"
                triggerClassName="min-h-[62px] rounded-2xl border border-tool-line bg-tool-card-sunken text-tool-ink shadow-none hover:bg-tool-card-sunken focus:border-[var(--tool-accent)]"
              />
            </div>

            <div>
              <CurrencyInput
                label="Available funding"
                value={financial.availableFundingAmount}
                currency={financial.currency as "USD" | "PKR"}
                error={fundingError}
                onAmountChange={(amount) => {
                  updateFinancial({
                    availableFundingAmount: amount,
                  });
                }}
                onCurrencyChange={(curr) => {
                  updateFinancial({
                    currency: curr,
                    availableFundingAmount:
                      curr === "USD" ? financial.availableFundingAmount : null,
                    convertedAmountUsd: null,
                  });
                }}
                onConvertedAmount={(convertedUsd) => {
                  if (financial.currency === "PKR" && convertedUsd !== null) {
                    updateFinancial({
                      convertedAmountUsd: convertedUsd,
                    });
                  }
                }}
                showConversionInfo={true}
              />
            </div>

            {sponsorDetailsRequired && (
              <div className="sm:col-span-2">
                <label
                  className="text-tool-ink mb-2 block text-sm font-semibold"
                  htmlFor="funding-sponsor-details"
                >
                  Sponsor relationship or type
                </label>
                <input
                  id="funding-sponsor-details"
                  value={financial.sponsorRelationship}
                  onChange={(event) => {
                    updateFinancial({ sponsorRelationship: event.target.value });
                  }}
                  placeholder="For example, father, relative, or sponsoring organization"
                  className="border-tool-line bg-tool-card-sunken text-tool-ink min-h-[62px] w-full rounded-2xl border px-3.5 py-3 text-sm outline-none focus:border-[var(--tool-accent)] focus:ring-4 focus:ring-[var(--tool-accent)]/10"
                />
              </div>
            )}
          </div>

          <div className="border-tool-line bg-tool-card-sunken mt-5 flex items-start gap-3 rounded-2xl border p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tool-accent)]" />
            <p className="text-tool-muted text-xs leading-relaxed">
              This amount is not verified financial evidence. Missing supporting documents will
              remain review items, not negative conclusions.
            </p>
          </div>
        </section>
      )}

      {step === 5 && (
        <section>
          {report ? (
            <I20VerificationReportView
              report={report}
              version={selectedReportVersion}
              versions={reportVersions}
              onVersionChange={(version) => {
                const selected = reportVersions.find((item) => item.version === version);
                if (!selected) return;
                setReport(selected.report);
                setSelectedReportVersion(selected.version);
              }}
            />
          ) : (
            <div className="mt-5">
              <p className="dark:text-tool-accent-ink text-[11px] font-bold tracking-[0.14em] text-[var(--tool-accent)] uppercase">
                Step 5 of 5
              </p>
              <h2 className="text-tool-ink mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-[26px]">
                Verification report
              </h2>
              <div className="border-tool-line bg-tool-card-sunken mt-5 rounded-2xl border p-6 text-center sm:p-8">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]">
                  <FileCheck2 className="h-6 w-6" />
                </span>
                <h3 className="text-tool-ink mt-4 font-serif text-xl font-semibold">
                  Ready for your consistency check
                </h3>
                <p className="text-tool-muted mx-auto mt-2 max-w-lg text-sm leading-relaxed">
                  We will compare the values available across the documents. Missing information is
                  reported for review rather than blocking the report.
                </p>
                <button
                  type="button"
                  onClick={() => void generateReport()}
                  disabled={loading}
                  className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--tool-accent-btn)] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  {loading ? "Generating report..." : "Generate report"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="border-tool-line mt-7 flex items-center justify-between border-t pt-5">
        <button
          type="button"
          onClick={() => setStep((current) => Math.max(1, current - 1))}
          disabled={step === 1}
          className="border-tool-line text-tool-ink hover:bg-tool-card-sunken inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          {step === 5 && report && (
            <button
              type="button"
              onClick={startOver}
              className="border-tool-line text-tool-ink hover:bg-tool-card-sunken inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition"
            >
              <RotateCcw className="h-4 w-4" />
              Start over
            </button>
          )}
          {step < 5 && (
            <button
              type="button"
              onClick={() => {
                const next = step + 1;
                persist(i20, passport, admission, financial, next)
                  .then(() => setStep(next))
                  .catch((error) =>
                    showToast(error instanceof Error ? error.message : "Save failed", "error")
                  );
              }}
              disabled={!canContinue || loading}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--tool-accent-btn)] px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <ToolLayout
        theme="i20"
        showHeader={showHeader}
        title="I-20 Fact Check"
        tagline="Check your documents. Know what needs attention."
        category="F-1 Student Visa"
        priceOrDuration="5-minute review"
        layout="split"
        quickAccessItem={
          mode === "journey"
            ? undefined
            : {
                id: "i20-document-verification",
                title: "I-20 Fact Check",
                href: "/i20-document-verification",
                icon_name: "FileCheck2",
              }
        }
        historyAction={
          mode === "standalone"
            ? {
                label: "History",
                count: history.length,
                isOpen: historyOpen,
                onClick: () => setHistoryOpen(true),
              }
            : undefined
        }
        answer={answerPanel}
        rules={[
          { label: "Documents", value: "I-20, passport, admission letter" },
          { label: "Report scope", value: "Consistency review" },
          { label: "Financial data", value: "Applicant-provided estimate" },
        ]}
        faqs={[
          {
            question: "Does this verify my I-20 or passport with the government?",
            answer:
              "No. It compares the latest values you review and never verifies official government records or document authenticity.",
          },
          {
            question: "Are OCR values changed when I correct a field?",
            answer:
              "No. Original extraction remains preserved separately, while the corrected value is used for the report.",
          },
          {
            question: "What happens if a field is missing?",
            answer:
              "A missing field is reported as unavailable and is not treated as a discrepancy unless both sources contain conflicting values.",
          },
        ]}
        disclaimer="This is a preparation assistant, not a guarantee of visa approval or document authenticity."
        className={className}
      >
        {workArea}
      </ToolLayout>

      {mode === "standalone" && (
        <I20VerificationHistoryModal
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          history={history}
          onOpenSession={(id) => void openHistorySession(id)}
          isJourney={false}
        />
      )}
    </>
  );
}
