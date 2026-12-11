// components/RegisterReceiptStep.tsx
import { JOURNEY_STEP_SHELL, JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useState, useEffect, useCallback, useRef } from "react";
import { E, msg } from "@/lib/errors";
import { RECEIPT_SAVED_EVENT } from "@/lib/journey/dashboard/caseFacts";
import { Globe, Lock } from "lucide-react";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { GuideTutorialOverlay } from "../GuideTutorialOverlays";
import {
  fmtDate,
  fmtDateTime,
  buildTimelineItems,
  type ReceiptRecord,
  type RegisterReceiptPayload,
  type RegisterReceiptError,
} from "@/lib/register-receipt";
import { ReceiptFormatChip } from "./ReceiptFormatChip";
import { useLanguage } from "@/app/context/LanguageContext";

// ─── Tiny SVG helpers ──────────────────────────────────────────────────────────

const CheckIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);
const BookIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px] text-[var(--rv-ch1-accent)]"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="2" y="3" width="20" height="14" rx="2" />
    <path d="M8 21h8M12 17v4" />
  </svg>
);
const ArrowRight = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[11px] h-[11px]"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);
const EditIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[14px] h-[14px]"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

// ─── Inline upgrade nudge banner ───────────────────────────────────────────────

interface UpgradeNudgeProps {
  title: string;
  description: string;
  onUpgrade: () => void;
  onDismiss: () => void;
}

const UpgradeNudge: React.FC<UpgradeNudgeProps> = ({
  title,
  description,
  onUpgrade,
  onDismiss,
}) => (
  <div className="rounded-2xl p-4 mb-4 animate-in fade-in slide-in-from-top-2 duration-200 bg-[var(--rv-ch1-chip-bg)] border-[1.5px] border-[var(--rv-ch1-chip-border)]">
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 bg-[var(--rv-ch1)]">
        <span className="plan-icon plan-icon--premium scale-110" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-bold mb-1 text-[var(--rv-ch1-accent)]">
          {title}
        </div>
        <div className="text-[13px] leading-[1.6] text-foreground/90">
          {description}
        </div>
        <div className="flex gap-2 mt-3 flex-wrap">
          <button
            onClick={onUpgrade}
            className="px-4 py-1.5 rounded-full text-[13px] font-bold text-white transition-colors bg-[var(--rv-ch1)] hover:bg-[var(--rv-ch1-dark)]"
          >
            Upgrade Plan
          </button>
          <button
            onClick={onDismiss}
            className="px-4 py-1.5 rounded-full text-[13px] font-semibold transition-colors border-[1.5px] border-[var(--rv-ch1-chip-border)] text-[var(--rv-ch1-accent)] bg-transparent hover:bg-[var(--rv-ch1-feature-bg)]"
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  </div>
);

// ─── Vault document shape ──────────────────────────────────────────────────────

export interface VaultFile {
  file: File;
  uploadDate: Date;
  quality: "excellent" | "good" | "needs-review";
}

// ─── Status Timeline ───────────────────────────────────────────────────────────

