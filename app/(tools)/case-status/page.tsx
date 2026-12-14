"use client";

import { useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import {
  Search,
  FileText,
  Clock,
  Building2,
  CheckCircle2,
  RefreshCw,
  Hash,
  Calendar,
  Info,
  ArrowUpCircle,
  History,
  Check,
  ExternalLink,
  RefreshCcw,
  Loader2,
  Trash2,
  AlertTriangle,
  X,
} from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import { E, msg } from "@/lib/errors";
import { useToast } from "@/app/components/shared/ToastProvider";
import { SafeHtml } from "@/app/components/shared/SafeHTML";
import { ToolLayout, resolveToolTheme } from "@/components/tools/layout";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/* The history dialog renders in a portal outside ToolLayout, so it carries the same
   tool-surface class and accent variables to use the tool tokens. */
const USCIS_PALETTE = resolveToolTheme("uscis");
const DIALOG_TOOL_THEME = {
  "--tool-accent": USCIS_PALETTE.accent,
  "--tool-accent-dark": USCIS_PALETTE.accentDark,
  "--tool-accent-tint": USCIS_PALETTE.accentTint,
} as CSSProperties;

/* ─── USCIS API Response Structure ──────────────────────────── */
export interface USCISCaseStatus {
  receiptNumber?: string;
  formType?: string;
  submittedDate?: string;
  modifiedDate?: string;
  current_case_status_text_en?: string;
  current_case_status_desc_en?: string;
  current_case_status_text_es?: string;
  current_case_status_desc_es?: string;
  next_case_status?: Array<{
    date?: string;
    completed_text_en?: string;
    completed_text_es?: string;
  }>;
  hist_case_status?: Array<{
    date?: string;
    completed_text_en?: string;
    completed_text_es?: string;
  }>;
}

export interface CaseResult {
  receiptNumber: string;
  checkedAt: string;
  status: string;
  description: string;
  formType: string;
  modifiedDate: string;
  nextSteps: Array<{ date?: string | undefined; text: string }>;
  caseHistory: Array<{ date?: string | undefined; text: string }>;
  rawData: USCISCaseStatus;
}

interface USCISHistoryRecord {
  id: string;
  receipt_number: string;
  status: string | null;
  description: string | null;
  form_type: string | null;
  modified_date: string | null;
  checked_at: string;
  raw_data: USCISCaseStatus | null;
}

/* ─── Service Centers ─────────────────────────────────────────── */
export const SERVICE_CENTERS: Record<string, string> = {
  IOE: "USCIS Electronic System",
  MSC: "National Benefits Center",
  EAC: "Vermont Service Center",
  WAC: "California Service Center",
  SRC: "Texas Service Center",
  LIN: "Nebraska Service Center",
  NBC: "National Benefits Center",
  YSC: "Potomac Service Center",
  VSC: "Vermont Service Center",
  NSC: "Nebraska Service Center",
  TSC: "Texas Service Center",
  CSC: "California Service Center",
};

/* ─── Status Theme ──────────────────────────────────────────── */
export type StatusTheme = {
  label: string;
  color: string;
  bg: string;
  border: string;
  dot: string;
};

export const getStatusTheme = (status: string | null | undefined): StatusTheme => {
  const s = (status || "").toLowerCase();

  if (
    s.includes("approved") ||
    s.includes("produced") ||
    s.includes("mailed") ||
    s.includes("delivered")
  ) {
    return {
      label: "Approved / Complete",
      color: "text-success",
      bg: "bg-success-soft",
      border: "border-success/20",
      dot: "bg-success",
    };
  }

  if (
    s.includes("received") ||
    s.includes("accepted") ||
    s.includes("actively reviewed") ||
    s.includes("fingerprint")
  ) {
    return {
      label: "In Progress",
      color: "text-[var(--tool-accent)] dark:text-tool-accent-ink",
      bg: "bg-[var(--tool-accent-tint)]",
      border: "border-[var(--tool-accent)]/20",
      dot: "bg-[var(--tool-accent)]",
    };
  }

  if (
    s.includes("evidence") ||
    s.includes("request") ||
    s.includes("notice") ||
    s.includes("rfe")
  ) {
    return {
      label: "Action Required",
      color: "text-warning",
      bg: "bg-warning-soft",
      border: "border-warning/20",
      dot: "bg-warning",
    };
  }

  if (
    s.includes("denied") ||
    s.includes("rejected") ||
    s.includes("revoked") ||
    s.includes("terminated")
  ) {
    return {
      label: "Denied / Closed",
      color: "text-danger",
      bg: "bg-danger-soft",
      border: "border-danger/20",
      dot: "bg-danger",
    };
  }

  return {
    label: "Case Update",
    color: "text-[var(--tool-accent)] dark:text-tool-accent-ink",
    bg: "bg-[var(--tool-accent-tint)]",
    border: "border-[var(--tool-accent)]/20",
    dot: "bg-[var(--tool-accent)]",
  };
};

/* ─── Receipt Prefix Decoding ────────────────────────────────── */
export const decodePrefix = (receipt: string) => {
  const clean = receipt.trim().toUpperCase();
  if (clean.length < 3) return null;

  const prefix = clean.slice(0, 3);
  const center = SERVICE_CENTERS[prefix];
  if (!center) return null;

  let year: string | null = null;
  if (clean.length >= 5) {
    const yrDigits = clean.slice(3, 5);
    if (/^\d{2}$/.test(yrDigits)) {
      year = `Fiscal Year 20${yrDigits}`;
    }
  }

  return { prefix, center, year };
};

/* ─── Format input to 13-char uppercase ──────────────────────── */
export const formatReceiptInput = (value: string): string => {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 13);
};

