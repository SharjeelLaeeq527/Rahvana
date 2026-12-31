"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Clock3,
  Info,
} from "lucide-react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import SectionTabs, { type SectionTab } from "@/app/components/shared/SectionTabs";
import {
  comparisonPriority,
  formatComparisonValue,
  formatCurrency,
  formatReportDate,
  REPORT_CATEGORY_DESCRIPTIONS,
  REPORT_CATEGORY_LABELS,
  REPORT_CATEGORY_ORDER,
  reportOutcomeDescription,
  reportOutcomeLabel,
  summarizeComparisons,
} from "@/lib/i20-verification/report-presentation";
import type {
  ComparisonResult,
  ComparisonStatus,
  VerificationReport,
} from "@/lib/i20-verification/types";
import I20AnnotatedPdfViewer from "../../../Docs/I20 Fact Check/I20AnnotatedPdfViewer";

export interface ReportVersion {
  id: string;
  version: number;
  generated_at: string;
  report: VerificationReport;
}

interface I20VerificationReportViewProps {
  report: VerificationReport;
  version: number | null;
  versions: ReportVersion[];
  onVersionChange: (version: number) => void;
  i20PdfUrl?: string | null;
}

const OUTCOME_META = {
  completed_with_no_detected_discrepancies: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  discrepancies_found: {
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-300",
  },
  review_required: {
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-300",
  },
  incomplete: {
    dot: "bg-slate-400",
    text: "text-tool-muted",
  },
} as const;

const STATUS_DOT: Record<ComparisonStatus, string> = {
  match: "bg-emerald-500",
  discrepancy: "bg-red-500",
  needs_review: "bg-amber-500",
  not_comparable: "bg-slate-400",
  not_available: "bg-slate-400",
  not_applicable: "bg-slate-400",
};

const SHORT_STATUS_LABEL: Record<ComparisonStatus, string> = {
  match: "Match",
  discrepancy: "Mismatch",
  needs_review: "Review",
  not_comparable: "Unpaired",
  not_available: "Missing",
  not_applicable: "N/A",
};

const STATUS_GLASS_CLASS: Record<ComparisonStatus, string> = {
  match:
    "border-emerald-500/25 bg-gradient-to-b from-emerald-500/[0.11] to-emerald-500/[0.05] text-emerald-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(16,185,129,0.08)] dark:border-emerald-400/25 dark:from-emerald-400/[0.16] dark:to-emerald-400/[0.06] dark:text-emerald-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.2)]",
  discrepancy:
    "border-red-500/25 bg-gradient-to-b from-red-500/[0.11] to-red-500/[0.05] text-red-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(239,68,68,0.08)] dark:border-red-400/25 dark:from-red-400/[0.16] dark:to-red-400/[0.06] dark:text-red-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.2)]",
  needs_review:
    "border-amber-500/25 bg-gradient-to-b from-amber-500/[0.12] to-amber-500/[0.05] text-amber-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_1px_2px_rgba(245,158,11,0.08)] dark:border-amber-400/25 dark:from-amber-400/[0.16] dark:to-amber-400/[0.06] dark:text-amber-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.2)]",
  not_comparable:
    "border-tool-line/90 bg-gradient-to-b from-white/60 to-tool-card-sunken/70 text-tool-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:from-white/[0.08] dark:to-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
  not_available:
    "border-tool-line/90 bg-gradient-to-b from-white/60 to-tool-card-sunken/70 text-tool-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:from-white/[0.08] dark:to-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
  not_applicable:
    "border-tool-line/90 bg-gradient-to-b from-white/60 to-tool-card-sunken/70 text-tool-muted shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:from-white/[0.08] dark:to-white/[0.03] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
};

const ATTENTION_LABELS: Record<string, string> = {
  unable_to_extract: "Could not read from document",
  missing_from_source: "Missing from a source",
  not_comparable: "Not directly comparable",
  needs_review: "Needs manual review",
  not_applicable: "Not applicable",
};

