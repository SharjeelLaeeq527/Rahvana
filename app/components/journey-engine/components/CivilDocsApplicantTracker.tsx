"use client";

import React, { useMemo } from "react";
import { FileCheck2 } from "lucide-react";
import { ApplicantStepActions } from "../ApplicantStepActions";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import type { ApplicantStepStatus, JourneyApplicant } from "@/types/applicant";
import {
  calculateUtcAge,
  getApplicantStepState,
} from "@/app/components/journey-engine/journeyHelpers";

interface CivilDocsApplicantTrackerProps {
  currentStep: RoadmapStepV3;
  state: WizardState;
  actions: {
    setApplicantStepStatus?: (
      stepKey: string,
      applicantId: string,
      status: ApplicantStepStatus
    ) => Promise<{ parentStatus: string } | null>;
  };
  applicant: JourneyApplicant;
  visibleApplicants: JourneyApplicant[];
  /** Full active roster; next-person lookups need it. Defaults to visibleApplicants. */
  allApplicants?: JourneyApplicant[];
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
  allApplicants,
  requiredCount,
  preparedRequiredCount,
  onSelectApplicant,
  guard,
}) => {
  const stepKey = currentStep.step_key;

  const applicantName = applicant.fullName || applicant.relation;
  const ageYears = calculateUtcAge(applicant.dateOfBirth);

  const stepStatus = getApplicantStepState(
    state.applicantProgressByStep?.[stepKey],
    applicant.id
  ).status;
  const currentSubStatus =
    applicant.status === "joining_later" || stepStatus === "joining_later"
      ? "joining_later"
      : stepStatus;

  const roleHint = useMemo(() => {
    if (applicant.relation === "Principal") {
      return "Includes both siblings' birth certificates to establish a qualifying common parent.";
    }
    if (applicant.relation === "Spouse") {
      return "Includes Nikah Nama and NADRA Marriage Registration Certificate plus prior-marriage termination proof if applicable.";
    }
    if (ageYears !== null && ageYears < 16) {
      return "Under 16: no police certificate is needed for this child.";
    }
    return "Age 16 or older: a police certificate is needed for this child.";
  }, [applicant.relation, ageYears]);

  const setSubStatus = async (status: ApplicantStepStatus): Promise<boolean> => {
    if (status === "done" && guard && !guard()) return false;
    if (!actions.setApplicantStepStatus) return false;
    return !!(await actions.setApplicantStepStatus(stepKey, applicant.id, status));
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
              {applicant.relation === "Principal" ? "Sibling" : applicant.relation}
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
                ? "Done"
                : currentSubStatus === "joining_later"
                  ? "Joining later"
                  : "To do"}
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

      <ApplicantStepActions
        step={currentStep}
        applicant={applicant}
        applicants={allApplicants ?? visibleApplicants}
        progress={state.applicantProgressByStep?.[stepKey]}
        onSelectApplicant={onSelectApplicant}
        onMarkDone={() => setSubStatus("done")}
        onReopen={() => setSubStatus("todo")}
        hint={
          requiredCount > 0 && preparedRequiredCount < requiredCount
            ? `${requiredCount - preparedRequiredCount} required document${
                requiredCount - preparedRequiredCount === 1 ? "" : "s"
              } not marked ready yet.`
            : undefined
        }
      />
    </div>
  );
};
