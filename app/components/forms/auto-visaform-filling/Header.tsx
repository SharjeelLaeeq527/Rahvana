"use client";

import { useRef, useEffect, useState } from "react";
import { Menu, BookOpen, Check } from "lucide-react";
import { Loader } from "@/components/ui/spinner";
import type { CandidateProfile } from "@/types/candidate";

interface HeaderProps {
  formTitle?: string;
  formSubtitle?: string;
  onOpenMenu?: () => void;
  showMenu?: boolean;
  isAutoSaving?: boolean;
  lastSavedAt?: string | null;
  activeCandidate?: CandidateProfile | null;
  candidates?: CandidateProfile[];
  onSelectCandidate?: (id: string) => void;
  isMultiCandidate?: boolean;
  /** True when the form is running outside a journey (standalone route). */
  isStandalone?: boolean;
  /** True when rendered inside an embedded container (e.g. journey step panel). */
  isEmbedded?: boolean;
  /** Called when the user clicks the close / back button in embedded mode. */
  onClose?: () => void;
  /** Hide the journey "Back" link when true */
  hideBack?: boolean;
  /** Hide the candidate switcher pill when true */
  hideCandidateSwitcher?: boolean;
  /** Active per-applicant label shown in the header (e.g. F-4 DS-260) */
  applicantLabel?: string | null;
}

export function Header({
  formTitle,
  formSubtitle,
  onOpenMenu,
  showMenu,
  isAutoSaving,
  lastSavedAt,
  isStandalone = false,
  applicantLabel = null,
}: HeaderProps) {
  return (
    <div
      className="sticky top-0 backdrop-blur-xl border-b z-40 bg-surface-raised/90 w-full"
      style={{ borderColor: "rgba(13, 115, 119, 0.12)" }}
    >
      <div className="w-full px-4 py-3 sm:px-6 md:px-8">
        <div className="flex w-full items-center justify-between gap-3">
          {/* Left: Form Info — aligned to the extreme left */}
          <div className="flex min-w-0 items-center gap-3">
            {/* Hamburger (mobile only) */}
            {showMenu && (
              <button
                onClick={onOpenMenu}
                className="lg:hidden p-2 rounded-lg hover:bg-rahvana-primary-pale text-brand-text transition shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}

            {/* Teal icon badge */}
            <div
              className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-xl shrink-0"
              style={{ background: "linear-gradient(135deg, var(--rahvana-primary) 0%, var(--rahvana-primary-light) 100%)" }}
            >
              <BookOpen className="h-4 w-4 text-white" />
            </div>

            {/* Form title + subtitle */}
            <div className="min-w-0 text-left">
              <h1 className="text-sm sm:text-base font-bold text-strong truncate">
                {formTitle || "Form"}
              </h1>
              {formSubtitle && (
                <p className="text-[11px] sm:text-xs text-subtle truncate hidden sm:block">
                  {formSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right: Active applicant badge + standalone save status */}
          {(applicantLabel || (isStandalone && (isAutoSaving || lastSavedAt))) && (
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              {applicantLabel && (
                <div className="inline-flex max-w-[260px] items-center gap-2 rounded-lg border border-info/30 bg-info-soft px-3 py-1.5 text-xs text-info sm:max-w-none">
                  <span className="truncate">
                    Filling for:{" "}
                    <strong className="font-semibold text-strong">{applicantLabel}</strong>
                  </span>
                </div>
              )}

              {isStandalone && (isAutoSaving || lastSavedAt) && (
                <>
                  {isAutoSaving ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-raised px-3 py-1.5 text-sm font-medium text-default shadow-sm">
                      <Loader size="sm" />
                      <span>Saving...</span>
                    </div>
                  ) : lastSavedAt ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-1.5 text-sm font-semibold text-success shadow-sm">
                      <Check className="h-4 w-4 text-success" />
                      <span>Saved</span>
                      <span className="text-xs font-normal text-success opacity-80">
                        {formatRelativeTime(lastSavedAt)}
                      </span>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatRelativeTime(iso?: string | null) {
  if (!iso) return "";
  try {
    const then = new Date(iso).getTime();
    const now = Date.now();
    const diff = Math.max(0, Math.floor((now - then) / 1000));
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  } catch {
    return "";
  }
}
