"use client";

/**
 * CSADrawer — Slide-out drawer for detailed CSA analysis.
 *
 * Navigation tabs:
 * - Overview (Case Summary narrative)
 * - Evidence Analysis (EvidenceGapCard inline)
 * - Consistency Analysis (Phase 2 questionnaire)
 * - Recommendations
 *
 * Renders as a fixed right-side overlay with backdrop.
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  FileText,
  BarChart3,
  GitCompare,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import type { CaseNarrative, NarrativeBullet } from "@/lib/case-strength";
import type { EvidenceGapAnalysis } from "@/lib/journey/evidence-gap";

// ─── Types ──────────────────────────────────────────────────────────────────────

type CSATab = "overview" | "evidence" | "consistency";

export interface CSADrawerProps {
  isOpen: boolean;
  onClose: () => void;
  narrative: CaseNarrative | null;
  evidenceAnalysis: EvidenceGapAnalysis | null;
  evidenceLoading?: boolean;
  healthNotStarted?: boolean;
  healthStatus: {
    status: "excellent" | "good" | "needs-attention" | "critical";
    label: string;
    color: string;
  } | null;
  /** Called when user wants to open the evidence questionnaire */
  onOpenEvidenceQuestionnaire?: () => void;
  evidenceAnswered?: number;
  /** Called when user wants to open the Phase 2 questionnaire */
  onOpenPhase2?: () => void;
  phase2Answered?: number;
}

// ─── Tab Config ─────────────────────────────────────────────────────────────────

const TABS: { id: CSATab; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Overview", icon: FileText },
  { id: "evidence", label: "Evidence", icon: BarChart3 },
  { id: "consistency", label: "Consistency", icon: GitCompare },
];

// ─── Health badge style ──────────────────────────────────────────────────────────

const HEALTH_STYLES = {
  excellent: {
    cls: "bg-[#e6f5f5] border-[#afdbdb] text-[#063e40] dark:bg-teal-950/40 dark:border-teal-800/50 dark:text-teal-200",
    labelCls: "text-[#063e40]/70 dark:text-teal-300/70",
  },
  good: {
    cls: "bg-[#e6f5f5] border-[#a8d4d5] text-[#095c5f] dark:bg-teal-950/40 dark:border-teal-800/50 dark:text-teal-300",
    labelCls: "text-[#095c5f]/70 dark:text-teal-300/70",
  },
  "needs-attention": {
    cls: "bg-[#f5eef5] border-[#cdadcc] text-[#6b4566] dark:bg-purple-950/40 dark:border-purple-800/50 dark:text-purple-200",
    labelCls: "text-[#6b4566]/70 dark:text-purple-300/70",
  },
  critical: {
    cls: "bg-[#fbe8ec] border-[#db8090] text-[#7a3a4a] dark:bg-rose-950/40 dark:border-rose-800/50 dark:text-rose-200",
    labelCls: "text-[#7a3a4a]/70 dark:text-rose-300/70",
  },
};

// ─── Narrative Bullet Item ───────────────────────────────────────────────────────

