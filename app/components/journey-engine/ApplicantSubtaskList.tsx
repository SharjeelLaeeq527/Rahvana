"use client";

import React from "react";
import { Check, Clock, AlertTriangle } from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import type { ApplicantStepState, JourneyApplicant } from "@/types/applicant";
import type { RoadmapStepV3 } from "./types";
import {
  getApplicantAvatarPalette,
  getApplicantInitials,
  getApplicantsForStep,
  getApplicantsMissingDobForStep,
  getApplicantStepState,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";

interface ApplicantSubtaskListProps {
  step: RoadmapStepV3;
  applicants: JourneyApplicant[];
  progress: Record<string, ApplicantStepState> | undefined;
  selectedApplicantId?: string | null;
  onSelectApplicant?: (applicantId: string) => void;
  /** Chapter list: compact summary rows. Step view: full rows. */
  compact?: boolean;
}

/**
 * F-4 per-applicant sub-tasks of one parent step: "done of counted" plus one row
 * per matching person. Rows are 44px touch targets and wrap at 390px.
 */
export function ApplicantSubtaskList({
  step,
  applicants,
  progress,
  selectedApplicantId,
  onSelectApplicant,
  compact = false,
}: ApplicantSubtaskListProps) {
  const { t } = useLanguage();
  const people = getApplicantsForStep(step, applicants);
  const missingDob = getApplicantsMissingDobForStep(step, applicants);
  const summary = getStepApplicantProgress(step, { applicants: progress }, applicants);

  if (people.length === 0 && missingDob.length === 0) return null;

  const nameOf = (id?: string) => applicants.find((a) => a.id === id)?.fullName || "";

  return (
    <div className="mt-2 w-full" onClick={(e) => e.stopPropagation()}>
      <div className="mb-1.5 text-[11px] font-bold text-slate-500">
        {t("journeyApplicants.progress", { done: summary.done, counted: summary.counted })}
      </div>

      <ul className="flex flex-col gap-1.5">
        {people.map((person, index) => {
          const state = getApplicantStepState(progress, person.id);
          const joiningLater =
            person.status === "joining_later" || state.status === "joining_later";
          const isDone = !joiningLater && state.status === "done";
          const isSelected = selectedApplicantId === person.id;
          const relationLabel = t(`journeyApplicants.relation.${person.relation}`);
          const palette = getApplicantAvatarPalette(index);
          const initials = getApplicantInitials(person.fullName, person.relation);

          return (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => onSelectApplicant?.(person.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
                aria-pressed={isSelected}
              >
                <span className="relative flex shrink-0">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-extrabold tracking-tight ${palette.light}`}
                  >
                    {initials}
                  </span>
                  {(isDone || joiningLater) && (
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white text-white ${
                        isDone ? "bg-emerald-600" : "bg-amber-500"
                      }`}
                    >
                      {isDone ? <Check size={9} strokeWidth={3} /> : <Clock size={9} />}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-slate-800">
                    {person.fullName || relationLabel}
                  </span>
                  <span className="block text-[11px] font-semibold text-slate-500">
                    {relationLabel}
                    {!compact && person.formsFilledBy && person.formsFilledBy !== person.id && (
                      <>
                        {" | "}
                        {t("journeyApplicants.formsFilledBy", {
                          name:
                            nameOf(person.formsFilledBy) ||
                            t("journeyApplicants.relation.Principal"),
                        })}
                      </>
                    )}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                    isDone
                      ? "bg-emerald-50 text-emerald-700"
                      : joiningLater
                        ? "bg-amber-50 text-amber-700"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {isDone
                    ? t("journeyApplicants.statusDone")
                    : joiningLater
                      ? t("journeyApplicants.statusJoiningLater")
                      : t("journeyApplicants.statusTodo")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {missingDob.map((person) => (
        <p
          key={`dob-${person.id}`}
          className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-amber-700"
        >
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          {t("journeyApplicants.missingDob", { name: person.fullName })}
        </p>
      ))}
    </div>
  );
}
