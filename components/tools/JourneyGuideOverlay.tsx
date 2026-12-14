"use client";

import React, { useEffect, useState } from "react";
import { X, ArrowLeft, ArrowRight } from "lucide-react";
import { GuidePageOverlay, preloadGuidePage } from "@/app/components/shared/GuidePageOverlay";
import { getOverlayPageRoute } from "@/lib/constants/journey-app-groups";

/**
 * A single read-through step from a journey guide (medical / PCC "do it yourself" path).
 * Supports both data shapes historically used across the journey roadmap JSON and the
 * spouse TS data files (sub|instruction, alert|warn).
 */
export interface JourneyGuideStep {
  label?: string;
  heading: string;
  sub?: string;
  instruction?: string;
  info?: string;
  alert?: string;
  warn?: string;
  guideUrl?: string;
  nav?: { back?: boolean; next?: string; done?: string };
}

interface JourneyGuideOverlayProps {
  open: boolean;
  onClose: () => void;
  /** Small uppercase eyebrow shown above the heading (defaults to "Step N of M"). */
  eyebrowPrefix?: string;
  steps: JourneyGuideStep[];
  journeyTier?: string;
  onOpenGuide?: (guideUrl: string) => void;
}

/**
 * Full-screen overlay wizard for the "I'll do it myself" guide path. Read-through only —
 * it never books or files anything; it just walks the user through the official steps.
 */
export const JourneyGuideOverlay: React.FC<JourneyGuideOverlayProps> = ({
  open,
  onClose,
  eyebrowPrefix,
  steps,
  journeyTier,
  onOpenGuide,
}) => {
  const [index, setIndex] = useState(0);
  const [activeGuideUrl, setActiveGuideUrl] = useState<string | null>(null);

  // Reset to the first step each time the overlay opens.
  useEffect(() => {
    if (open) {
      setIndex(0);
      setActiveGuideUrl(null);
    } else {
      setActiveGuideUrl(null);
    }
  }, [open]);

  // Lock background scroll while open (unless full guide overlay is active).
  useEffect(() => {
    if (open && !activeGuideUrl) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [open, activeGuideUrl]);

  if (!open || !steps || steps.length === 0) return null;

  if (activeGuideUrl) {
    return (
      <GuidePageOverlay
        guideUrl={activeGuideUrl}
        onClose={() => setActiveGuideUrl(null)}
        tier={journeyTier}
      />
    );
  }

  const handleOpenGuide = (url: string) => {
    const target = getOverlayPageRoute(url) || url;
    if (onOpenGuide) {
      onOpenGuide(target);
    } else {
      setActiveGuideUrl(target);
    }
  };

  const total = steps.length;
  const s = steps[Math.min(index, total - 1)];
  const pct = Math.round(((index + 1) / total) * 100);
  const isLast = index === total - 1;
  const body = s.sub || s.instruction;
  const notice = s.alert || s.warn;

  return (
    <div className="animate-in slide-in-from-bottom-[18px] fixed inset-0 z-[150] overflow-y-auto bg-background font-sans duration-[0.28s] ease-in-out">
      {/* Topbar: close + progress */}
      <div className="sticky top-0 z-10 flex h-[64px] items-center gap-3 border-b border-border bg-card px-4 sm:gap-4 sm:px-6">
        <button
          onClick={onClose}
          aria-label="Close"
          className="hover:bg-primary/10 focus:ring-primary flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-muted text-foreground/80 transition-all outline-none focus:ring-2"
        >
          <X size={16} strokeWidth={2} />
        </button>
        <div className="h-[5px] min-w-4 flex-1 overflow-hidden rounded-[10px] bg-muted">
          <div
            className="h-full bg-primary transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="shrink-0 text-[12px] font-medium whitespace-nowrap text-muted-foreground">
          {index + 1} / {total}
        </div>
      </div>

      {/* Body */}
      <div className="mx-auto w-full max-w-lg px-5 py-12">
        <div className="mb-2 text-[11px] font-bold tracking-widest text-primary uppercase">
          {eyebrowPrefix || `Step ${index + 1} of ${total}`}
        </div>
        <h2 className="mb-2 text-2xl font-bold text-foreground">{s.heading}</h2>
        {body && <p className="mb-6 text-sm leading-relaxed text-muted-foreground">{body}</p>}

        {/* {s.info && (
          <div className="mb-6 whitespace-pre-line rounded-2xl border border-border bg-muted/40 p-5 text-sm leading-relaxed text-foreground/80">
            {s.info}
          </div>
        )} */}

        {notice && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-[13px] leading-relaxed text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
            {notice}
          </div>
        )}

        {s.guideUrl && (
          <button
            type="button"
            onClick={() => handleOpenGuide(s.guideUrl!)}
            onMouseEnter={() => preloadGuidePage(getOverlayPageRoute(s.guideUrl!) || s.guideUrl!)}
            className="mb-6 inline-flex cursor-pointer items-center gap-1.5 text-sm font-bold text-primary hover:underline"
          >
            Open the full guide <ArrowRight size={14} />
          </button>
        )}

        <div className="mt-8 flex gap-3">
          {index > 0 && (
            <button
              onClick={() => setIndex((v) => Math.max(0, v - 1))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card p-4 font-bold text-foreground/80 transition-colors hover:bg-muted"
            >
              <ArrowLeft size={16} /> Back
            </button>
          )}
          <button
            onClick={() => {
              if (isLast) onClose();
              else setIndex((v) => Math.min(total - 1, v + 1));
            }}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary p-4 font-bold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {isLast ? "Done" : s.nav?.next || "Next"}
            {!isLast && <ArrowRight size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
};

export default JourneyGuideOverlay;
