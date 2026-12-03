"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, FileCheck2 } from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import type { ApplicantStepStatusValue, JourneyApplicant } from "@/types/applicant";
import { computeAgeYears } from "@/app/components/journey-engine/journeyHelpers";

interface CivilDocsApplicantTrackerProps {
  currentStep: RoadmapStepV3;
  state: WizardState;
  actions: {
    setApplicantStepStatus?: (
      stepKey: string,
      applicantId: string,
      status: ApplicantStepStatusValue,
      step?: RoadmapStepV3,
      applicants?: JourneyApplicant[]
    ) => Promise<void>;
  };
  applicant: JourneyApplicant;
  visibleApplicants: JourneyApplicant[];
  requiredCount: number;
  preparedRequiredCount: number;
  onSelectApplicant?: (applicantId: string) => void;
  guard?: () => boolean;
}

export const CivilDocsApplicantTracker: React.FC<CivilDocsApplicantTrackerProps> = ({
  currentStep,
  state,
  actions,
  applicant,
  visibleApplicants,
  requiredCount,
  preparedRequiredCount,
  onSelectApplicant,
  guard,
}) => {
  const stepKey = currentStep.step_key;
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const applicantName = applicant.fullName || applicant.relation;
  const ageYears = computeAgeYears(applicant.dateOfBirth);

  const currentSubStatus =
    applicant.status === "joining_later" ||
    state.stepMetadata?.[stepKey]?.applicants?.[applicant.id]?.status === "joining_later"
      ? "joining_later"
      : state.stepMetadata?.[stepKey]?.applicants?.[applicant.id]?.status === "done"
        ? "done"
        : "todo";

  const nextApplicant = useMemo(() => {
    const idx = visibleApplicants.findIndex((a) => a.id === applicant.id);
    if (idx === -1 || visibleApplicants.length <= 1) return null;
    const stepMeta = state.stepMetadata?.[stepKey]?.applicants || {};
    const remaining = visibleApplicants.find(
      (a, i) =>
        i !== idx &&
        a.status !== "joining_later" &&
        stepMeta[a.id]?.status !== "joining_later" &&
        stepMeta[a.id]?.status !== "done"
    );
    return remaining || visibleApplicants[(idx + 1) % visibleApplicants.length];
  }, [visibleApplicants, applicant.id, state.stepMetadata, stepKey]);

  const roleHint = useMemo(() => {
    if (applicant.relation === "Principal") {
      return "Includes both siblings' birth certificates to establish a qualifying common parent.";
    }
    if (applicant.relation === "Spouse") {
      return "Includes Nikah Nama and NADRA Marriage Registration Certificate plus prior-marriage termination proof if applicable.";
    }
    if (ageYears !== null && ageYears < 16) {
      return "Under age 16: Police Character Certificate is not required for this derivative child.";
    }
    return "Required for unmarried derivative child under 21 (Police Certificate applies at age 16+).";
  }, [applicant.relation, ageYears]);

  const handleSetSubStatus = async (status: ApplicantStepStatusValue) => {
    if (guard && !guard()) return;
    if (!actions.setApplicantStepStatus) return;
    setUpdatingStatus(true);
    try {
      await actions.setApplicantStepStatus(
        stepKey,
        applicant.id,
        status,
        currentStep,
        visibleApplicants
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="mb-4 rounded-[14px] border border-[#d0e4f7] bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#1c2b3a]">
              <FileCheck2 className="h-4 w-4 text-[#520a50]" />
              Civil Documents for {applicantName}
            </span>
            <span className="rounded-full border border-[#d0e4f7] bg-[#f8fbff] px-2 py-0.5 text-[11px] font-semibold text-[#2d4a6e]">
              {applicant.relation}
              {ageYears !== null ? `, Age ${ageYears}` : ""}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                currentSubStatus === "done"
                  ? "bg-[#e8f5ef] text-[#15744f]"
                  : currentSubStatus === "joining_later"
                    ? "bg-[#fff7ed] text-[#b45309]"
                    : "bg-[#f3f0fb] text-[#520a50]"
              }`}
            >
              {currentSubStatus === "done"
                ? "Prepared"
                : currentSubStatus === "joining_later"
                  ? "Follow-to-Join Later"
                  : "In Progress"}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-[#55697e]">{roleHint}</p>
        </div>

        <div className="rounded-lg border border-[#e3edf7] bg-[#f8fbff] px-3 py-1.5 text-right">
          <div className="text-[11px] font-semibold text-[#6b8097] uppercase">Required Ready</div>
          <div className="text-[13px] font-bold text-[#1c2b3a]">
            {preparedRequiredCount} / {requiredCount}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef3fa] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={updatingStatus || currentSubStatus === "joining_later"}
            onClick={() => handleSetSubStatus(currentSubStatus === "done" ? "todo" : "done")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
              currentSubStatus === "done"
                ? "border border-[#a8d9be] bg-[#e8f5ef] text-[#15744f] hover:bg-[#daf0e4]"
                : "bg-[#520a50] text-white hover:bg-[#3f073e]"
            } disabled:opacity-50`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {currentSubStatus === "done"
              ? `${applicantName} Docs Done (Click to reopen)`
              : `Mark ${applicantName} Docs Done`}
          </button>

          {applicant.relation !== "Principal" && (
            <button
              type="button"
              disabled={updatingStatus}
              onClick={() =>
                handleSetSubStatus(currentSubStatus === "joining_later" ? "todo" : "joining_later")
              }
              className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-all ${
                currentSubStatus === "joining_later"
                  ? "border-[#fed7aa] bg-[#fff7ed] text-[#b45309]"
                  : "border-[#d0e4f7] bg-white text-[#55697e] hover:bg-[#f8fbff]"
              }`}
            >
              {currentSubStatus === "joining_later" ? "Undo Follow-to-Join" : "Will Join Later"}
            </button>
          )}
        </div>

        {nextApplicant && nextApplicant.id !== applicant.id && onSelectApplicant && (
          <button
            type="button"
            onClick={() => onSelectApplicant(nextApplicant.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d0e4f7] bg-[#f8fbff] px-3 py-1.5 text-[12px] font-semibold text-[#1c2b3a] hover:bg-[#eef4ff]"
          >
            <span>Next: {nextApplicant.fullName || nextApplicant.relation}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
