"use client";

import React, { useState } from "react";
import { Lock, ArrowRight } from "lucide-react";
import { JourneyPlanState, useJourneyPlan } from "@/app/context/useJourneyPlan";
import { STEP_PRIMARY_FEATURE } from "@/lib/entitlements/stepFeatureMap";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { Loader } from "@/components/ui/spinner";

type TierKey = "basic" | "premium" | "executive";

// Colors aligned with UpgradeModal & StepEntitlementBanner:
// basic     → slate-teal icon   → teal-mint tones
// premium   → silver/chrome icon → periwinkle-grey / silver tones
// executive → gold icon          → amber-cream tones
const TIER_THEME: Record<
  TierKey,
  {
    bg: string;
    border: string;
    circleBg: string;
    circleBorder: string;
    iconColor: string;
    ctaBtn: string;
    ctaBtnHover: string;
    ctaText: string;
    ctaTextHover: string;
    titleColor: string;
    overlayBorder: string;
  }
> = {
  basic: {
    bg: "bg-teal-50 dark:bg-teal-950/30",
    border: "border-teal-300 dark:border-teal-700/60",
    circleBg: "bg-teal-100 dark:bg-teal-900/50",
    circleBorder: "border-teal-300 dark:border-teal-700/60",
    iconColor: "text-teal-700 dark:text-teal-300",
    ctaBtn: "bg-teal-600 dark:bg-teal-600",
    ctaBtnHover: "hover:bg-teal-700 dark:hover:bg-teal-500",
    ctaText: "text-teal-700 dark:text-teal-300",
    ctaTextHover: "hover:text-teal-900 dark:hover:text-teal-200",
    titleColor: "text-teal-950 dark:text-teal-100",
    overlayBorder: "border-teal-300 dark:border-teal-700/60",
  },
  premium: {
    bg: "bg-indigo-50 dark:bg-indigo-950/30",
    border: "border-indigo-300 dark:border-indigo-700/60",
    circleBg: "bg-indigo-100 dark:bg-indigo-900/50",
    circleBorder: "border-indigo-300 dark:border-indigo-700/60",
    iconColor: "text-indigo-700 dark:text-indigo-300",
    ctaBtn: "bg-indigo-600 dark:bg-indigo-600",
    ctaBtnHover: "hover:bg-indigo-700 dark:hover:bg-indigo-500",
    ctaText: "text-indigo-700 dark:text-indigo-300",
    ctaTextHover: "hover:text-indigo-900 dark:hover:text-indigo-200",
    titleColor: "text-indigo-950 dark:text-indigo-100",
    overlayBorder: "border-indigo-300 dark:border-indigo-700/60",
  },
  executive: {
    bg: "bg-amber-50 dark:bg-amber-950/30",
    border: "border-amber-300 dark:border-amber-700/60",
    circleBg: "bg-amber-100 dark:bg-amber-900/50",
    circleBorder: "border-amber-300 dark:border-amber-700/60",
    iconColor: "text-amber-700 dark:text-amber-300",
    ctaBtn: "bg-amber-600 dark:bg-amber-600",
    ctaBtnHover: "hover:bg-amber-700 dark:hover:bg-amber-500",
    ctaText: "text-amber-700 dark:text-amber-300",
    ctaTextHover: "hover:text-amber-900 dark:hover:text-amber-200",
    titleColor: "text-amber-950 dark:text-amber-100",
    overlayBorder: "border-amber-300 dark:border-amber-700/60",
  },
};

interface StepLockedContentProps {
  /**
   * The step_key from the roadmap (e.g., "step_1_6").
   * Feature gating is resolved via STEP_PRIMARY_FEATURE.
   */
  stepKey: string;
  /**
   * The content to render when the user has access.
   */
  children: React.ReactNode;
  /**
   * Display mode when locked:
   * - "overlay"  — blurred preview with lock badge on top (default)
   * - "replace"  — replaces content with a compact locked card
   * - "hide"     — renders nothing
   */
  mode?: "overlay" | "replace" | "hide";
  /**
   * Optional override for the lock message.
   */
  lockMessage?: string;
  className?: string;
  state: JourneyPlanState;
}

