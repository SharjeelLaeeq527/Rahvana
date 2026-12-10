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
      className="sticky top-0 z-40 w-full border-b bg-white/90 backdrop-blur-xl"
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
                className="shrink-0 rounded-lg p-2 text-[#0d7377] transition hover:bg-[#e8f6f6] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}

            {/* Teal icon badge */}
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl sm:h-9 sm:w-9"
              style={{ background: "linear-gradient(135deg, #0d7377 0%, #14a0a6 100%)" }}
            >
              <BookOpen className="h-4 w-4 text-white" />
            </div>

            {/* Form title + subtitle */}
            <div className="min-w-0 text-left">
              <h1 className="truncate text-sm font-bold text-gray-900 sm:text-base">
                {formTitle || "Form"}
              </h1>
              {formSubtitle && (
                <p className="hidden truncate text-[11px] text-gray-500 sm:block sm:text-xs">
                  {formSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Right: Active applicant badge + standalone save status */}
          {(applicantLabel || (isStandalone && (isAutoSaving || lastSavedAt))) && (
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              {applicantLabel && (
                <div className="inline-flex max-w-[260px] items-center gap-2 rounded-lg border border-[#d0e4f7] bg-[#f8fbff] px-3 py-1.5 text-xs text-[#2d4a6e] sm:max-w-none">
                  <span className="truncate">
                    Filling for:{" "}
                    <strong className="font-semibold text-[#0c1b33]">{applicantLabel}</strong>
                  </span>
                </div>
              )}

              {isStandalone && (isAutoSaving || lastSavedAt) && (
                <>
                  {isAutoSaving ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm">
                      <Loader size="sm" />
                      <span>Saving...</span>
                    </div>
                  ) : lastSavedAt ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-800 shadow-sm">
                      <Check className="h-4 w-4 text-emerald-700" />
                      <span>Saved</span>
                      <span className="text-xs font-normal text-emerald-700 opacity-80">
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