function BulletItem({
  item,
  color,
  bgClass,
  icon,
}: {
  item: NarrativeBullet;
  color: string;
  bgClass: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border px-3.5 py-3 flex gap-3 ${bgClass}`}
      style={{ borderColor: `${color}30` }}
    >
      <div
        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
        style={{ background: `${color}20` }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-foreground">{item.text}</p>
        {item.detail && (
          <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">{item.detail}</p>
        )}
        {item.source === "consistency" && (
          <span className="inline-block mt-1.5 text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
            CI Finding
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Category Level Badge ─────────────────────────────────────────────────────────

const LEVEL_COLORS: Record<string, { cls: string; label: string }> = {
  STRONG: { cls: "bg-[#e6f5f5] text-[#063e40] dark:bg-teal-950/50 dark:text-teal-200", label: "Strong" },
  MODERATE: { cls: "bg-[#e6f5f5] text-[#095c5f] dark:bg-teal-950/40 dark:text-teal-300", label: "Moderate" },
  WEAK: { cls: "bg-[#f5eef5] text-[#6b4566] dark:bg-purple-950/40 dark:text-purple-200", label: "Weak" },
  MISSING: { cls: "bg-[#fbe8ec] text-[#7a3a4a] dark:bg-rose-950/40 dark:text-rose-200", label: "Missing" },
};

// ─── Main Component ──────────────────────────────────────────────────────────────

export function CSADrawer({
  isOpen,
  onClose,
  narrative,
  evidenceAnalysis,
  evidenceLoading,
  healthNotStarted,
  healthStatus,
  onOpenEvidenceQuestionnaire,
  evidenceAnswered = 0,
  onOpenPhase2,
  phase2Answered = 0,
}: CSADrawerProps) {
  const [activeTab, setActiveTab] = useState<CSATab>("overview");

  const healthStyle = healthStatus
    ? HEALTH_STYLES[healthStatus.status]
    : HEALTH_STYLES["needs-attention"];

  // Empty state: journey hasn't started yet
  if (isOpen && healthNotStarted) {
    return (
      <AnimatePresence>
        <motion.div
          key="csa-empty"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative rounded-2xl overflow-hidden max-w-md w-full mx-4"
            style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.4)" }}
          >
            {/* Dark gradient background */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#121f22] via-[#162629] to-[#1a2e32] border border-white/10" />

            {/* Accent line */}
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#14b8a6]/60 via-[#0d7377]/30 to-transparent" />

            {/* Content */}
            <div className="relative z-10 px-6 py-8">
              {/* Header with icon */}
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center bg-white/[0.08] border border-white/15">
                  <svg
                    className="w-5 h-5 text-[#5eead4]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#5eead4]/70">
                    Case Analysis
                  </p>
                  <h3 className="text-[16px] font-bold text-white leading-tight">
                    Analysis Not Started
                  </h3>
                </div>
              </div>

              {/* Message */}
              <p className="text-[13px] text-white/70 leading-relaxed">
                Complete your first step or upload a document to begin your case analysis.
              </p>

              {/* Secondary text */}
              <p className="text-[12px] text-white/40 mt-3">
                Your evidence, consistency, and critical issues will appear here as you progress.
              </p>

              {/* Close button */}
              <button
                onClick={onClose}
                className="mt-6 w-full px-4 py-2.5 rounded-lg bg-white/[0.08] border border-white/15 text-[13px] font-semibold text-white/80 hover:bg-white/12 hover:border-white/20 transition-all"
              >
                Understood
              </button>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop — starts below the site header */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed left-0 right-0 bottom-0 top-[80px] z-40 bg-black/30 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Drawer — offset below the site header */}
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 300 }}
            className="fixed right-0 top-[80px] bottom-0 z-50 w-[calc(100%-2rem)] sm:w-full max-w-[520px] bg-card border-l border-border shadow-2xl flex flex-col rounded-tl-2xl"
          >
            {/* Header */}
            <div className="shrink-0 px-5 sm:px-6 pt-6 pb-4 border-b border-border bg-muted/50">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
                    <FileText className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-[16px] font-black text-foreground">Case Analysis</h2>
                    <p className="text-[10px] text-muted-foreground font-medium">
                      Overview · Evidence Gap · Consistency Intelligence
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-9 h-9 rounded-xl bg-muted hover:bg-muted/80 flex items-center justify-center transition-colors"
                >
                  <X size={16} className="text-muted-foreground" />
                </button>
              </div>

              {/* Tab Navigation */}
              <div className="flex gap-1 bg-muted rounded-xl p-1">
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                        isActive
                          ? "bg-card text-primary shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon size={11} />
                      <span className="hidden min-[400px]:inline">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-6 pt-6 pb-5 space-y-5">
              {/* ─── Overview Tab ─── */}
              {activeTab === "overview" && (
                <>
                  {/* Health snapshot */}
                  {healthStatus && (
                    <div
                      className={`rounded-xl border p-4 ${healthStyle.cls}`}
                    >
                      <div
                        className={`text-[9px] font-bold uppercase tracking-widest mb-2 ${healthStyle.labelCls}`}
                      >
                        Overall Health
                      </div>
                      <div className="text-lg font-black">
                        {healthStatus.label}
                      </div>
                    </div>
                  )}

                  {/* Executive Summary */}
                  {narrative && (
                    <div className="rounded-xl border border-border bg-muted/50 p-4">
                      <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                        Executive Summary
                      </div>
                      <p className="text-[12.5px] text-foreground leading-relaxed">
                        {narrative.executiveSummary}
                      </p>
                      <div className="mt-3 text-[9px] text-muted-foreground">
                        Generated {new Date(narrative.generatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  )}

                  {/* Strengths */}
                  {narrative && narrative.strengths.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <TrendingUp size={13} className="text-[#0d7377] dark:text-teal-400" />
                        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                          Strengths ({narrative.strengths.length})
                        </h3>
                      </div>
                      <div className="space-y-1.5">
                        {narrative.strengths.map((item, i) => (
                          <BulletItem
                            key={i}
                            item={item}
                            color="#0d7377"
                            bgClass="bg-[#e6f5f5] dark:bg-teal-950/35"
                            icon={<CheckCircle2 size={12} className="text-[#0d7377] dark:text-teal-400" />}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recommended Next Steps (quick preview) */}
                  {narrative && narrative.recommendedNextSteps.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <ArrowRight size={13} className="text-[#0d7377] dark:text-teal-400" />
                        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                          Next Steps ({narrative.recommendedNextSteps.length})
                        </h3>
                      </div>
                      <div className="space-y-1.5">
                        {narrative.recommendedNextSteps.slice(0, 3).map((item, i) => (
                          <BulletItem
                            key={i}
                            item={item}
                            color="#0d7377"
                            bgClass="bg-[#e6f5f5] dark:bg-teal-950/35"
                            icon={<ArrowRight size={12} className="text-[#0d7377] dark:text-teal-400" />}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ─── Evidence Analysis Tab ─── */}
              {activeTab === "evidence" && (
                <>
                  {evidenceLoading ? (
                    <div className="text-center py-12">
                      <div className="w-10 h-10 rounded-full border-2 border-primary/20 border-t-primary animate-spin mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">Running analysis...</p>
                    </div>
                  ) : evidenceAnalysis ? (
                    <>
                      {/* Score */}
                      <div className="rounded-xl border border-[#a8d4d5] bg-[#e6f5f5] dark:border-teal-800/50 dark:bg-teal-950/40 p-4 flex items-center gap-4">
                        <div className="text-4xl font-black text-[#0d7377] dark:text-teal-300">
                          {evidenceAnalysis.overallScore}
                        </div>
                        <div>
                          <div className="text-[9px] font-bold uppercase tracking-widest text-[#89a4a0] dark:text-teal-300/70 mb-1">
                            Overall Evidence Score
                          </div>
                          <div className="w-32 h-2 bg-[#afdbdb]/30 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0d7377] dark:bg-teal-400 rounded-full transition-all duration-700"
                              style={{ width: `${evidenceAnalysis.overallScore}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Category Breakdown */}
                      <div className="space-y-2">
                        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                          Category Breakdown
                        </h3>
                        {Object.entries(evidenceAnalysis.categories).map(([cat, assessment]) => {
                          const level = assessment.level;
                          const style = LEVEL_COLORS[level] ?? LEVEL_COLORS.MODERATE;
                          return (
                            <div
                              key={cat}
                              className="flex items-center justify-between p-3 rounded-xl border border-border bg-card"
                            >
                              <div>
                                <div className="text-[12px] font-semibold text-foreground capitalize">
                                  {cat.replace(/_/g, " ")}
                                </div>
                                <div className="text-[10px] text-muted-foreground mt-0.5">
                                  {assessment.items.length} item
                                  {assessment.items.length !== 1 ? "s" : ""} found
                                </div>
                              </div>
                              <span
                                className={`text-[9px] font-bold uppercase px-2 py-1 rounded-full ${style.cls}`}
                              >
                                {style.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Required Documents */}
                      <div className="rounded-xl border border-border bg-muted/50 p-4">
                        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
                          Completeness · Required Documents
                        </h3>
                        <div className="flex items-center gap-3 mb-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0d7377] dark:bg-teal-400 rounded-full"
                              style={{
                                width: `${evidenceAnalysis.requiredDocuments.completionPercentage}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-bold text-foreground">
                            {evidenceAnalysis.requiredDocuments.found}/
                            {evidenceAnalysis.requiredDocuments.total}
                          </span>
                        </div>
                        {evidenceAnalysis.requiredDocuments.missing.length > 0 && (
                          <div className="mt-3 space-y-1">
                            <div className="text-[9px] font-bold uppercase text-[#db8090] tracking-widest">
                              Missing ({evidenceAnalysis.requiredDocuments.missing.length})
                            </div>
                            {evidenceAnalysis.requiredDocuments.missing.slice(0, 5).map((d, i) => (
                              <div
                                key={i}
                                className="text-[11px] text-[#db8090] flex items-center gap-1.5"
                              >
                                <AlertCircle size={10} className="shrink-0" />
                                {d.name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Improve Evidence Analysis CTA — opens evidence questionnaire */}
                      {onOpenEvidenceQuestionnaire && (
                        <div className="rounded-xl border-2 border-dashed border-[#a8d4d5]/50 dark:border-teal-700/50 p-4 bg-[#e6f5f5]/50 dark:bg-teal-950/30">
                          <div className="flex items-center gap-3 mb-2">
                            <ClipboardList size={16} className="text-[#0d7377] dark:text-teal-400" />
                            <div>
                              <div className="text-[12px] font-bold text-foreground">
                                Improve Evidence Analysis
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {evidenceAnswered > 0
                                  ? `${evidenceAnswered} questions answered, update for deeper insights`
                                  : "Answer questions across categories for deeper evidence analysis"}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={onOpenEvidenceQuestionnaire}
                            className="mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#0d7377] text-white text-[11px] font-bold hover:bg-[#095c5f] transition-colors"
                          >
                            {evidenceAnswered > 0 ? "Update Analysis" : "Start Questionnaire"}
                            <ArrowRight size={12} />
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-12">
                      <BarChart3 size={32} className="text-muted-foreground/30 mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">No evidence analysis available yet</p>
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        Upload documents to trigger analysis
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* ─── Consistency Analysis Tab ─── */}
              {activeTab === "consistency" && (
                <>
                  <div className="rounded-xl border border-border bg-muted/50 p-4">
                    <h3 className="text-[13px] font-bold text-foreground mb-2">
                      Consistency Intelligence
                    </h3>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Cross-references your journey data, uploaded documents, and questionnaire
                      responses to detect inconsistencies, gaps, and risks.
                    </p>
                  </div>

                  {/* Narrative attention items (from consistency source) */}
                  {narrative && (
                    <>
                      {narrative.areasRequiringAttention.filter((b) => b.source === "consistency")
                        .length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#cdadcc]">
                            Findings
                          </h3>
                          {narrative.areasRequiringAttention
                            .filter((b) => b.source === "consistency")
                            .map((item, i) => (
                              <BulletItem
                                key={i}
                                item={item}
                                color="#cdadcc"
                                bgClass="bg-[#f5eef5] dark:bg-purple-950/35"
                                icon={<AlertCircle size={12} className="text-[#cdadcc]" />}
                              />
                            ))}
                        </div>
                      )}

                      {narrative.strengths.filter((b) => b.source === "consistency").length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#0d7377] dark:text-teal-400">
                            Resolved / Clear
                          </h3>
                          {narrative.strengths
                            .filter((b) => b.source === "consistency")
                            .map((item, i) => (
                              <BulletItem
                                key={i}
                                item={item}
                                color="#0d7377"
                                bgClass="bg-[#e6f5f5] dark:bg-teal-950/35"
                                icon={<CheckCircle2 size={12} className="text-[#0d7377] dark:text-teal-400" />}
                              />
                            ))}
                        </div>
                      )}
                    </>
                  )}

                  {/* Phase 2 Questionnaire CTA */}
                  {onOpenPhase2 && (
                    <div className="rounded-xl border-2 border-dashed border-primary/30 p-4 bg-primary/5">
                      <div className="flex items-center gap-3 mb-2">
                        <ClipboardList size={16} className="text-primary" />
                        <div>
                          <div className="text-[12px] font-bold text-foreground">
                            Phase 2 Questionnaire
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {phase2Answered > 0
                              ? `${phase2Answered} questions answered, update for deeper analysis`
                              : "Answer optional questions for deeper consistency analysis"}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={onOpenPhase2}
                        className="mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-primary text-white text-[11px] font-bold hover:bg-primary/90 transition-colors"
                      >
                        {phase2Answered > 0 ? "Update Analysis" : "Start Questionnaire"}
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* ─── End of tabs ─── */}
            </div>

            {/* Footer */}
            <div className="shrink-0 px-6 py-3 border-t border-border bg-muted/40 text-center">
              <p className="text-[12px] text-muted-foreground">
                Analysis is based on uploaded documents and journey data · Not legal advice
              </p>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
