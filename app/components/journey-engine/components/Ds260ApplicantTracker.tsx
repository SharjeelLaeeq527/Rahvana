"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileCheck } from "lucide-react";
import { ApplicantStepActions } from "../ApplicantStepActions";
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
  const [pendingAction, setPendingAction] = useState<"save" | "complete" | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const prevApplicantIdRef = useRef<string>(applicant.id);
  const isDirtyRef = useRef<boolean>(false);

  useEffect(() => {
    const switchedApplicant = prevApplicantIdRef.current !== applicant.id;
    if (switchedApplicant) {
      prevApplicantIdRef.current = applicant.id;
      isDirtyRef.current = false;
      setSavedMsg(null);
      setErrorMsg(null);
    }
    if (!switchedApplicant && isDirtyRef.current) {
      return;
    }
    const rec = (md.ds260Confirmation ||
      applicantsObj[applicant.id]?.ds260Confirmation ||
      {}) as Ds260ConfirmationRecord;
    setConfirmationNumber(rec.confirmationNumber || "");
    setSubmittedDate(rec.submittedDate || "");
    setAssistedBy(rec.assistedBy || "");
  }, [applicant.id, md.ds260Confirmation, applicantsObj]);

  const personName = applicant.fullName || applicant.relation;

  /** Saves the confirmation record; with markDone also marks this person done. */
  const handleSave = async (markDone: boolean): Promise<boolean> => {
    if (guard && !guard()) return false;
    setPendingAction(markDone ? "complete" : "save");
    setSavedMsg(null);
    setErrorMsg(null);
    isDirtyRef.current = true;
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
      isDirtyRef.current = false;

      if (markDone && actions.setApplicantStepStatus) {
        const res = await actions.setApplicantStepStatus(stepKey, applicant.id, "done");
        if (!res) {
          setErrorMsg(
            `DS-260 details saved, but ${personName} was not marked done. The message at the top of the screen says why.`
          );
          return false;
        }
      }

      setSavedMsg(
        markDone
          ? `DS-260 saved and ${personName} marked done.`
          : `DS-260 details saved for ${personName}.`
      );
      return true;
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? `Could not save the DS-260 details: ${err.message}`
          : "Could not save the DS-260 details. Please try again."
      );
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  const todayMax = new Date().toISOString().split("T")[0];

  return (
    <div className="mb-6 rounded-[14px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-card p-5 shadow-[0_4px_20px_rgba(12,27,51,0.06)] dark:shadow-none">
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[#d0e4f7] dark:border-blue-800/50 bg-[#e8f1fb] dark:bg-blue-950/40">
          <FileCheck size={17} className="text-[#2f6fd4] dark:text-blue-400" />
        </div>
        <div>
          <h3 className="text-[14px] font-bold text-[#0c1b33] dark:text-foreground">
            DS-260 Submission Record for {personName}
          </h3>
          <p className="text-[12px] text-[#6b8097] dark:text-muted-foreground">
            Save the CEAC confirmation number after submitting this applicant&apos;s DS-260.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
            DS-260 Confirmation #
          </span>
          <input
            type="text"
            value={confirmationNumber}
            onChange={(e) => {
              isDirtyRef.current = true;
              setConfirmationNumber(e.target.value);
            }}
            placeholder="e.g. AA00B1C2D3"
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 font-mono text-[13px] text-[#0c1b33] dark:text-foreground uppercase outline-none focus:border-[#3b7dd8] dark:focus:border-blue-500"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
            Submission Date
          </span>
          <input
            type="date"
            value={submittedDate}
            max={todayMax}
            onChange={(e) => {
              isDirtyRef.current = true;
              setSubmittedDate(e.target.value);
            }}
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 text-[13px] text-[#0c1b33] dark:text-foreground outline-none focus:border-[#3b7dd8] dark:focus:border-blue-500"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
            Completed / Assisted By
          </span>
          <input
            type="text"
            value={assistedBy}
            onChange={(e) => {
              isDirtyRef.current = true;
              setAssistedBy(e.target.value);
            }}
            placeholder={applicant.relation === "Child" ? "e.g. Parent / Petitioner" : "Self or Petitioner"}
            className="min-h-[40px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 text-[13px] text-[#0c1b33] dark:text-foreground outline-none focus:border-[#3b7dd8] dark:focus:border-blue-500"
          />
        </label>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={() => handleSave(false)}
          disabled={pendingAction !== null}
          className="rounded-[10px] border border-[#d0e4f7] dark:border-border bg-white dark:bg-muted px-4 py-2 text-[13px] font-semibold text-[#0c1b33] dark:text-foreground hover:bg-[#f4f7fb] dark:hover:bg-muted/80 disabled:opacity-50"
        >
          {pendingAction === "save" ? "Saving..." : "Save details"}
        </button>
      </div>

      <ApplicantStepActions
        step={currentStep}
        applicant={applicant}
        applicants={visibleApplicants}
        progress={state.applicantProgressByStep?.[stepKey]}
        onSelectApplicant={onSelectApplicant}
        onMarkDone={() => handleSave(true)}
        onReopen={async () => {
          if (!actions.setApplicantStepStatus) return false;
          return !!(await actions.setApplicantStepStatus(stepKey, applicant.id, "todo"));
        }}
        hint={!confirmationNumber.trim() ? "Tip: add the confirmation number first." : undefined}
      />

      {errorMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-red-200 dark:border-rose-800/50 bg-red-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-[13px] font-medium text-red-700 dark:text-rose-200">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedMsg && (
        <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] dark:border-emerald-800/50 bg-[#e8f5ef] dark:bg-emerald-950/35 px-3.5 py-2.5 text-[13px] font-medium text-[#15744f] dark:text-emerald-300">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
    </div>
  );
};
