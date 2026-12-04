"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, FileCheck } from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import type { ApplicantStepStatus, JourneyApplicant } from "@/types/applicant";

export interface Ds260ConfirmationRecord {
  confirmationNumber?: string;
  submittedDate?: string;
  assistedBy?: string;
  updatedAt?: string;
}

interface Ds260ApplicantTrackerProps {
  currentStep: RoadmapStepV3;
  state: WizardState;
  actions: {
    updateMetadata: (data: Record<string, unknown>) => void | Promise<void>;
    setApplicantStepStatus?: (
      stepKey: string,
      applicantId: string,
      status: ApplicantStepStatus
    ) => Promise<{ parentStatus: string } | null>;
  };
  applicant: JourneyApplicant;
  visibleApplicants: JourneyApplicant[];
  onSelectApplicant?: (applicantId: string) => void;
  guard?: () => boolean;
}

export const Ds260ApplicantTracker: React.FC<Ds260ApplicantTrackerProps> = ({
  currentStep,
  state,
  actions,
  applicant,
  visibleApplicants,
  onSelectApplicant,
  guard,
}) => {
  const stepKey = currentStep.step_key;
  const md = (state?.metadata || {}) as Record<string, unknown>;
  const applicantsObj = useMemo(
    () =>
      md.applicants && typeof md.applicants === "object"
        ? (md.applicants as Record<string, Record<string, unknown>>)
        : {},
    [md.applicants]
  );

  const savedConf = (md.ds260Confirmation ||
    applicantsObj[applicant.id]?.ds260Confirmation ||
    {}) as Ds260ConfirmationRecord;

  const [confirmationNumber, setConfirmationNumber] = useState(
    savedConf.confirmationNumber || ""
  );
  const [submittedDate, setSubmittedDate] = useState(savedConf.submittedDate || "");
  const [assistedBy, setAssistedBy] = useState(savedConf.assistedBy || "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const rec = (md.ds260Confirmation ||
      applicantsObj[applicant.id]?.ds260Confirmation ||
      {}) as Ds260ConfirmationRecord;
    setConfirmationNumber(rec.confirmationNumber || "");
    setSubmittedDate(rec.submittedDate || "");
    setAssistedBy(rec.assistedBy || "");
    setSavedMsg(null);
  }, [applicant.id, md.ds260Confirmation, applicantsObj]);

  const currentSubStatus =
    applicant.status === "joining_later" ||
    state.applicantProgressByStep?.[stepKey]?.[applicant.id]?.status === "joining_later"
      ? "joining_later"
      : state.applicantProgressByStep?.[stepKey]?.[applicant.id]?.status === "done"
        ? "done"
        : "todo";

  const nextApplicant = useMemo(() => {
    const idx = visibleApplicants.findIndex((a) => a.id === applicant.id);
    if (idx === -1 || visibleApplicants.length <= 1) return null;
    const stepMeta = state.applicantProgressByStep?.[stepKey] || {};
    const remaining = visibleApplicants.find(
      (a, i) =>
        i !== idx &&
        a.status !== "joining_later" &&
        stepMeta[a.id]?.status !== "joining_later" &&
        stepMeta[a.id]?.status !== "done"
    );
    return remaining || visibleApplicants[(idx + 1) % visibleApplicants.length];
  }, [visibleApplicants, applicant.id, state.applicantProgressByStep, stepKey]);

  const handleSave = async (markDone: boolean) => {
    if (guard && !guard()) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const confirmationPayload = {
        confirmationNumber: confirmationNumber.trim().toUpperCase() || undefined,
        submittedDate: submittedDate || undefined,
        assistedBy: assistedBy.trim() || undefined,
        updatedAt: new Date().toISOString(),
      };

      await actions.updateMetadata({
        ds260Confirmation: confirmationPayload,
        ...(confirmationPayload.confirmationNumber
          ? { ds260ConfirmationNumber: confirmationPayload.confirmationNumber }
          : {}),
        ...(confirmationPayload.submittedDate
          ? { ds260SubmittedAt: confirmationPayload.submittedDate }
          : {}),
      });

      if (markDone && actions.setApplicantStepStatus) {
        await actions.setApplicantStepStatus(stepKey, applicant.id, "done");
      }

      setSavedMsg(
        markDone
          ? `DS-260 saved and marked done for ${applicant.fullName || applicant.relation}.`
          : `DS-260 confirmation details saved for ${applicant.fullName || applicant.relation}.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleJoiningLater = async () => {
    if (guard && !guard()) return;
    if (!actions.setApplicantStepStatus) return;
    setSaving(true);
    try {
      await actions.setApplicantStepStatus(
        stepKey,
        applicant.id,
        currentSubStatus === "joining_later" ? "todo" : "joining_later"
      );
      setSavedMsg(
        currentSubStatus === "joining_later"
          ? `${applicant.fullName || applicant.relation} marked as accompanying.`
          : `${applicant.fullName || applicant.relation} marked as joining later.`
      );
    } finally {
      setSaving(false);
    }
  };

  const todayMax = new Date().toISOString().split("T")[0];

  return (
    <div className="mb-6 rounded-[14px] border-[1.5px] border-[#d0e4f7] bg-white p-5 shadow-[0_4px_20px_rgba(12,27,51,0.06)]">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[#d0e4f7] bg-[#e8f1fb]">
          <FileCheck size={17} className="text-[#2f6fd4]" />
        </div>
        <div>
          <h3 className="text-[14px] font-bold text-[#0c1b33]">
            DS-260 Submission Record for {applicant.fullName || applicant.relation} ({applicant.relation})
          </h3>
          <p className="text-[12px] text-[#6b8097]">
            Save the CEAC confirmation number after submitting this applicant&apos;s DS-260.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase">
            DS-260 Confirmation #
          </span>
          <input
            type="text"
            value={confirmationNumber}
            onChange={(e) => setConfirmationNumber(e.target.value)}
            placeholder="e.g. AA00B1C2D3"
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 font-mono text-[13px] text-[#0c1b33] uppercase outline-none focus:border-[#3b7dd8]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase">
            Submission Date
          </span>
          <input
            type="date"
            value={submittedDate}
            max={todayMax}
            onChange={(e) => setSubmittedDate(e.target.value)}
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13px] text-[#0c1b33] outline-none focus:border-[#3b7dd8]"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase">
            Completed / Assisted By
          </span>
          <input
            type="text"
            value={assistedBy}
            onChange={(e) => setAssistedBy(e.target.value)}
            placeholder={applicant.relation === "Child" ? "e.g. Parent / Petitioner" : "Self or Petitioner"}
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13px] text-[#0c1b33] outline-none focus:border-[#3b7dd8]"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          {applicant.relation !== "Principal" && (
            <button
              type="button"
              onClick={handleJoiningLater}
              disabled={saving}
              className="rounded-[10px] border border-[#d0e4f7] bg-[#fafcff] px-3.5 py-2 text-[12.5px] font-semibold text-[#3a4f63] hover:bg-[#eef4ff]"
            >
              {currentSubStatus === "joining_later"
                ? "Mark Accompanying"
                : `${applicant.fullName || applicant.relation} will join later`}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            className="rounded-[10px] border border-[#d0e4f7] bg-white px-4 py-2 text-[13px] font-semibold text-[#0c1b33] hover:bg-[#f4f7fb]"
          >
            Save Record
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            className="rounded-[10px] bg-[var(--rv-ch2,#520a50)] px-4 py-2 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : currentSubStatus === "done"
                ? "Update & Keep Done"
                : `Mark ${applicant.fullName || applicant.relation} Done`}
          </button>
          {nextApplicant && onSelectApplicant && (
            <button
              type="button"
              onClick={() => onSelectApplicant(nextApplicant.id)}
              className="inline-flex items-center gap-1 rounded-[10px] border border-[#2f6fd4] bg-[#e8f1fb] px-3.5 py-2 text-[13px] font-bold text-[#1d4ed8] hover:bg-[#dce9f9]"
            >
              <span>Next: {nextApplicant.fullName || nextApplicant.relation}</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {savedMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] bg-[#e8f5ef] px-3.5 py-2.5 text-[13px] font-medium text-[#15744f]">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
    </div>
  );
};