export function StepLockedContent({
  stepKey,
  children,
  mode = "overlay",
  lockMessage,
  className,
  state,
}: StepLockedContentProps) {
  const plan = useJourneyPlan(state);
  const [showUpgrade, setShowUpgrade] = useState(false);

  const featureKey = STEP_PRIMARY_FEATURE[stepKey] ?? null;

  // If plan is loading, show a small loader to prevent flickers of locked state
  if (plan.isLoading) {
    if (mode === "hide") return null;
    return (
      <div className={`flex items-center justify-center p-6 ${className ?? ""}`}>
        <Loader size="sm" />
      </div>
    );
  }

  // No gating or user has access → render children directly
  if (!featureKey || plan.canUse(featureKey)) {
    return <>{children}</>;
  }

  const hint = lockMessage || plan.lockHint(featureKey);
  const cta = plan.upgradeCTA(featureKey);
  const targetTier = plan.entitlement(featureKey)?.upgradeTarget as TierKey | null;
  const tierIconClass = targetTier ? `plan-icon--${targetTier}` : null;
  const theme = targetTier ? TIER_THEME[targetTier] : TIER_THEME.premium;

  // ── Hidden mode ───────────────────────────────────────────────────────────
  if (mode === "hide") return null;

  // ── Replace mode — compact locked card ────────────────────────────────────
  if (mode === "replace") {
    return (
      <>
        {showUpgrade && (
          <UpgradeModal
            feature={featureKey}
            currentTier={plan.tier}
            onClose={() => setShowUpgrade(false)}
          />
        )}
        <div
          className={`
            rounded-2xl border-[1.5px] border-dashed
            ${theme.border} ${theme.bg}
            px-5 py-4 flex items-center gap-4
            ${className ?? ""}
          `}
        >
          {/* Circular icon */}
          <div
            className={`
              w-10 h-10 rounded-full flex items-center justify-center shrink-0 border
              ${theme.circleBg} ${theme.circleBorder}
            `}
          >
            {tierIconClass ? (
              <span
                className={`plan-icon ${tierIconClass}`}
                style={{ width: 22, height: 22 }}
                aria-hidden="true"
              />
            ) : (
              <Lock size={16} className={theme.iconColor} strokeWidth={2.2} />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className={`text-[13px] font-semibold mb-0.5 truncate ${theme.titleColor}`}>
              {hint || "Upgrade to unlock"}
            </p>
            {cta && (
              <button
                onClick={() => setShowUpgrade(true)}
                className={`
                  text-[12px] font-bold transition-colors
                  inline-flex items-center gap-1 group mt-0.5
                  ${theme.ctaText} ${theme.ctaTextHover}
                `}
              >
                {cta}
                <ArrowRight
                  size={11}
                  strokeWidth={2.5}
                  className="group-hover:translate-x-0.5 transition-transform"
                />
              </button>
            )}
          </div>
        </div>
      </>
    );
  }

  // ── Overlay mode (default) — blurred children with lock overlay ───────────
  return (
    <>
      {showUpgrade && (
        <UpgradeModal
          feature={featureKey}
          currentTier={plan.tier}
          onClose={() => setShowUpgrade(false)}
        />
      )}
      <div className={`relative ${className ?? ""}`}>
        {/* Blurred / dimmed children */}
        <div className="pointer-events-none select-none opacity-55">{children}</div>

        {/* Lock overlay card */}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-2xl">
          <div
            className={`
              bg-card/95 backdrop-blur-sm rounded-2xl
              border ${theme.overlayBorder}
              px-6 py-4 flex flex-col items-center gap-2.5
              shadow-[0_8px_30px_rgba(12,27,51,0.08)]
              max-w-[260px] text-center
            `}
          >
            {/* Circular icon */}
            <div
              className={`
                w-11 h-11 rounded-full flex items-center justify-center border
                ${theme.circleBg} ${theme.circleBorder}
              `}
            >
              {tierIconClass ? (
                <span
                  className={`plan-icon ${tierIconClass}`}
                  style={{ width: 24, height: 24 }}
                  aria-hidden="true"
                />
              ) : (
                <Lock size={18} className={theme.iconColor} strokeWidth={2.2} />
              )}
            </div>

            <p className={`text-[12.5px] font-semibold leading-snug ${theme.titleColor}`}>
              {hint || "Upgrade to unlock"}
            </p>

            {cta && (
              <button
                onClick={() => setShowUpgrade(true)}
                className={`
                  text-[12px] font-bold text-white rounded-full
                  px-4 py-1.5 mt-0.5 transition-colors
                  ${theme.ctaBtn} ${theme.ctaBtnHover}
                `}
              >
                {cta}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