const FUNDING_SOURCE_LABELS: Record<string, string> = {
  personal_savings: "Personal savings",
  parents_family: "Parents / family",
  scholarship: "Scholarship",
  education_loan: "Education loan",
  government_employer_sponsorship: "Government / employer sponsorship",
  other: "Other",
};

type ActiveTabKey = ComparisonResult["category"] | "attention";

function StatusIndicator({ status }: { status: ComparisonStatus }) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full border px-2.5 py-[3px] text-[10.5px] font-semibold tracking-[0.015em] whitespace-nowrap backdrop-blur-md ${STATUS_GLASS_CLASS[status]}`}
    >
      {SHORT_STATUS_LABEL[status]}
    </span>
  );
}

function categoryStatus(comparisons: ComparisonResult[]): ComparisonStatus {
  if (comparisons.some((item) => item.status === "discrepancy")) {
    return "discrepancy";
  }
  if (
    comparisons.some(
      (item) =>
        item.status === "needs_review" || item.status === "not_comparable",
    )
  ) {
    return "needs_review";
  }
  if (comparisons.some((item) => item.status === "not_available")) {
    return "not_available";
  }
  if (comparisons.some((item) => item.status === "match")) return "match";
  return "not_applicable";
}

function AnimatedSummaryRing({
  consistent,
  discrepancies,
  review,
  unavailable,
  total,
}: {
  consistent: number;
  discrepancies: number;
  review: number;
  unavailable: number;
  total: number;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const size = 96;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const comparableTotal = consistent + discrepancies + review;
  const scorePct =
    comparableTotal > 0 ? Math.round((consistent / comparableTotal) * 100) : 0;

  const segments = [
    { key: "consistent", count: consistent, color: "#10b981" },
    { key: "discrepancies", count: discrepancies, color: "#ef4444" },
    { key: "review", count: review, color: "#f59e0b" },
    { key: "unavailable", count: unavailable, color: "#94a3b8" },
  ].filter((segment) => segment.count > 0);

  let cumulative = 0;

  return (
    <div
      className="relative flex h-[96px] w-[96px] shrink-0 items-center justify-center"
      role="img"
      aria-label={`${scorePct}% consistent across comparable checks: ${consistent} consistent, ${discrepancies} differences, ${review} needing review, ${unavailable} unavailable`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-tool-line/70"
        />
        {total > 0 &&
          segments.map((segment) => {
            const fraction = segment.count / total;
            const dash = fraction * circumference;
            const gap = segments.length > 1 ? Math.min(2.5, dash * 0.2) : 0;
            const visibleDash = Math.max(0, dash - gap);
            const offset = -cumulative * circumference;
            cumulative += fraction;

            return (
              <circle
                key={segment.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={segment.color}
                strokeWidth={strokeWidth}
                strokeLinecap={segments.length === 1 ? "round" : "butt"}
                strokeDasharray={`${mounted ? visibleDash : 0} ${circumference}`}
                strokeDashoffset={offset}
                style={{
                  transition:
                    "stroke-dasharray 700ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              />
            );
          })}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold leading-none tabular-nums text-tool-ink">
          {comparableTotal > 0 ? `${scorePct}%` : "—"}
        </span>
        <span className="mt-1 text-[9px] font-semibold tracking-wider text-tool-muted uppercase">
          Match
        </span>
      </div>
    </div>
  );
}

function ComparisonItem({ comparison }: { comparison: ComparisonResult }) {
  const isMismatch = comparison.status === "discrepancy";
  const isReview = comparison.status === "needs_review";
  const [expanded, setExpanded] = useState(isMismatch || isReview);

  const valA = formatComparisonValue(comparison.sourceA.value);
  const valB = formatComparisonValue(comparison.sourceB.value);
  const hasNotes = Boolean(comparison.explanation || comparison.recommendedAction);

  return (
    <div className="px-4 py-3.5 transition-colors hover:bg-tool-card-sunken/30 sm:px-5">
      {/* Row header: Field name + status */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-semibold text-tool-ink">
          {comparison.field}
        </p>

        <div className="flex shrink-0 items-center gap-2.5">
          <StatusIndicator status={comparison.status} />
          {hasNotes && (
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              aria-label={expanded ? "Hide details" : "Show details"}
              className="rounded p-0.5 text-tool-muted transition-colors hover:bg-tool-card-sunken hover:text-tool-ink"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  expanded ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Paired document values */}
      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4">
        {[
          { label: comparison.sourceA.label, value: valA },
          { label: comparison.sourceB.label, value: valB },
        ].map((source) => {
          const isMissing = source.value === "Not available";
          return (
            <div key={source.label} className="min-w-0">
              <p className="text-[11px] text-tool-muted">{source.label}</p>
              <p
                className={`mt-0.5 break-words text-[13px] leading-snug ${
                  isMissing
                    ? "text-tool-muted/75 italic"
                    : isMismatch
                      ? "font-medium text-tool-ink underline decoration-red-500/45 decoration-2 underline-offset-4"
                      : isReview
                        ? "font-medium text-tool-ink underline decoration-amber-500/45 decoration-2 underline-offset-4"
                        : "font-medium text-tool-ink"
                }`}
              >
                {source.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Calm expandable explanation */}
      {expanded && hasNotes && (
        <div className="mt-3 space-y-1 border-t border-tool-line/60 pt-2.5 text-xs leading-relaxed text-tool-muted">
          {comparison.explanation && <p>{comparison.explanation}</p>}
          {comparison.recommendedAction && (
            <p className="text-tool-ink/90">{comparison.recommendedAction}</p>
          )}
        </div>
      )}
    </div>
  );
}

function FinancialStrip({ report }: { report: VerificationReport }) {
  const financial = report.financialOverview;
  if (!financial) return null;

  const formatAmount = (amount: number | null, currency: string | null) =>
    amount == null || !currency ? "—" : formatCurrency(amount, currency);

  const difference = financial.difference;
  const sourceLabel =
    FUNDING_SOURCE_LABELS[
      financial.applicantReportedFunding.primaryFundingSource
    ] ?? "Not provided";

  return (
    <section
      aria-labelledby="i20-report-financial"
      className="border-y border-tool-line py-3.5"
    >
      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id="i20-report-financial"
          className="text-xs font-semibold text-tool-ink"
        >
          Financial overview
        </h3>
        <span className="text-[11px] text-tool-muted">
          Self-reported estimate · evidence not reviewed
        </span>
      </div>

      <div className="grid grid-cols-3 divide-x divide-tool-line">
        <div className="pr-3">
          <p className="text-[11px] text-tool-muted">I-20 costs</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-tool-ink sm:text-base">
            {formatAmount(
              financial.estimatedCosts.amount,
              financial.estimatedCosts.currency,
            )}
          </p>
        </div>
        <div className="px-3">
          <p className="text-[11px] text-tool-muted">Reported funds</p>
          <p className="mt-0.5 text-sm font-bold tabular-nums text-tool-ink sm:text-base">
            {formatAmount(
              financial.applicantReportedFunding.amount,
              financial.applicantReportedFunding.currency,
            )}
          </p>
        </div>
        <div className="pl-3">
          <p className="text-[11px] text-tool-muted">Difference</p>
          <p
            className={`mt-0.5 text-sm font-bold tabular-nums sm:text-base ${
              difference
                ? difference.amount >= 0
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-amber-700 dark:text-amber-300"
                : "text-tool-ink"
            }`}
          >
            {difference
              ? `${difference.amount >= 0 ? "+" : "-"}${formatCurrency(
                  Math.abs(difference.amount),
                  difference.currency,
                )}`
              : "—"}
          </p>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-tool-muted">
        Source:{" "}
        <span className="font-medium text-tool-ink">{sourceLabel}</span>
        {financial.applicantReportedFunding.sponsorRelationship && (
          <>
            {" · "}Sponsor:{" "}
            <span className="font-medium text-tool-ink">
              {financial.applicantReportedFunding.sponsorRelationship}
            </span>
          </>
        )}
      </p>
    </section>
  );
}

export default function I20VerificationReportView({
  report,
  version,
  versions,
  onVersionChange,
  i20PdfUrl,
}: I20VerificationReportViewProps) {
  const comparisons = useMemo(
    () => (Array.isArray(report.comparisons) ? report.comparisons : []),
    [report.comparisons],
  );
  const counts = useMemo(() => summarizeComparisons(comparisons), [comparisons]);

  const categories = useMemo(
    () =>
      REPORT_CATEGORY_ORDER.map((category) => {
        const items = comparisons
          .filter((comparison) => comparison.category === category)
          .sort(
            (a, b) =>
              comparisonPriority(a.status) - comparisonPriority(b.status),
          );
        return { category, items, status: categoryStatus(items) };
      }).filter((category) => category.items.length > 0),
    [comparisons],
  );

  const attentionGroups = useMemo(() => {
    const groups = new Map<string, ComparisonResult[]>();
    comparisons
      .filter(
        (comparison) =>
          comparison.status === "not_available" ||
          comparison.status === "not_comparable" ||
          comparison.status === "needs_review" ||
          comparison.status === "not_applicable",
      )
      .forEach((comparison) => {
        const key = comparison.availabilityReason ?? comparison.status;
        groups.set(key, [...(groups.get(key) ?? []), comparison]);
      });
    return [...groups.entries()];
  }, [comparisons]);

  const attentionCount = useMemo(
    () => attentionGroups.reduce((sum, [, items]) => sum + items.length, 0),
    [attentionGroups],
  );

  const defaultTab = useMemo<ActiveTabKey>(() => {
    const firstWithIssue = categories.find(
      (cat) => cat.status === "discrepancy" || cat.status === "needs_review",
    );
    return firstWithIssue?.category ?? categories[0]?.category ?? "attention";
  }, [categories]);

  const [activeTab, setActiveTab] = useState<ActiveTabKey>(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab, version]);

  const outcome = OUTCOME_META[report.overallOutcome];
  const reviewCount = counts.needsReview + counts.notComparable;
  const unavailableCount = counts.unavailable + counts.notApplicable;

  const activeCategory =
    activeTab !== "attention"
      ? categories.find((cat) => cat.category === activeTab) ?? categories[0]
      : null;

  const sectionTabs = useMemo<SectionTab<ActiveTabKey>[]>(() => {
    const tabs: SectionTab<ActiveTabKey>[] = categories.map(
      ({ category, status }) => ({
        id: category,
        label: REPORT_CATEGORY_LABELS[category].replace(" information", ""),
        indicator: (
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOT[status]}`}
            aria-hidden="true"
          />
        ),
      }),
    );

    if (attentionCount > 0) {
      tabs.push({
        id: "attention",
        label: "Unavailable",
        indicator: (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
            aria-hidden="true"
          />
        ),
      });
    }

    return tabs;
  }, [categories, attentionCount]);

  const metrics = [
    {
      label: "Match",
      value: counts.consistent,
      dot: "bg-emerald-500",
      text: "text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Mismatch",
      value: counts.discrepancies,
      dot: "bg-red-500",
      text: "text-red-700 dark:text-red-300",
    },
    {
      label: "Review",
      value: reviewCount,
      dot: "bg-amber-500",
      text: "text-amber-700 dark:text-amber-300",
    },
    {
      label: "Missing",
      value: unavailableCount,
      dot: "bg-slate-400",
      text: "text-tool-muted",
    },
  ];

  return (
    <div className="space-y-5 text-tool-ink">
      {/* Compact Header */}
      <header className="flex flex-col gap-3 border-b border-tool-line pb-3.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`h-2 w-2 rounded-full ${outcome.dot}`}
              aria-hidden="true"
            />
            <span className={outcome.text}>
              {reportOutcomeLabel(report.overallOutcome)}
            </span>
          </div>
          <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-tool-ink sm:text-2xl">
            Verification report
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-tool-muted">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3 w-3" aria-hidden="true" />
              {formatReportDate(report.generatedAt)}
            </span>
            {version !== null && <span>· Version {version}</span>}
            <span>· {counts.total} checks</span>
          </p>
        </div>

        {versions.length > 1 && version !== null && (
          <div className="w-full shrink-0 sm:w-[172px]">
            <CustomDropdown
              value={String(version)}
              onChange={(value) => onVersionChange(Number(value))}
              options={versions.map((item) => ({
                value: String(item.version),
                label: `Version ${item.version}`,
                subLabel: formatReportDate(item.generated_at),
              }))}
              triggerClassName="min-h-9 rounded-lg border border-tool-line bg-tool-card-sunken text-xs text-tool-ink shadow-none"
              placeholder="Select version"
            />
          </div>
        )}
      </header>

      {/* Executive Summary with Animated Ring */}
      <section
        aria-label="Overall results summary"
        className="flex flex-col items-center gap-5 rounded-2xl border border-tool-line bg-tool-card-sunken/35 p-4 sm:flex-row sm:items-center"
      >
        <AnimatedSummaryRing
          consistent={counts.consistent}
          discrepancies={counts.discrepancies}
          review={reviewCount}
          unavailable={unavailableCount}
          total={counts.total}
        />

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs leading-relaxed text-tool-muted">
            {report.summary || reportOutcomeDescription(report.overallOutcome)}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-tool-line/70 pt-3 sm:grid-cols-4">
            {metrics.map((metric) => (
              <div key={metric.label} className="min-w-0">
                <div className="flex items-center justify-center gap-1.5 sm:justify-start">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${metric.dot}`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-base font-bold tabular-nums leading-none ${metric.text}`}
                  >
                    {metric.value}
                  </span>
                </div>
                <p className="mt-1 text-[10px] font-medium text-tool-muted">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Financial Snapshot */}
      <FinancialStrip report={report} />

      {/* Category Comparisons */}
      {sectionTabs.length > 0 && (
        <section aria-labelledby="i20-report-categories" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              id="i20-report-categories"
              className="text-xs font-semibold text-tool-ink"
            >
              Document comparison
            </h3>
            <span className="text-[11px] text-tool-muted">
              {activeTab !== "attention" && activeCategory
                ? REPORT_CATEGORY_DESCRIPTIONS[activeCategory.category]
                : "Values missing or not comparable across sources"}
            </span>
          </div>

          <SectionTabs
            tabs={sectionTabs}
            activeTab={activeTab}
            onChange={setActiveTab}
            ariaLabel="Verification categories"
            compact
            scrollable
          />

          <div
            role="tabpanel"
            className="overflow-hidden rounded-xl border border-tool-line bg-tool-card p-1"
          >
            <div className="scrollbar-premium max-h-[360px] divide-y divide-tool-line overflow-y-auto pr-1">
              {activeTab !== "attention" &&
                activeCategory &&
                activeCategory.items.map((comparison, index) => (
                  <ComparisonItem
                    key={`${comparison.field}-${index}`}
                    comparison={comparison}
                  />
                ))}

              {activeTab === "attention" &&
                attentionGroups.map(([reason, items]) => (
                  <div key={reason} className="px-4 py-3.5 sm:px-5">
                    <p className="text-[11px] font-semibold text-tool-muted">
                      {ATTENTION_LABELS[reason] ?? "Items to review"}
                    </p>
                    <ul className="mt-2 space-y-2.5">
                      {items.map((item, index) => (
                        <li
                          key={`${item.category}-${item.field}-${index}`}
                          className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-tool-ink">
                              {item.field}
                            </p>
                            <p className="text-xs leading-relaxed text-tool-muted">
                              {item.explanation}
                            </p>
                          </div>
                          {item.unavailableSource && (
                            <span className="shrink-0 text-[11px] text-tool-muted">
                              {item.unavailableSource}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        </section>
      )}

      {i20PdfUrl && (
        <I20AnnotatedPdfViewer url={i20PdfUrl} findings={comparisons} />
      )}

      {/* Footer Disclaimer */}
      <footer className="flex items-start gap-2 text-[11px] leading-relaxed text-tool-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <p>{report.disclaimer}</p>
      </footer>
    </div>
  );
}
