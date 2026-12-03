"use client";

import React from "react";
import { CheckCircle2, Circle, Clock } from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import type { ApplicantStepState, JourneyApplicant } from "@/types/applicant";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import {
  getApplicantStepState,
  getApplicantsForStep,
  getApplicantsMissingDobForStep,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";

interface ApplicantSubtaskListProps {
  step: RoadmapStepV3;
  applicants: JourneyApplicant[];
  progress?: Record<string, ApplicantStepState>;
  selectedApplicantId?: string | null;
  compact?: boolean;
  onSelectApplicant: (applicantId: string) => void;
}

export const ApplicantSubtaskList: React.FC<ApplicantSubtaskListProps> = ({
  step,
  applicants,
  progress,
  selectedApplicantId = null,
  compact = false,
  onSelectApplicant,
}) => {
  const { t } = useLanguage();
  const recipients = getApplicantsForStep(step, applicants);
  const missingDob = getApplicantsMissingDobForStep(step, applicants);
  const summary = getStepApplicantProgress(step, { applicants: progress }, applicants);

  if (recipients.length === 0 && missingDob.length === 0) {
    return null;
  }

  return (
    <div className={compact ? "mt-2 space-y-1.5" : "mt-2.5 space-y-2"}>
      {recipients.length > 0 && (
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
          <span>
            {t("journeyApplicants.progress", {
              done: summary.done,
              counted: summary.counted,
            })}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {recipients.map((person) => {
          const entry = getApplicantStepState(progress, person.id);
          const effectiveStatus =
            person.status === "joining_later" ? "joining_later" : entry.status;
          const isSelected = selectedApplicantId === person.id;
          const displayName = person.fullName || t(`journeyApplicants.relation.${person.relation}`);

          return (
            <button
              key={person.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectApplicant(person.id);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition-all ${
                isSelected
                  ? "border-[#520a50] bg-[#520a50] text-white shadow-xs"
                  : effectiveStatus === "done"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : effectiveStatus === "joining_later"
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              {effectiveStatus === "done" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : effectiveStatus === "joining_later" ? (
                <Clock className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{displayName}</span>
              {!compact && (
                <span className="text-[10.5px] opacity-80">
                  (
                  {effectiveStatus === "done"
                    ? t("journeyApplicants.statusDone")
                    : effectiveStatus === "joining_later"
                      ? t("journeyApplicants.statusJoiningLater")
                      : t("journeyApplicants.statusTodo")}
                  )
                </span>
              )}
            </button>
          );
        })}
      </div>

      {missingDob.length > 0 && (
        <div className="space-y-1">
          {missingDob.map((person) => (
            <p key={`dob-warn-${person.id}`} className="text-[11px] font-medium text-amber-700">
              {t("journeyApplicants.missingDob", {
                name: person.fullName || t(`journeyApplicants.relation.${person.relation}`),
              })}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};