const StatusTimelinePanel: React.FC<{ record: ReceiptRecord }> = ({ record }) => {
  const items = buildTimelineItems(record);

  const summaryCards = [
    { k: "Receipt Number", v: record.receiptNumber },
    { k: "Tracking", v: "Enabled" },
    {
      k: "Notice Date",
      v: record.noticeDate ? fmtDate(record.noticeDate) : "Not provided",
    },
    {
      k: "Priority Date",
      v: record.priorityDate ? fmtDate(record.priorityDate) : "Not provided",
    },
    { k: "Last Known Status", v: record.lastKnownStatus },
    { k: "Last Checked", v: fmtDateTime(record.lastCheckedAt) },
  ];

  return (
    <div
      className="w-full rounded-2xl overflow-hidden flex flex-col mt-6 bg-[var(--rv-ch1-module-bg)] border-[1.5px] border-[var(--rv-ch1)]"
      style={{
        boxShadow: "0 12px 30px rgba(0, 0, 0, 0.15)",
      }}
    >
      <div className="px-6 py-4 border-b border-[var(--rv-ch1)]/20">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--rv-ch1)]">
          Post-Filing Checkpoint
        </div>
        <div className="text-[18px] font-semibold text-white">
          Receipt Registered · Status Timeline
        </div>
      </div>
      <div className="px-6 py-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-6">
          {summaryCards.map(({ k, v }) => (
            <div
              key={k}
              className="rounded-xl p-3 border border-[var(--rv-ch1)]/30 bg-[var(--rv-ch1-feature-bg)]"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1 text-[var(--rv-ch1)]">
                {k}
              </div>
              <div className="text-[13px] font-semibold text-white">
                {v}
              </div>
            </div>
          ))}
        </div>
        <div className="h-px mb-5 bg-[var(--rv-ch1)]/20" />
        <div className="flex flex-col gap-2">
          {items.map((item, i) => (
            <div
              key={i}
              className="flex gap-3 items-start rounded-xl p-3 border border-[var(--rv-ch1)]/30 bg-[var(--rv-ch1-feature-bg)]"
            >
              <span className="w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0 bg-[var(--rv-ch1)]" />
              <div>
                <div className="text-[13px] font-bold text-white">
                  {item.title}
                </div>
                <div className="text-[12px] text-[var(--rv-ch1-text)]">
                  {item.sub}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   API CALLS
───────────────────────────────────────────────────────────── */

async function postReceipt(
  journeyId: string,
  payload: RegisterReceiptPayload
): Promise<{ record: ReceiptRecord | null; error: string }> {
  console.log("[RegisterReceiptStep v2] postReceipt initiated", { journeyId, payload });
  try {
    const res = await fetch(`/api/receipt/journey?journeyId=${encodeURIComponent(journeyId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    console.log("[RegisterReceiptStep v2] postReceipt raw response:", data);
    if (!res.ok || "error" in data) {
      return { record: null, error: msg(E.JOURNEY_RECEIPT_SAVE_FAILED) };
    }
    const record: ReceiptRecord = {
      receiptNumber: data.receipt_number || data.receiptNumber || "",
      noticeDate: data.notice_date || data.noticeDate || null,
      priorityDate: data.priority_date || data.priorityDate || null,
      caseLabel: data.case_label || data.caseLabel || null,
      source: data.source || "manual",
      trackingEnabled: !!(data.tracking_enabled ?? data.trackingEnabled),
      lastKnownStatus: data.last_known_status || data.lastKnownStatus || null,
      lastCheckedAt: data.last_checked_at || data.lastCheckedAt || null,
      savedAt: data.saved_at || data.savedAt || null,
    };
    return { record, error: "" };
  } catch {
    console.error("[RegisterReceiptStep v2] postReceipt network error");
    return { record: null, error: "Network error while saving receipt, please try again." };
  }
}

async function fetchReceipt(journeyId: string) {
  console.log("[RegisterReceiptStep v2] fetchReceipt initiated for journeyId:", journeyId);
  try {
    const res = await fetch(`/api/receipt/journey?journeyId=${encodeURIComponent(journeyId)}`);
    const data = await res.json();
    console.log("[RegisterReceiptStep v2] fetchReceipt raw response:", data);
    if (!res.ok || data.error) return { record: null, error: msg(E.JOURNEY_RECEIPT_FETCH_FAILED) };
    const record: ReceiptRecord = {
      receiptNumber: data.receipt_number || data.receiptNumber || "",
      noticeDate: data.notice_date || data.noticeDate || null,
      priorityDate: data.priority_date || data.priorityDate || null,
      caseLabel: data.case_label || data.caseLabel || null,
      source: data.source || "manual",
      trackingEnabled: !!(data.tracking_enabled ?? data.trackingEnabled),
      lastKnownStatus: data.last_known_status || data.lastKnownStatus || null,
      lastCheckedAt: data.last_checked_at || data.lastCheckedAt || null,
      savedAt: data.saved_at || data.savedAt || null,
    };
    return { record, error: "" };
  } catch {
    console.error("[RegisterReceiptStep v2] fetchReceipt network error");
    return { record: null, error: "Network error while fetching receipt" };
  }
}

// ─── Shared error banner ───────────────────────────────────────────────────────

const ErrorBanner: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div className="rounded-lg p-3 text-[13px] mb-4 bg-destructive/10 border border-destructive/30 text-destructive">
      {message}
    </div>
  ) : null;

// ─── Manual entry form ─────────────────────────────────────────────────────────

interface ManualFormProps {
  onBack: () => void;
  onSaved: (r: ReceiptRecord) => void;
  existingRecord: ReceiptRecord | null;
  guard?: () => boolean;
  /** If true, the Save button shows an upgrade nudge instead of saving */
  trackingLocked?: boolean;
  onTrackingLocked?: () => void;
}

const ManualForm: React.FC<ManualFormProps & { journeyId: string }> = ({
  onBack,
  onSaved,
  existingRecord,
  journeyId,
  guard,
  trackingLocked,
  onTrackingLocked,
}) => {
  const isUpdate = existingRecord !== null;
  const [fields, setFields] = useState({
    receiptNumber: existingRecord?.receiptNumber ?? "",
    noticeDate: existingRecord?.noticeDate ?? "",
    priorityDate: existingRecord?.priorityDate ?? "",
    caseLabel: existingRecord?.caseLabel ?? "",
  });
  console.log("[RegisterReceiptStep] current journeyId:", journeyId); // Add this line
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value }));
  const focusBorder = (e: React.FocusEvent<HTMLInputElement>) =>
    (e.target.style.borderColor = "var(--rv-ch1)");
  const blurBorder = (e: React.FocusEvent<HTMLInputElement>) =>
    (e.target.style.borderColor = "hsl(var(--border))");

  useEffect(() => {
    console.log("[ManualForm v2] noticeDate state updated:", fields.noticeDate);
  }, [fields.noticeDate]);

  async function handleSubmit() {
    // If tracking is locked for this tier, show the upgrade nudge instead
    if (trackingLocked && !isUpdate) {
      onTrackingLocked?.();
      return;
    }
    if (guard && !guard()) return;
    setLoading(true);
    setError("");
    const { record, error: err } = await postReceipt(journeyId, {
      ...fields,
      source: "manual",
    });
    setLoading(false);
    if (err) {
      setError(err);
      return;
    }
    if (record) onSaved(record);
  }

  return (
    <div className="rounded-2xl p-5 md:p-10 mb-6 bg-card border-[1.5px] border-[var(--rv-ch1-chip-border)]">
      <div className="text-[22px] mb-2 font-semibold text-foreground">
        {isUpdate ? "Update receipt details" : "Register the receipt notice"}
      </div>
      <div className="text-[14px] mb-6 text-muted-foreground">
        {isUpdate
          ? "You can update dates and the case label. The receipt number is locked to prevent accidental re-registration."
          : "Enter the receipt number and dates exactly as they appear on your USCIS notice. You will not be able to update the receipt number later, so please enter it carefully."}
      </div>
      <ErrorBanner message={error} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-4">
        <div className="md:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider flex items-center justify-between text-muted-foreground">
            <span>Receipt Number</span>
            {isUpdate && (
              <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground normal-case tracking-normal">
                <Lock className="w-3 h-3 text-muted-foreground" /> Locked
              </span>
            )}
          </label>
          <input
            className={`rounded-lg px-4 py-3 text-[15px] outline-none transition-colors border-[1.5px] ${
              isUpdate
                ? "border-border text-muted-foreground bg-muted cursor-not-allowed"
                : "border-border text-foreground bg-background cursor-text"
            }`}
            placeholder="IOE1234567890"
            maxLength={13}
            value={fields.receiptNumber}
            readOnly={isUpdate}
            onChange={isUpdate ? undefined : set("receiptNumber")}
            onFocus={isUpdate ? undefined : focusBorder}
            onBlur={isUpdate ? undefined : blurBorder}
          />
          <ReceiptFormatChip value={fields.receiptNumber} />
          {!isUpdate && (
            <p className="text-[11.5px] text-muted-foreground mt-1">
              Double-check your receipt number carefully, it cannot be updated or changed once saved.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Notice Date
          </label>
          <input
            className="rounded-lg px-4 py-3 text-[15px] outline-none border-[1.5px] border-border bg-background text-foreground"
            type="date"
            value={fields.noticeDate}
            max={new Date().toISOString().split("T")[0]}
            onChange={set("noticeDate")}
            onFocus={focusBorder}
            onBlur={blurBorder}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Priority Date
          </label>
          <input
            className="rounded-lg px-4 py-3 text-[15px] outline-none border-[1.5px] border-border bg-background text-foreground"
            type="date"
            value={fields.priorityDate}
            max={new Date().toISOString().split("T")[0]}
            onChange={set("priorityDate")}
            onFocus={focusBorder}
            onBlur={blurBorder}
          />
        </div>
        <div className="md:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Case Label <span className="normal-case font-normal">(optional)</span>
          </label>
          <input
            className="rounded-lg px-4 py-3 text-[15px] outline-none border-[1.5px] border-border bg-background text-foreground"
            placeholder="IR-1 I-130 · March 2026 filing"
            value={fields.caseLabel}
            onChange={set("caseLabel")}
            onFocus={focusBorder}
            onBlur={blurBorder}
          />
        </div>
      </div>
      <div className="rounded-lg p-3 text-[13px] mb-5 bg-[var(--rv-ch1-chip-bg)] border border-[var(--rv-ch1-chip-border)] text-foreground">
        Always confirm the receipt number before saving. It is the primary key used for case
        tracking and cannot be changed later.
      </div>

      {/* Tracking locked notice for Basic tier (new registration only) */}
      {trackingLocked && !isUpdate && (
        <div className="rounded-xl p-3 mb-4 flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30">
          <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <p className="text-[12.5px] leading-[1.6] text-amber-700 dark:text-amber-400">
            <strong>Tracking is not included in your current plan.</strong> Your details will be
            saved, but automatic case status monitoring requires a higher tier. You can upgrade any
            time to enable tracking.
          </p>
        </div>
      )}

      {/* Desktop Buttons */}
      <div className="hidden md:flex gap-2">
        <button
          className="px-5 py-2 rounded-full text-[14px] font-semibold bg-card border-[1.5px] border-[var(--rv-ch1)] text-[var(--rv-ch1-accent)]"
          onClick={onBack}
          disabled={loading}
        >
          Back
        </button>
        <button
          className="px-5 py-2 rounded-full text-[14px] font-semibold text-white bg-[var(--rv-ch1)] hover:bg-[var(--rv-ch1-dark)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
          onClick={handleSubmit}
          disabled={loading}
        >
          {trackingLocked && !isUpdate && <Lock className="w-3.5 h-3.5" />}
          {loading
            ? "Saving..."
            : isUpdate
              ? "Save Changes"
              : trackingLocked
                ? "Save Receipt (Tracking Locked)"
                : "Save Receipt & Enable Tracking"}
        </button>
      </div>

      {/* Mobile Buttons */}
      <div className="flex md:hidden flex-col gap-2 w-full mt-2">
        <button
          className="w-full py-3 rounded-xl text-[15px] font-semibold text-white bg-[var(--rv-ch1)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          onClick={handleSubmit}
          disabled={loading}
        >
          {trackingLocked && !isUpdate && <Lock className="w-3.5 h-3.5" />}
          {loading
            ? "Saving..."
            : isUpdate
              ? "Save Changes"
              : trackingLocked
                ? "Save Receipt"
                : "Save & Enable Tracking"}
        </button>
        <button
          className="w-full py-2.5 text-[14px] font-medium bg-transparent text-muted-foreground"
          onClick={onBack}
          disabled={loading}
        >
          Cancel and go back
        </button>
      </div>
    </div>
  );
};

// ─── Upload form ───────────────────────────────────────────────────────────────

const RECEIPT_NOTICE_DOC_ID = "receipt-notice-uscis";

interface UploadFormProps {
  onBack: () => void;
  onSaved: (r: ReceiptRecord) => void;
  onFileVault: (docId: string, files: FileList) => void;
  existingRecord: ReceiptRecord | null;
  guard?: () => boolean;
}

const UploadForm: React.FC<UploadFormProps & { journeyId: string }> = ({
  onBack,
  onSaved,
  onFileVault,
  existingRecord,
  journeyId,
  guard,
}) => {
  const { t, isUrdu } = useLanguage();
  const isUpdate = existingRecord !== null;
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [fields, setFields] = useState({
    receiptNumber: existingRecord?.receiptNumber ?? "",
    noticeDate: existingRecord?.noticeDate ?? "",
    priorityDate: existingRecord?.priorityDate ?? "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState("");
  const [ocrRawResponse, setOcrRawResponse] = useState<any>(null);
  const [isDropActive, setIsDropActive] = useState(false);
  const set = (k: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setFields((f) => ({ ...f, [k]: e.target.value }));
  const focusBorder = (e: React.FocusEvent<HTMLInputElement>) =>
    (e.target.style.borderColor = "var(--rv-ch1)");
  const blurBorder = (e: React.FocusEvent<HTMLInputElement>) =>
    (e.target.style.borderColor = "hsl(var(--border))");

  useEffect(() => {
    console.log("[UploadForm v2] noticeDate state updated:", fields.noticeDate);
  }, [fields.noticeDate]);

  const ocrRequestIdRef = useRef(0);

  useEffect(() => {
    console.log("DEBUG [UploadForm v2] noticeDate changed in state:", fields.noticeDate);
  }, [fields.noticeDate]);

  async function runOCR(file: File) {
    const currentRequestId = Date.now();

    ocrRequestIdRef.current = currentRequestId;

    setOcrLoading(true);
    setOcrError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/receipt/ocr", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "OCR failed");
      }

      // Ignore stale responses
      if (currentRequestId !== ocrRequestIdRef.current) {
        return;
      }

      setOcrRawResponse(data);

      // Prefer fresh OCR values on each run; keep previous only when API returns null.
      // When updating, preserve the locked receipt number.
      setFields((prev) => ({
        ...prev,
        receiptNumber: isUpdate ? prev.receiptNumber : (data.receiptNumber || ""),
        noticeDate: data.noticeDate || "",
        priorityDate: data.priorityDate || "",
      }));
    } catch (err: any) {
      if (currentRequestId === ocrRequestIdRef.current) {
        setOcrError(err?.message || "OCR request failed");
      }
    } finally {
      if (currentRequestId === ocrRequestIdRef.current) {
        setOcrLoading(false);
      }
    }
  }

  async function applySelectedFiles(files: FileList | null) {
    const file = files?.[0] ?? null;
    setUploadFile(file);
    if (files && files.length > 0) {
      onFileVault(RECEIPT_NOTICE_DOC_ID, files);
    }
    if (file) {
      await runOCR(file);
    }
  }

  async function handleSubmit() {
    if (guard && !guard()) return;
    setLoading(true);
    setError("");
    if (!uploadFile) {
      setError(msg(E.UPLOAD_NO_FILE));
      setLoading(false);
      return;
    }
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("documentDefId", RECEIPT_NOTICE_DOC_ID);
      formData.append("role", "PETITIONER");
      formData.append("personName", "Petitioner");
      formData.append("caseId", fields.receiptNumber);
      formData.append("notes", "Uploaded via receipt registration step");
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        setError(msg(E.JOURNEY_RECEIPT_SAVE_FAILED));
        setLoading(false);
        return;
      }
    } catch (err) {
      setError(msg(E.JOURNEY_RECEIPT_SAVE_FAILED));
      setLoading(false);
      return;
    }
    const { record, error: err2 } = await postReceipt(journeyId, {
      ...fields,
      source: "upload",
    });
    setLoading(false);
    if (err2) {
      setError(err2);
      return;
    }
    if (record) onSaved(record);
  }

  return (
    <div className="rounded-2xl p-5 md:p-10 mb-6 bg-card border-[1.5px] border-[var(--rv-ch1-chip-border)]">
      <div className="text-[22px] mb-2 font-semibold text-foreground">
        {isUpdate ? "Upload a new notice file" : "Upload receipt notice"}
      </div>
      <div className="text-[14px] mb-3 text-muted-foreground">
        {isUpdate
          ? "You can replace the notice file on record. The receipt number below is locked."
          : "Upload your notice file, then confirm the key details below before saving. You will not be able to update the receipt number later."}
      </div>
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-semibold mb-6">
        <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className={isUrdu ? "font-urdu-body" : ""}>
          {t("documentVaultPage.components.uploadModal.securityNotice")}
        </span>
      </div>
      <ErrorBanner message={error} />
      <label className="text-[11px] font-semibold uppercase tracking-wider block mb-1 text-muted-foreground">
        Receipt Notice File
      </label>
      <div className="mb-4">
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          id="receipt-upload-input"
          className="sr-only"
          onChange={async (e) => {
            await applySelectedFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <label
          htmlFor="receipt-upload-input"
          className={`flex flex-col items-center justify-center rounded-xl px-6 py-10 cursor-pointer transition-colors border-2 border-dashed ${
            isDropActive
              ? "bg-[var(--rv-ch1-chip-bg)] border-[var(--rv-ch1)]"
              : "bg-muted/30 border-[var(--rv-ch1-chip-border)]"
          }`}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDropActive(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDropActive(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDropActive(false);
            }
          }}
          onDrop={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDropActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (!dropped) return;
            const lower = dropped.name.toLowerCase();
            const ok =
              lower.endsWith(".pdf") ||
              lower.endsWith(".png") ||
              lower.endsWith(".jpg") ||
              lower.endsWith(".jpeg");
            if (!ok) {
              setError(msg(E.TOOL_FILE_TYPE_UNSUPPORTED));
              return;
            }
            setError("");
            const dt = new DataTransfer();
            dt.items.add(dropped);
            await applySelectedFiles(dt.files);
          }}
        >
          <span className="text-[15px] font-semibold mb-1 text-center text-foreground">
            Drag & drop your receipt notice here
          </span>
          <span className="text-[13px] mb-4 text-center text-muted-foreground">
            or click anywhere in this area to choose a file
          </span>
          <span className="px-4 py-2 rounded-lg text-[14px] font-semibold pointer-events-none bg-[var(--rv-ch1-chip-bg)] border border-[var(--rv-ch1-chip-border)] text-[var(--rv-ch1-accent)]">
            Choose File
          </span>
          <span className="text-[13px] mt-4 text-center truncate max-w-full px-2 text-muted-foreground">
            {uploadFile ? uploadFile.name : "No file chosen"}
          </span>
        </label>
      </div>
      {ocrLoading && (
        <div className="text-[13px] mt-2 text-[var(--rv-ch1-accent)]">
          Extracting receipt details...
        </div>
      )}
      {ocrError && (
        <div className="rounded-lg p-3 text-[13px] mb-4 mt-3 bg-destructive/10 border border-destructive/30 text-destructive">
          {ocrError}
        </div>
      )}
      <div className="rounded-lg p-3 mb-5 text-[13px] bg-muted/50 border border-border text-muted-foreground">
        Accepted formats: PDF, PNG, JPG. Confirm the receipt number and dates below before saving.
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 mb-4">
        <div className="md:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider flex items-center justify-between text-muted-foreground">
            <span>{isUpdate ? "Receipt Number" : "Confirm Receipt Number"}</span>
            {isUpdate && (
              <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground normal-case tracking-normal">
                <Lock className="w-3 h-3 text-muted-foreground" /> Locked
              </span>
            )}
          </label>
          <input
            className={`rounded-lg px-4 py-3 text-[15px] outline-none transition-colors border-[1.5px] ${
              isUpdate
                ? "border-border text-muted-foreground bg-muted cursor-not-allowed"
                : "border-border text-foreground bg-background cursor-text"
            }`}
            placeholder="IOE1234567890"
            maxLength={13}
            value={fields.receiptNumber}
            readOnly={isUpdate}
            onChange={isUpdate ? undefined : set("receiptNumber")}
            onFocus={isUpdate ? undefined : focusBorder}
            onBlur={isUpdate ? undefined : blurBorder}
          />
          <ReceiptFormatChip value={fields.receiptNumber} />
          {!isUpdate && (
            <p className="text-[11.5px] text-muted-foreground mt-1">
              Double-check your receipt number carefully, it cannot be updated or changed once saved.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Notice Date
          </label>
          <input
            className="rounded-lg px-4 py-3 text-[15px] outline-none border-[1.5px] border-border bg-background text-foreground"
            type="date"
            value={fields.noticeDate}
            max={new Date().toISOString().split("T")[0]}
            onChange={set("noticeDate")}
            onFocus={focusBorder}
            onBlur={blurBorder}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Priority Date
          </label>
          <input
            className="rounded-lg px-4 py-3 text-[15px] outline-none border-[1.5px] border-border bg-background text-foreground"
            type="date"
            value={fields.priorityDate}
            max={new Date().toISOString().split("T")[0]}
            onChange={set("priorityDate")}
            onFocus={focusBorder}
            onBlur={blurBorder}
          />
        </div>
      </div>
      <div className="rounded-lg p-3 text-[13px] mb-5 bg-[var(--rv-ch1-chip-bg)] border border-[var(--rv-ch1-chip-border)] text-foreground">
        Please confirm the receipt number before enabling tracking.
      </div>
      {/* Desktop Buttons */}
      <div className="hidden md:flex gap-2 justify-end">
        <button
          className="px-5 py-2 rounded-full text-[14px] font-semibold bg-card border-[1.5px] border-[var(--rv-ch1)] text-[var(--rv-ch1-accent)]"
          onClick={onBack}
          disabled={loading}
        >
          Back
        </button>
        <button
          className="px-5 py-2 rounded-full text-[14px] font-semibold text-white bg-[var(--rv-ch1)] hover:bg-[var(--rv-ch1-dark)] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          onClick={handleSubmit}
          disabled={loading || ocrLoading}
        >
          {loading ? "Saving..." : isUpdate ? "Save Changes" : "Save Receipt & Enable Tracking"}
        </button>
      </div>

      {/* Mobile Buttons */}
      <div className="flex md:hidden flex-col gap-2 w-full mt-2">
        <button
          className="w-full py-3 rounded-xl text-[15px] font-semibold text-white bg-[var(--rv-ch1)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          onClick={handleSubmit}
          disabled={loading || ocrLoading}
        >
          {loading ? "Saving..." : isUpdate ? "Save Changes" : "Save & Enable Tracking"}
        </button>
        <button
          className="w-full py-2.5 text-[14px] font-medium bg-transparent text-muted-foreground"
          onClick={onBack}
          disabled={loading}
        >
          Cancel and go back
        </button>
      </div>
    </div>
  );
};

// ─── Main component ────────────────────────────────────────────────────────────

type UiState = "idle" | "register" | "update";
type TabMode = "manual" | "upload";

import { useStepEntitlement } from "../useStepEntitlement";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";

interface RegisterReceiptStepProps {
  tool: any;
  journeyId: string;
  state: any;
  actions: any;
}

const RegisterReceiptStep: React.FC<RegisterReceiptStepProps> = ({
  tool,
  journeyId,
  state,
  actions,
}) => {
  console.log("DEBUG [RegisterReceiptStep v2] Root render with journeyId:", journeyId);

  const stepEntitlement = useStepEntitlement("step_1_15", state);
  const plan = useJourneyPlan(state);

  // Basic tier cannot use upload or guide; tracking is locked on save
  const isBasic = plan.tier === "basic";

  const [uiState, setUiState] = useState<UiState>("idle");
  const [activeTab, setActiveTab] = useState<TabMode>("manual");
  const [savedRecord, setSavedRecord] = useState<ReceiptRecord | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [guideSteps, setGuideSteps] = useState<any[]>([]);
  const [vaultDocs, setVaultDocs] = useState<Record<string, VaultFile[]>>({});

  // ── Upgrade modal state ─────────────────────────────────────────────────────
  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);
  // Inline nudge: shown inside the manual form when user clicks Save with locked tracking
  const [showTrackingNudge, setShowTrackingNudge] = useState(false);

  useEffect(() => {
    const fromTool = tool?.tutorial_steps;
    if (Array.isArray(fromTool) && fromTool.length > 0) {
      setGuideSteps(fromTool);
      return;
    }
    import("@/data/receipt-guide-steps.json").then((mod) => setGuideSteps(mod.default));
  }, [tool]);

  useEffect(() => {
    if (!journeyId) return;
    fetchReceipt(journeyId).then(({ record }) => {
      if (record) setSavedRecord(record);
    });
  }, [journeyId]);

  const handleSaved = useCallback(
    async (record: ReceiptRecord) => {
      setUiState("idle");
      setShowTrackingNudge(false);
      const { record: fresh } = await fetchReceipt(journeyId);
      window.dispatchEvent(new Event(RECEIPT_SAVED_EVENT));
      setSavedRecord(fresh ?? record);
    },
    [journeyId]
  );

  const handleFileVault = useCallback((docId: string, files: FileList) => {
    const incoming: VaultFile[] = Array.from(files).map((file) => ({
      file,
      uploadDate: new Date(),
      quality: file.size > 500_000 ? "excellent" : file.size > 100_000 ? "good" : "needs-review",
    }));
    setVaultDocs((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []), ...incoming],
    }));
  }, []);

  const hasExistingReceipt = savedRecord !== null;
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (uiState === "register" || uiState === "update") {
      setTimeout(() => {
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [uiState, activeTab]);

  const handleRegisterCardClick = () => {
    setShowTrackingNudge(false);
    setActiveTab("manual");
    setUiState(hasExistingReceipt ? "update" : "register");
  };

  // Called when Basic user clicks "Upload Receipt Notice" tab or upload button
  const handleUploadLocked = () => setUpgradeModalFeature("receipt_upload");

  // Called when Basic user clicks Save (tracking locked)
  const handleTrackingLocked = () => setShowTrackingNudge(true);

  return (
    //<div className="min-h-screen w-full ch1step-bg">
    <div className="min-h-screen w-full">
      <div className="bg-cover bg-center w-full min-h-screen relative">
        <div className={`mx-auto ${JOURNEY_STEP_SHELL} ${JOURNEY_VIEW_TOP}`}>
          {/* Eyebrow */}
          {/* <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider accent-brown">
              Chapter 1 · USCIS Petition Filing
            </span>
            <span className="text-[11px] text-blue-300">
              ›
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider accent-brown">
              {tool.title}
            </span>
          </div> */}

          <h1 className="page-title text-[clamp(28px,4vw,36px)] font-bold text-foreground leading-[1.15] tracking-tight mb-1">
            {tool.title}
          </h1>
          <p className="text-[15px] md:text-[16px] leading-[1.7] max-w-full md:max-w-[560px] mb-3.5 sm:mb-6 text-muted-foreground">
            {tool.subtitle}
          </p>

          {/* Chips */}
          <div className="flex gap-[7px] flex-wrap mb-3.5 sm:mb-8">
            {[
              { label: "Petitioner", type: "role" },
              { label: "Online Filing", type: "path" },
              { label: "Tracking", type: "track" },
            ].map((chip) => (
              <span
                key={chip.label}
                className={`text-[11px] font-semibold uppercase tracking-[0.06em] px-[12px] py-[5px] rounded-full border ${
                  chip.type === "role"
                    ? "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]"
                    : chip.type === "path"
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                      : "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)] border-[var(--rv-ch1-chip-border)]"
                }`}
              >
                {chip.label}
              </span>
            ))}
          </div>

          {/* Launch module */}
          <div className="rounded-2xl mb-5 relative overflow-hidden w-full bg-[var(--rv-launch-deep)]">
            <div
              className="absolute top-0 left-0 right-0 h-[2px]"
              style={{
                background: "linear-gradient(to right, var(--rv-ch1), var(--rv-ch1-dark), transparent)",
                opacity: 0.8,
              }}
            />
            <div className="p-5 sm:p-8 md:p-[32px_34px_28px]">
              <div className="mb-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-[46px] h-[46px] rounded-[11px] flex items-center justify-center shrink-0 bg-[var(--rv-ch1)]">
                    <Globe className="w-6 h-6 text-white" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--rv-ch1)]">
                    Post-Filing Checkpoint
                    <span className="hidden sm:inline"> · </span>
                    <br className="sm:hidden" />
                    Receipt Registration
                  </div>
                </div>
                <div className="text-[clamp(19px,2.8vw,23px)] leading-tight text-white">
                  Wait for the notice, register it, then let Rahvana monitor the case
                </div>
              </div>
              <div className="h-px mb-5 bg-[var(--rv-ch1)]/20" />
              {tool.phases?.map((p: any, i: number) => (
                <div
                  key={i}
                  className="flex flex-col gap-2.5 items-start rounded-[10px] px-4 py-3 mb-2 border border-[var(--rv-ch1)]/35 bg-[var(--rv-ch1-feature-bg)]"
                >
                  <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full whitespace-nowrap bg-[var(--rv-ch1)] text-white">
                    {p.badge}
                  </span>
                  <span className="text-[13px] leading-snug text-white/75">
                    {p.copy}
                  </span>
                </div>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 mb-2">
                {tool.launch_cues?.map((cue: string, i: number) => (
                  <div
                    key={i}
                    className="flex gap-3 items-center rounded-xl px-5 py-4 bg-[var(--rv-ch1-dark)] border-[1.5px] border-[var(--rv-ch1)]/35 min-h-[60px]"
                  >
                    <span className="w-[6px] h-[6px] rounded-full shrink-0 bg-[var(--rv-ch1)]" />
                    <span className="text-[14px] font-normal leading-snug text-white/80">
                      {cue}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Two action cards ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            {/* Card 1 — Register / Update */}
            <div className="relative">
              <button
                className="rounded-2xl p-5 flex flex-col items-start text-left w-full bg-card border-[1.5px] border-border hover:border-primary hover:shadow-md hover:-translate-y-px transition-all"
                style={{
                  ...(stepEntitlement.isLocked ? { opacity: 0.7, cursor: "not-allowed" } : {}),
                }}
                onClick={handleRegisterCardClick}
                disabled={stepEntitlement.isLocked}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-[14px] bg-emerald-500/10 border border-emerald-500/30">
                  <CheckIcon />
                </div>
                <div className="text-[15px] font-semibold mb-[5px] text-foreground">
                  {hasExistingReceipt
                    ? "Receipt Notice Registered"
                    : "I Received My Receipt Notice"}
                </div>
                <div className="text-[13px] leading-[1.55] text-muted-foreground">
                  {hasExistingReceipt
                    ? `Tracking active for ${savedRecord!.receiptNumber}. Tap to update dates or the case label.`
                    : "Move into the registration step and save the receipt details inside Rahvana."}
                </div>
                <div className="flex items-center gap-[5px] font-semibold text-[12px] mt-[13px] text-primary">
                  {hasExistingReceipt ? (
                    <>
                      <EditIcon />
                      &nbsp;Update details
                    </>
                  ) : (
                    <>
                      Register notice <ArrowRight />
                    </>
                  )}
                </div>
              </button>
              {plan.tier === "basic" && (
                <span
                  className="absolute top-2 right-2 plan-icon plan-icon--premium scale-110"
                  aria-hidden="true"
                />
              )}
            </div>

            {/* Card 2 — Guide (locked for Basic) */}
            <div className="relative">
              <button
                className={`rounded-2xl p-5 flex flex-col items-start text-left w-full border-[1.5px] transition-all ${
                  isBasic
                    ? "bg-muted/40 border-border opacity-75 cursor-default"
                    : "bg-card border-border hover:border-primary hover:shadow-md hover:-translate-y-px cursor-pointer"
                }`}
                onClick={() => {
                  if (isBasic) {
                    setUpgradeModalFeature("receipt_guide");
                    return;
                  }
                  if (!stepEntitlement.isLocked) {
                    setGuideStep(0);
                    setIsGuideOpen(true);
                  }
                }}
                disabled={stepEntitlement.isLocked && !isBasic}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-[14px] bg-[var(--rv-ch1-chip-bg)] border border-[var(--rv-ch1-chip-border)] relative">
                  <BookIcon />
                </div>
                <div className="text-[15px] font-semibold mb-[5px] text-foreground">
                  Where Do I Find the Receipt Number?
                </div>
                <div className="text-[13px] leading-[1.55] text-muted-foreground">
                  {isBasic
                    ? "Step-by-step walkthrough included in Premium and above."
                    : "Open a short walkthrough that shows where to look and what information to bring back."}
                </div>
                <div
                  className={`flex items-center gap-[5px] font-semibold text-[12px] mt-[13px] ${
                    isBasic ? "text-[var(--rv-ch1-accent)]" : "text-primary"
                  }`}
                >
                  {isBasic ? (
                    <>
                      <span className="plan-icon plan-icon--premium scale-110" aria-hidden="true" />
                      Upgrade to unlock
                    </>
                  ) : (
                    <>
                      Open guide <ArrowRight />
                    </>
                  )}
                </div>
              </button>
              {isBasic && (
                <div className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center bg-[var(--rv-ch1-chip-bg)] border border-[var(--rv-ch1-chip-border)]">
                  <Lock size={11} className="text-[var(--rv-ch1-accent)]" />
                </div>
              )}
            </div>
          </div>

          <p className="text-[11.5px] text-center mt-[6px] mb-4 text-muted-foreground leading-[1.6]">
            {hasExistingReceipt
              ? "One receipt number per case. Use (Update details)"
              : "Best next move: wait until USCIS accepts the filing, then return here with the receipt number or receipt notice."}
          </p>

          {/* Tracking nudge — shown inline after Save is clicked with locked tracking */}
          {showTrackingNudge && (
            <UpgradeNudge
              title="Case tracking requires an upgrade"
              description="Your receipt details have been saved. Automatic case status monitoring, where Rahvana checks USCIS on your behalf and alerts you to changes, is available on Premium and Executive plans."
              onUpgrade={() => {
                setShowTrackingNudge(false);
                setUpgradeModalFeature("receipt_tracking");
              }}
              onDismiss={() => setShowTrackingNudge(false)}
            />
          )}

          {/* ── Registration / update form ── */}
          {(uiState === "register" || uiState === "update") && (
            <div ref={formRef}>
              {hasExistingReceipt ? (
                savedRecord?.source === "manual" ? (
                  <ManualForm
                    onBack={() => setUiState("idle")}
                    onSaved={handleSaved}
                    existingRecord={savedRecord}
                    journeyId={journeyId}
                    guard={stepEntitlement.guard}
                  />
                ) : (
                  <UploadForm
                    onBack={() => setUiState("idle")}
                    onSaved={handleSaved}
                    onFileVault={handleFileVault}
                    existingRecord={savedRecord}
                    journeyId={journeyId}
                    guard={stepEntitlement.guard}
                  />
                )
              ) : (
                <>
                  {/* Tab bar — Upload tab locked for Basic */}
                  <div className="flex flex-nowrap gap-2 mb-4 overflow-x-auto border-b border-border">
                    {(["manual", "upload"] as const).map((tab) => {
                      const tabLocked = tab === "upload" && isBasic;
                      return (
                        <button
                          key={tab}
                          className={`flex-1 min-w-0 whitespace-nowrap px-3 sm:px-5 py-2 text-[13px] sm:text-[15px] font-semibold transition-colors duration-150 flex items-center justify-center gap-1.5 bg-transparent cursor-pointer border-b-2 ${
                            activeTab === tab ? "border-[var(--rv-ch1)]" : "border-transparent"
                          } ${
                            tabLocked
                              ? "text-muted-foreground/60"
                              : activeTab === tab
                                ? "text-[var(--rv-ch1-accent)]"
                                : "text-muted-foreground"
                          }`}
                          onClick={() => {
                            if (tabLocked) {
                              handleUploadLocked();
                              return;
                            }
                            setActiveTab(tab);
                          }}
                        >
                          {tabLocked && <Lock size={12} className="text-muted-foreground/60" />}
                          {tab === "manual" ? "Enter Receipt Number" : "Upload Receipt Notice"}
                          {tabLocked && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-accent)]">
                              Premium
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeTab === "manual" ? (
                    <ManualForm
                      onBack={() => setUiState("idle")}
                      onSaved={handleSaved}
                      existingRecord={savedRecord}
                      journeyId={journeyId}
                      guard={stepEntitlement.guard}
                      trackingLocked={isBasic}
                      onTrackingLocked={handleTrackingLocked}
                    />
                  ) : (
                    /* Should never reach here for Basic since tab click opens modal, but guard anyway */
                    <UploadForm
                      onBack={() => setActiveTab("manual")}
                      onSaved={handleSaved}
                      onFileVault={handleFileVault}
                      existingRecord={savedRecord}
                      journeyId={journeyId}
                      guard={stepEntitlement.guard}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Confirmation + timeline ── */}
          {savedRecord && uiState === "idle" && (
            <>
              <div className="rounded-2xl p-4 sm:p-6 mb-2 bg-[var(--rv-ch1-chip-bg)] border-[1.5px] border-[var(--rv-ch1)]">
                <div className="text-[24px] mb-1 font-semibold text-foreground">
                  Receipt notice registered
                </div>
                <div className="text-[14px] text-muted-foreground">
                  Rahvana now has the core case reference needed to monitor status changes.
                </div>
              </div>
              <div className="w-full">
                <StatusTimelinePanel record={savedRecord} />
              </div>
              {vaultDocs[RECEIPT_NOTICE_DOC_ID]?.length > 0 && (
                <div className="rounded-xl px-5 py-3 mt-3 flex items-center gap-3 bg-muted/50 border border-border">
                  <span className="text-primary text-[18px]">📄</span>
                  <div>
                    <div className="text-[13px] font-semibold text-foreground">
                      Receipt notice saved to document vault
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {vaultDocs[RECEIPT_NOTICE_DOC_ID].map((v) => v.file.name).join(", ")}
                      {" · "}
                      {vaultDocs[RECEIPT_NOTICE_DOC_ID][0].quality}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Guide overlay */}
          {isGuideOpen && (
            <GuideTutorialOverlay
              isOpen={isGuideOpen}
              onClose={() => setIsGuideOpen(false)}
              tutorial={guideSteps}
              index={guideStep}
              setIndex={setGuideStep}
              title={tool.title || "Receipt Notice Guide"}
            />
          )}

          {tool.footer_note && (
            <div className="mt-8 text-xs border-t border-border pt-4 text-muted-foreground">
              {tool.footer_note}
            </div>
          )}
        </div>
      </div>

      {/* ── Upgrade modal ── */}
      {upgradeModalFeature && (
        <UpgradeModal
          feature={upgradeModalFeature}
          currentTier={plan.tier}
          onClose={() => setUpgradeModalFeature(null)}
        />
      )}
    </div>
  );
};

export default RegisterReceiptStep;