export default function USCISCaseStatusPage() {
  const { language } = useLanguage();
  const { showToast } = useToast();

  const [receipt, setReceipt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CaseResult | null>(null);
  const [history, setHistory] = useState<CaseResult[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const parseUSCISData = useCallback(
    (data: USCISCaseStatus, receiptNum: string): CaseResult => {
      const isEs = language === "es";

      const status =
        (isEs ? data.current_case_status_text_es : data.current_case_status_text_en) ||
        data.current_case_status_text_en ||
        "";

      const description =
        (isEs ? data.current_case_status_desc_es : data.current_case_status_desc_en) ||
        data.current_case_status_desc_en ||
        "";

      const nextSteps = (data.next_case_status || []).map((item) => ({
        date: item.date,
        text:
          (isEs ? item.completed_text_es : item.completed_text_en) || item.completed_text_en || "",
      }));

      const caseHistory = (data.hist_case_status || []).map((item) => ({
        date: item.date,
        text:
          (isEs ? item.completed_text_es : item.completed_text_en) || item.completed_text_en || "",
      }));

      return {
        receiptNumber: data.receiptNumber || receiptNum,
        checkedAt: new Date().toISOString(),
        status,
        description,
        formType: data.formType || "",
        modifiedDate: data.modifiedDate || "",
        nextSteps,
        caseHistory,
        rawData: data,
      };
    },
    [language]
  );

  const fetchHistory = useCallback(async () => {
    let serverItems: CaseResult[] = [];
    try {
      const res = await fetch("/api/uscis-case-history");
      if (res.ok) {
        const json = await res.json();
        // The API returns { data: [...] }
        const records: USCISHistoryRecord[] = json.data || json.history || [];

        serverItems = records.map((r) => {
          if (r.raw_data) {
            return parseUSCISData(r.raw_data, r.receipt_number);
          }
          return {
            receiptNumber: r.receipt_number,
            checkedAt: r.checked_at,
            status: r.status || "",
            description: r.description || "",
            formType: r.form_type || "",
            modifiedDate: r.modified_date || "",
            nextSteps: [],
            caseHistory: [],
            rawData: {},
          };
        });
      }
    } catch (e) {
      console.error("Error fetching USCIS case history from server:", e);
    }

    // Also load from localStorage (support offline, unauthenticated, or legacy sessions)
    let localItems: CaseResult[] = [];
    if (typeof window !== "undefined") {
      try {
        const s = localStorage.getItem("uscis_history");
        if (s) {
          const parsedLocal = JSON.parse(s);
          if (Array.isArray(parsedLocal)) {
            localItems = parsedLocal;
          }
        }
      } catch {
        /* noop */
      }
    }

    // Merge server and local history items by receiptNumber, keeping the newest checked_at
    const historyMap = new Map<string, CaseResult>();
    [...localItems, ...serverItems].forEach((item) => {
      if (!item || !item.receiptNumber) return;
      const existing = historyMap.get(item.receiptNumber);
      if (
        !existing ||
        new Date(item.checkedAt).getTime() > new Date(existing.checkedAt).getTime()
      ) {
        historyMap.set(item.receiptNumber, item);
      }
    });

    const merged = Array.from(historyMap.values()).sort(
      (a, b) => new Date(b.checkedAt).getTime() - new Date(a.checkedAt).getTime()
    );

    setHistory(merged);
  }, [parseUSCISData]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleCheck = async () => {
    const normalized = formatReceiptInput(receipt);

    if (normalized.length !== 13) {
      setError({
        message: "Receipt number must be exactly 13 characters (e.g. MSC2490000001).",
      });
      return;
    }

    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const res = await fetch("/api/uscis-case-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiptNumber: normalized,
        }),
      });

      const json = await res.json();

      if (!res.ok || json.error) {
        console.error("USCIS Case Status Error:", json.error ?? json);

        const errorCode = json.error?.code;
        const errorMessage = json.error?.message || msg(E.TOOL_CASE_FETCH_FAILED);

        setError({
          code: errorCode,
          message: errorMessage,
        });

        return;
      }

      const rawCaseStatus: USCISCaseStatus = json.data?.case_status ?? json.data ?? {};
      const parsed = parseUSCISData(rawCaseStatus, json.receiptNumber ?? normalized);

      setResult(parsed);
      setError(null);

      // Save to localStorage as well
      if (typeof window !== "undefined") {
        try {
          const s = localStorage.getItem("uscis_history");
          const existing: CaseResult[] = s ? JSON.parse(s) : [];
          const filtered = existing.filter((h) => h.receiptNumber !== parsed.receiptNumber);
          const next = [parsed, ...filtered].slice(0, 15);
          localStorage.setItem("uscis_history", JSON.stringify(next));
        } catch {
          /* noop */
        }
      }

      await fetchHistory();

      showToast("Case status retrieved successfully.", "success");
    } catch (e) {
      console.error("Network error fetching case status:", e);
      showToast(msg(E.TOOL_CASE_FETCH_FAILED), "error");
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = (item: CaseResult) => {
    setReceipt(item.receiptNumber);
    setResult(item);
    setError(null);
    setShowHistoryModal(false);
  };

  const handleClearHistory = async () => {
    // Clear localStorage
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("uscis_history");
      } catch {
        /* noop */
      }
    }

    // Clear server history
    try {
      await fetch("/api/uscis-case-history", {
        method: "DELETE",
      });
    } catch (error) {
      console.error("Error clearing USCIS case history on server:", error);
    }

    setHistory([]);
    setShowHistoryModal(false);
    showToast("Case search history cleared.", "info");
  };

  const reset = () => {
    setReceipt("");
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  };

  const decoded = decodePrefix(receipt);
  const theme = result ? getStatusTheme(result.status) : null;

  // ── Work Section (Left Column) ─────────────────────────────────────────
  const workContent = (
    <div className="flex h-full flex-col">
      {/* Kicker & Title */}
      <div className="mb-6">
        <div className="text-xs font-bold tracking-wider text-[var(--tool-accent)] dark:text-tool-accent-ink uppercase">
          Your receipt
        </div>
        <h2 className="mt-1 font-serif text-2xl font-bold tracking-tight text-tool-ink sm:text-3xl">
          Check your case with USCIS
        </h2>
      </div>

      {/* Input Field and Action */}
      <div className="space-y-3">
        <label htmlFor="receipt" className="block text-sm font-semibold text-tool-ink">
          Receipt number <span className="text-danger">*</span>
        </label>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <FileText className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-tool-muted" />
            <input
              id="receipt"
              ref={inputRef}
              type="text"
              value={receipt}
              onChange={(e) => {
                setReceipt(formatReceiptInput(e.target.value));
                setError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleCheck()}
              placeholder="e.g. IOE0912345678"
              maxLength={13}
              autoComplete="off"
              className="w-full rounded-xl border border-tool-line bg-tool-card py-3 pr-14 pl-10 font-mono text-sm font-semibold tracking-wider text-tool-ink uppercase transition-all outline-none placeholder:font-sans placeholder:text-tool-muted placeholder:normal-case focus:border-[var(--tool-accent)] focus:ring-3 focus:ring-[var(--tool-accent-tint)] sm:text-base"
            />
            <span
              className={`absolute top-1/2 right-3 -translate-y-1/2 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                receipt.length === 13
                  ? "bg-success-soft font-bold text-success"
                  : "text-tool-muted"
              }`}
            >
              {receipt.length}/13
            </span>
          </div>

          <button
            type="button"
            onClick={handleCheck}
            disabled={loading || receipt.length < 13}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-tool-accent-btn px-6 py-3 text-sm font-bold text-white shadow transition-all hover:bg-tool-accent-btn/90 disabled:cursor-not-allowed disabled:bg-tool-line disabled:text-tool-muted"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Checking...
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                Check
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-tool-muted">
          13 characters, printed at the top left of your Form I-797 notice
        </p>

        {/* Prefix Decoder Badge */}
        {decoded && receipt.length >= 3 && (
          <div className="mt-2 flex w-fit items-center gap-2 rounded-lg border border-[var(--tool-accent)]/20 bg-[var(--tool-accent-tint)] px-3 py-1.5 text-xs text-tool-accent-ink">
            <Building2 className="h-3.5 w-3.5 text-[var(--tool-accent)] dark:text-tool-accent-ink" />
            <span className="font-semibold">{decoded.center}</span>
            {decoded.year && <span className="font-normal text-tool-muted">({decoded.year})</span>}
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mt-5 rounded-2xl border border-danger/20 bg-danger-soft p-4 text-xs text-tool-ink sm:text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <div>
                <p className="font-bold text-danger">USCIS Query Notice</p>
                <p className="mt-1 leading-relaxed text-tool-ink">{error.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="p-1 text-tool-muted hover:text-tool-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="mt-6 animate-pulse rounded-2xl border border-dashed border-tool-line bg-tool-paper/50 p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-[var(--tool-accent)] dark:text-tool-accent-ink" />
          <p className="mt-3 text-xs font-semibold text-tool-muted">
            Querying official USCIS servers in real time...
          </p>
        </div>
      )}

      {/* Detailed Milestone History & Roadmap (when result is present) */}
      {result && !loading && (
        <div className="mt-8 space-y-6">
          {/* Case History (Completed events from USCIS) */}
          {result.caseHistory.length > 0 && (
            <div className="rounded-2xl border border-tool-line bg-tool-paper/40 p-5">
              <h4 className="mb-4 flex items-center gap-2 text-xs font-bold tracking-wider text-tool-accent-ink uppercase">
                <History className="h-4 w-4 text-[var(--tool-accent)] dark:text-tool-accent-ink" /> Completed Case Milestones
              </h4>
              <ol className="relative ml-2 space-y-3 border-l border-[var(--tool-accent)]/25 pl-5">
                {result.caseHistory.map((event, i) => (
                  <li key={i} className="relative">
                    <span className="absolute top-2 -left-[1.65rem] flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--tool-accent)] text-white">
                      <Check className="h-2 w-2" strokeWidth={3} />
                    </span>
                    <div className="rounded-xl border border-tool-line/80 bg-tool-card p-3 shadow-2xs">
                      {event.date && (
                        <p className="text-[11px] font-bold tracking-wider text-tool-muted uppercase">
                          {event.date}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs leading-relaxed text-tool-ink sm:text-sm">
                        {event.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Next Steps (Roadmap Ahead) */}
          {result.nextSteps.length > 0 && (
            <div className="rounded-2xl border border-tool-line bg-tool-card p-5 shadow-2xs">
              <h4 className="mb-4 flex items-center gap-2 text-xs font-bold tracking-wider text-tool-accent-ink uppercase">
                <ArrowUpCircle className="h-4 w-4 text-success" /> Roadmap Ahead
              </h4>
              <ol className="relative ml-2 space-y-3 border-l border-dashed border-success/30 pl-5">
                {result.nextSteps.map((step, i) => (
                  <li key={i} className="relative">
                    <span className="absolute top-2 -left-[1.65rem] flex h-3.5 w-3.5 items-center justify-center rounded-full bg-success text-tool-card">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    </span>
                    <div className="rounded-xl border border-success/15 bg-success-soft/40 p-3">
                      {step.date && (
                        <p className="text-[11px] font-bold tracking-wider text-success uppercase">
                          {step.date}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs leading-relaxed font-medium text-tool-ink sm:text-sm">
                        {step.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {/* Earlier Checks Section (Option C mockup lines 417-421: 2 items limit) */}
      <div id="earlier-checks" className="mt-8 border-t border-tool-line pt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-base font-semibold text-tool-ink italic">
            Earlier checks
          </h3>
          {history.length > 2 && (
            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="text-xs font-semibold text-[var(--tool-accent)] dark:text-tool-accent-ink hover:underline"
            >
              View all ({history.length})
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-tool-muted italic">No previous searches yet.</p>
        ) : (
          <div className="divide-y divide-tool-line/70 border-t border-b border-tool-line/70">
            {history.slice(0, 2).map((h, idx) => {
              const ht = getStatusTheme(h.status);
              return (
                <button
                  key={`${h.receiptNumber}-${h.checkedAt || idx}`}
                  type="button"
                  onClick={() => loadHistory(h)}
                  className="group flex w-full items-center justify-between px-1 py-2.5 text-left text-xs transition-colors hover:bg-tool-paper/70 sm:text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${ht.dot}`} />
                    <span className="font-mono font-semibold text-tool-accent-ink group-hover:text-[var(--tool-accent)] dark:group-hover:text-tool-ink">
                      {h.receiptNumber}
                    </span>
                    <span className="hidden text-xs text-tool-muted sm:inline">
                      {new Date(h.checkedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <b className="max-w-[180px] truncate text-right font-medium text-tool-ink sm:max-w-[240px]">
                    {h.status || "Status Unavailable"}
                  </b>
                </button>
              );
            })}
          </div>
        )}

        {history.length > 2 && (
          <button
            type="button"
            onClick={() => setShowHistoryModal(true)}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--tool-accent)] dark:text-tool-accent-ink hover:text-tool-accent-ink hover:underline"
          >
            <Clock className="h-3.5 w-3.5" />
            See all {history.length} searches in history &rarr;
          </button>
        )}
      </div>
    </div>
  );

  // ── Answer / Verdict Aside (Right Column) ──────────────────────────────
  const answerContent = (
    <div className="flex h-full flex-col justify-between gap-6" aria-live="polite">
      {loading ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--tool-accent)] dark:text-tool-accent-ink" />
          <h3 className="mt-4 text-base font-semibold text-tool-ink">Retrieving case info...</h3>
          <p className="mt-1 max-w-xs text-xs text-tool-muted">
            Querying official USCIS terminal records in real-time.
          </p>
        </div>
      ) : result && theme ? (
        <div className="space-y-6">
          {/* Verdict Header (Option C line 424) */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold tracking-wider text-tool-muted uppercase">
                Status from USCIS
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${theme.bg} ${theme.color} ${theme.border}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
                {theme.label}
              </span>
            </div>
            <h3 className="mt-2 text-2xl leading-snug font-extrabold tracking-tight text-tool-ink sm:text-3xl">
              {result.status || "Status Unavailable"}
            </h3>
            <p className="mt-1 text-xs text-tool-muted">
              Last updated on{" "}
              {new Date(result.modifiedDate || result.checkedAt).toLocaleDateString()}
            </p>
          </div>

          {/* Status Breakdown Rows (Option C lines 425-429 #u-rows) */}
          <div className="divide-y divide-tool-ink/10 border-t border-b border-tool-ink/10 text-sm">
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">Receipt</span>
              <b className="font-mono font-semibold tracking-wider text-tool-ink">
                {result.receiptNumber}
              </b>
            </div>
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">Form</span>
              <b className="font-semibold text-tool-ink">
                {result.formType || "Immigration Petition"}
              </b>
            </div>
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">What happens next</span>
              <b className="font-semibold text-tool-ink">
                NVC sends a welcome letter
                {/* {decodePrefix(result.receiptNumber)?.center || "USCIS Center"} */}
              </b>
            </div>
            {result.nextSteps.length > 0 && (
              <div className="flex items-baseline justify-between py-2.5 text-success">
                <span className="text-tool-muted">What happens next</span>
                <b className="max-w-[60%] text-right font-semibold text-success">
                  {result.nextSteps[0].text}
                </b>
              </div>
            )}
          </div>

          {/* Official Description */}
          {result.description && (
            <div className="rounded-xl border border-[var(--tool-accent)]/15 bg-tool-card/75 p-4 text-xs leading-relaxed text-tool-ink shadow-2xs sm:text-sm">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-tool-muted uppercase">
                <Info className="h-3 w-3 text-[var(--tool-accent)] dark:text-tool-accent-ink" /> Official Case Update
              </div>
              <SafeHtml
                as="div"
                html={result.description}
                className="font-medium [&_a]:text-[var(--tool-accent)] dark:[&_a]:text-tool-accent-ink [&_a]:underline"
              />
            </div>
          )}

          {/* Action Buttons (Option C line 430) */}
          <div className="mt-auto flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={reset}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-tool-accent-btn px-5 py-3 text-sm font-bold text-white shadow transition-colors hover:bg-tool-accent-btn/90"
            >
              <RefreshCcw className="h-4 w-4" />
              Check another receipt
            </button>
            <a
              href="https://egov.uscis.gov/casestatus/landing.do"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-tool-line bg-tool-card/80 px-5 py-2.5 text-xs font-semibold text-tool-ink shadow-2xs transition-colors hover:border-tool-ink/30 hover:bg-tool-card sm:text-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View on official USCIS.gov
            </a>
          </div>
        </div>
      ) : (
        /* Empty / Initial State before search */
        <div className="space-y-6">
          <div>
            <div className="text-xs font-bold tracking-wider text-tool-muted uppercase">
              Status from USCIS
            </div>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight text-tool-ink sm:text-3xl">
              Awaiting receipt
            </h3>
            <p className="mt-1 text-sm text-tool-muted">
              Enter your 13-character receipt number on the left to check case status directly with
              USCIS.
            </p>
          </div>

          <div className="divide-y divide-tool-ink/10 border-t border-b border-tool-ink/10 text-sm">
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">Source</span>
              <b className="font-semibold text-tool-ink">Official USCIS Portal</b>
            </div>
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">Query Mode</span>
              <b className="font-semibold text-tool-ink">Real-time lookup</b>
            </div>
            <div className="flex items-baseline justify-between py-2.5">
              <span className="text-tool-muted">Receipt format</span>
              <b className="font-semibold text-tool-ink">3 letters + 10 digits</b>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--tool-accent)]/15 bg-tool-card/70 p-4 text-xs leading-relaxed text-tool-ink shadow-2xs sm:text-sm">
            <strong className="font-bold text-tool-accent-ink">Where to find it:</strong> Look at the top
            left of your Form I-797C Notice of Action receipt notice. Common prefixes include{" "}
            <code>IOE</code>, <code>MSC</code>, <code>EAC</code>, <code>WAC</code>, <code>LIN</code>
            , and <code>SRC</code>.
          </div>

          <div className="mt-auto pt-2">
            <a
              href="https://egov.uscis.gov/casestatus/landing.do"
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-tool-line bg-tool-card/80 px-5 py-2.5 text-xs font-semibold text-tool-ink shadow-2xs transition-colors hover:border-tool-ink/30 hover:bg-tool-card sm:text-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              USCIS.gov Case Status Portal
            </a>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <ToolLayout
        theme="uscis"
        title="USCIS Case Status"
        tagline="Enter your 13-character receipt number for an instant case update with official data in real-time."
        category="Live Status Tracker"
        priceOrDuration="Free · under 1 min"
        quickAccessItem={{
          id: "case-status",
          title: "USCIS Case Status",
          href: "/case-status",
          icon_name: "FileText",
        }}
        historyAction={{
          count: history.length,
          isOpen: showHistoryModal,
          onClick: () => setShowHistoryModal(true),
        }}
        rules={[
          { label: "Receipt number", value: "3 letters + 10 digits" },
          { label: "Where to find it", value: "Top left of Form I-797 notice" },
          { label: "Check frequency", value: "Once a week is recommended" },
          { label: "Service Center prefix", value: "IOE, MSC, EAC, WAC, LIN, SRC, etc." },
        ]}
        faqs={[
          {
            question: "Why has my status not changed?",
            answer:
              "USCIS updates status only when action is taken on your case. Periods of several weeks or months without change are completely normal.",
          },
          {
            question: "Is this official USCIS data?",
            answer:
              "Yes, status data is retrieved directly in real-time from official USCIS terminal records. Your search history is securely saved to your Rahvana account.",
          },
          {
            question: "What does my receipt prefix mean?",
            answer:
              "The 3-letter prefix identifies the USCIS service center processing your petition (e.g. IOE for Electronic Processing, MSC for National Benefits Center, EAC for Vermont, WAC for California).",
          },
        ]}
        sources={[
          {
            title: "USCIS Case Status Online",
            domain: "egov.uscis.gov",
            url: "https://egov.uscis.gov",
          },
          {
            title: "USCIS Historical Processing Times",
            domain: "egov.uscis.gov",
            url: "https://egov.uscis.gov/processing-times/",
          },
          {
            title: "Official USCIS Homepage",
            domain: "uscis.gov",
            url: "https://www.uscis.gov",
          },
        ]}
        disclaimer="Status data is retrieved from official USCIS portals. Rahvana is not affiliated with USCIS or the U.S. government."
        layout="split"
        answer={answerContent}
      >
        {workContent}
      </ToolLayout>

      {/* Search History Modal */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent
          className="tool-surface w-[95%] max-w-xl bg-tool-card text-tool-ink p-0 overflow-hidden rounded-2xl border border-tool-line shadow-2xl"
          style={DIALOG_TOOL_THEME}
        >
          {/* Modal Header */}
          <div className="flex items-start justify-between gap-3 border-b border-tool-line px-4 py-3.5 sm:px-6 sm:py-4 bg-tool-paper/70">
            {/* Left: Title & Subtitle */}
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-serif text-base sm:text-lg font-bold text-tool-ink">
                Search History
              </DialogTitle>
              <p className="text-[11px] sm:text-xs text-tool-muted mt-0.5">
                {history.length} {history.length === 1 ? "lookup" : "lookups"} saved across your sessions
              </p>
            </div>

            {/* Right: Close "X" button on top, "Clear All" below it */}
            <div className="flex flex-col items-end gap-1 shrink-0 -mt-0.5">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-1 rounded-full text-tool-muted hover:text-tool-ink hover:bg-tool-ink/5 transition-colors"
                aria-label="Close history modal"
              >
                <X className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-danger hover:underline px-1 py-0.5 whitespace-nowrap transition-colors"
                >
                  <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>

          {/* Modal List of all history items */}
          <div className="custom-scrollbar max-h-[60vh] overflow-y-auto divide-y divide-tool-line/60 p-2">
            {history.length === 0 ? (
              <div className="py-12 text-center text-xs text-tool-muted italic">
                No search history found.
              </div>
            ) : (
              history.map((h, idx) => {
                const ht = getStatusTheme(h.status);
                return (
                  <button
                    key={`${h.receiptNumber}-${h.checkedAt || idx}`}
                    type="button"
                    onClick={() => {
                      loadHistory(h);
                      setShowHistoryModal(false);
                    }}
                    className="group flex w-full flex-col gap-1.5 rounded-xl p-3 text-left transition-colors hover:bg-tool-paper sm:flex-row sm:items-center sm:justify-between sm:p-3.5"
                  >
                    {/* Left Column / Mobile Row 1 */}
                    <div className="flex items-center justify-between sm:justify-start sm:gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${ht.dot}`} />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold tracking-wider text-tool-accent-ink group-hover:text-[var(--tool-accent)] dark:group-hover:text-tool-ink">
                              {h.receiptNumber}
                            </span>
                            {h.formType && (
                              <span className="rounded bg-tool-paper px-1.5 py-0.5 text-[10px] font-semibold text-tool-muted whitespace-nowrap">
                                {h.formType}
                              </span>
                            )}
                          </div>
                          <p className="hidden sm:block text-xs text-tool-muted mt-0.5">
                            Checked {new Date(h.checkedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      {/* Mobile only: Status badge in Row 1 right */}
                      <span
                        className={`inline-flex sm:hidden items-center rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase whitespace-nowrap shrink-0 ${ht.bg} ${ht.color} ${ht.border}`}
                      >
                        {ht.label}
                      </span>
                    </div>

                    {/* Right Column / Mobile Row 2 */}
                    <div className="flex items-center justify-between sm:flex-col sm:items-end sm:text-right pl-5 sm:pl-0 sm:max-w-[45%]">
                      <p className="sm:hidden text-[11px] text-tool-muted">
                        Checked {new Date(h.checkedAt).toLocaleDateString()}
                      </p>

                      {/* Desktop only: Status badge */}
                      <span
                        className={`hidden sm:inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase whitespace-nowrap ${ht.bg} ${ht.color} ${ht.border}`}
                      >
                        {ht.label}
                      </span>

                      <p className="text-xs font-semibold text-tool-ink truncate max-w-[170px] sm:max-w-full sm:mt-1">
                        {h.status || "Status Unavailable"}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
