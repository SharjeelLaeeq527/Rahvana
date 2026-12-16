"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import { ApplicantStepActions } from "../ApplicantStepActions";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import { calculateF4Cspa, type F4CspaInput, type F4CspaStatus } from "@/lib/tools/cspa/f4Cspa";
import { formatAge, formatDate } from "@/lib/tools/cspa/ageOut";
import type { ApplicantStepStatus, JourneyApplicant } from "@/types/applicant";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import FieldLabel from "../../shared/FieldLabel";

const MARITAL_STATUS_OPTIONS = [
  { value: "never_married", label: "Never married (unmarried)" },
  { value: "married", label: "Married (ineligible as derivative)" },
  { value: "previously_married", label: "Previously married (divorced/widowed)" },
];

export interface F4CspaWatchRecord {
  input: F4CspaInput;
  status: F4CspaStatus;
  effectiveAgeOutDate: string | null;
  soughtToAcquireDeadline: string | null;
  updatedAt: string;
}

interface CspaWatchToolProps {
  tool: {
    eyebrow?: string;
    rules_list?: string[];
  };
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

const STATUS_BADGE: Record<F4CspaStatus, { label: string; cls: string }> = {
  protected: {
    label: "CSPA Protected",
    cls: "border-[#a8d9be] bg-[#e8f5ef] text-[#15744f] dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  pending_dates: {
    label: "Monitoring While Waiting",
    cls: "border-[#d0e4f7] bg-[#e8f1fb] text-[#2d4a6e] dark:border-blue-800/50 dark:bg-blue-950/40 dark:text-blue-200",
  },
  at_risk: {
    label: "Action / Watch Needed",
    cls: "border-[#f0d98a] bg-[#fef8e8] text-[#8a6200] dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300",
  },
  aged_out: {
    label: "Aged Out (21+)",
    cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-300",
  },
  not_a_child: {
    label: "Ineligible (Married)",
    cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-300",
  },
  needs_review: {
    label: "Legal Review Recommended",
    cls: "border-[#f0d98a] bg-[#fef8e8] text-[#8a6200] dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300",
  },
  invalid: {
    label: "Check Dates",
    cls: "border-border bg-muted text-muted-foreground",
  },
};

export const CspaWatchTool: React.FC<CspaWatchToolProps> = ({
  tool,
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
  const approvalDetails =
    md.approvalDetails && typeof md.approvalDetails === "object"
      ? (md.approvalDetails as Record<string, unknown>)
      : undefined;

  const applicantsObj = useMemo(
    () =>
      md.applicants && typeof md.applicants === "object"
        ? (md.applicants as Record<string, Record<string, unknown>>)
        : {},
    [md.applicants]
  );

  const savedRecord = (md.cspaWatch || applicantsObj[applicant.id]?.cspaWatch) as
    F4CspaWatchRecord | undefined;

  const defaultPriorityDate = String(
    md.priorityDate ||
      md.uscis_priority_date ||
      approvalDetails?.priorityDate ||
      md.priority_date ||
      ""
  );
  const defaultApprovalDate = String(md.approvalDate || approvalDetails?.approvalDate || "");

  const [dob, setDob] = useState(savedRecord?.input?.dateOfBirth || applicant.dateOfBirth || "");
  const [maritalStatus, setMaritalStatus] = useState<F4CspaInput["maritalStatus"]>(
    savedRecord?.input?.maritalStatus || (applicant.isMarried ? "married" : "never_married")
  );
  const [priorityDate, setPriorityDate] = useState(
    savedRecord?.input?.priorityDate || defaultPriorityDate
  );
  const [i130ApprovalDate, setI130ApprovalDate] = useState(
    savedRecord?.input?.i130ApprovalDate || defaultApprovalDate
  );
  const [visaAvailableDate, setVisaAvailableDate] = useState(
    savedRecord?.input?.visaAvailableDate || ""
  );
  const [soughtToAcquireDate, setSoughtToAcquireDate] = useState(
    savedRecord?.input?.soughtToAcquireDate || ""
  );
  const [pendingAction, setPendingAction] = useState<"save" | "complete" | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const prevApplicantIdRef = React.useRef<string>(applicant.id);
  const isDirtyRef = React.useRef<boolean>(false);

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
    const rec = (md.cspaWatch || applicantsObj[applicant.id]?.cspaWatch) as
      F4CspaWatchRecord | undefined;
    setDob(rec?.input?.dateOfBirth || applicant.dateOfBirth || "");
    setMaritalStatus(
      rec?.input?.maritalStatus || (applicant.isMarried ? "married" : "never_married")
    );
    setPriorityDate(rec?.input?.priorityDate || defaultPriorityDate);
    setI130ApprovalDate(rec?.input?.i130ApprovalDate || defaultApprovalDate);
    setVisaAvailableDate(rec?.input?.visaAvailableDate || "");
    setSoughtToAcquireDate(rec?.input?.soughtToAcquireDate || "");
  }, [
    applicant.id,
    applicant.dateOfBirth,
    applicant.isMarried,
    md.cspaWatch,
    applicantsObj,
    defaultPriorityDate,
    defaultApprovalDate,
  ]);

  const result = useMemo(
    () =>
      calculateF4Cspa({
        dateOfBirth: dob,
        maritalStatus,
        priorityDate: priorityDate || null,
        i130ApprovalDate: i130ApprovalDate || null,
        visaAvailableDate: visaAvailableDate || null,
        soughtToAcquireDate: soughtToAcquireDate || null,
      }),
    [dob, maritalStatus, priorityDate, i130ApprovalDate, visaAvailableDate, soughtToAcquireDate]
  );

  const childName = applicant.fullName || "this child";

  /** Saves the check; with markDone also marks this child done. */
  const handleSave = async (markDone: boolean): Promise<boolean> => {
    if (markDone && !dob) {
      setErrorMsg(`Add ${childName}'s date of birth in Family Members before marking the check done.`);
      return false;
    }
    if (guard && !guard()) return false;
    setPendingAction(markDone ? "complete" : "save");
    setSavedMsg(null);
    setErrorMsg(null);
    isDirtyRef.current = true;
    try {
      const record: F4CspaWatchRecord = {
        input: {
          dateOfBirth: dob,
          maritalStatus,
          priorityDate: priorityDate || null,
          i130ApprovalDate: i130ApprovalDate || null,
          visaAvailableDate: visaAvailableDate || null,
          soughtToAcquireDate: soughtToAcquireDate || null,
        },
        status: result.status,
        effectiveAgeOutDate: result.effectiveAgeOutDate,
        soughtToAcquireDeadline: result.soughtToAcquireDeadline,
        updatedAt: new Date().toISOString(),
      };

      await actions.updateMetadata({ cspaWatch: record });
      isDirtyRef.current = false;

      if (markDone && actions.setApplicantStepStatus) {
        const res = await actions.setApplicantStepStatus(stepKey, applicant.id, "done");
        if (!res) {
          setErrorMsg(
            `Age check saved, but ${childName} was not marked done. The message at the top of the screen says why.`
          );
          return false;
        }
      }

      setSavedMsg(
        markDone ? `Age check saved and ${childName} marked done.` : `Age check saved for ${childName}.`
      );
      return true;
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? `Could not save the age check: ${err.message}`
          : "Could not save the age check. Please try again."
      );
      return false;
    } finally {
      setPendingAction(null);
    }
  };

  const badge = STATUS_BADGE[result.status];

  return (
    <div className="mt-4 flex flex-col gap-5">
      {/* Dark Chapter-2 Summary Card */}
      <div className="relative overflow-hidden rounded-[16px] border border-[var(--rv-ch2)]/40 bg-[var(--rv-ch2-module-bg)] p-6 shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--rv-ch2)] via-[#d99bc4] to-transparent opacity-80" />
        <div className="mb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
          {tool?.eyebrow || "F-4 Derivative Child Age Watch (CSPA)"}
        </div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[20px] font-bold text-white/95">
            <Clock size={18} className="shrink-0 text-[#e4a6cf]" />
            <span>{applicant.fullName || "Derivative Child"}</span>
          </div>
          <span className={`rounded-full border px-3 py-1 text-[11px] font-bold ${badge.cls}`}>
            {badge.label}
          </span>
        </div>
        <p className="mb-4 text-[13px] leading-[1.6] text-white/75">{result.body}</p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Current Age / 21st Birthday
            </div>
            <div className="mt-1 text-[13.5px] font-bold text-white">
              {result.ageToday ? formatAge(result.ageToday) : "Enter DOB"}
            </div>
            {result.twentyFirstBirthday && (
              <div className="mt-0.5 text-[11.5px] text-white/65">
                Turns 21: {formatDate(result.twentyFirstBirthday)}
              </div>
            )}
          </div>

          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              I-130 Pending Credit
            </div>
            <div className="mt-1 text-[13.5px] font-bold text-white">
              {result.pendingDuration
                ? `${result.pendingDuration.years}y ${result.pendingDuration.months}m ${result.pendingDuration.days}d`
                : "Needs filing & approval dates"}
            </div>
            {result.pendingDays !== null && (
              <div className="mt-0.5 text-[11.5px] text-white/65">
                {result.pendingDays} days subtracted
              </div>
            )}
          </div>

          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              CSPA Protected Until
            </div>
            <div className="mt-1 text-[13.5px] font-bold text-white">
              {result.effectiveAgeOutDate
                ? formatDate(result.effectiveAgeOutDate)
                : "Pending dates"}
            </div>
            {result.soughtToAcquireDeadline && (
              <div className="mt-0.5 text-[11.5px] text-white/65">
                1-yr seek deadline: {formatDate(result.soughtToAcquireDeadline)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inputs Card */}
      <div className="rounded-[16px] border-[1.5px] border-border bg-card p-5 shadow-[0_4px_24px_rgba(12,27,51,0.06)] sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <FieldLabel
              htmlFor="f4-cspa-dob"
              title="Child Date of Birth"
              className="text-[11px] leading-4 font-bold tracking-wider text-muted-foreground uppercase"
            />
            <input
              id="f4-cspa-dob"
              type="date"
              value={dob}
              onChange={(e) => {
                isDirtyRef.current = true;
                setDob(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground outline-none focus:border-[#3b7dd8]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f4-cspa-marital-status"
              className="text-[11px] leading-4 font-bold tracking-wider text-muted-foreground uppercase"
            >
              Child Marital Status
            </label>
            <CustomDropdown
              id="f4-cspa-marital-status"
              value={maritalStatus || "never_married"}
              onChange={(val) => {
                isDirtyRef.current = true;
                setMaritalStatus(val as F4CspaInput["maritalStatus"]);
              }}
              options={MARITAL_STATUS_OPTIONS}
              maxLabelWidth="max-w-full"
              triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-medium text-foreground shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              I-130 Priority / Filing Date
            </span>
            <input
              type="date"
              value={priorityDate}
              onChange={(e) => {
                isDirtyRef.current = true;
                setPriorityDate(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground outline-none focus:border-[#3b7dd8]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              I-130 Approval Date
            </span>
            <input
              type="date"
              value={i130ApprovalDate}
              onChange={(e) => {
                isDirtyRef.current = true;
                setI130ApprovalDate(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground outline-none focus:border-[#3b7dd8]"
            />
          </label>

          <label className="flex min-w-0 flex-col gap-1.5">
            <span
              title="Visa Availability Date (Optional) (Chart A Current)"
              className="truncate text-[11px] font-bold tracking-wider text-muted-foreground uppercase"
            >
              Visa Availability Date (Optional) (Chart A Current)
            </span>
            <input
              type="date"
              value={visaAvailableDate}
              onChange={(e) => {
                isDirtyRef.current = true;
                setVisaAvailableDate(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground outline-none focus:border-[#3b7dd8]"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              Date DS-260 / IV Fee Sought (Optional)
            </span>
            <input
              type="date"
              value={soughtToAcquireDate}
              onChange={(e) => {
                isDirtyRef.current = true;
                setSoughtToAcquireDate(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground outline-none focus:border-[#3b7dd8]"
            />
          </label>
        </div>

        {/* Formula Checks */}
        {result.checks.length > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {result.checks.map((c) => (
              <div
                key={c.id}
                className={`flex items-start gap-2 rounded-[10px] border p-3 text-[12.5px] ${
                  c.state === "problem"
                    ? "border-red-200 bg-red-50 text-red-700 dark:border-red-800/50 dark:bg-red-950/35 dark:text-red-300"
                    : c.state === "review"
                      ? "border-[#f0d98a] bg-[#fef8e8] text-[#8a6200] dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-300"
                      : c.state === "ok"
                        ? "border-[#a8d9be] bg-[#e8f5ef] text-[#15744f] dark:border-emerald-800/50 dark:bg-emerald-950/35 dark:text-emerald-300"
                        : "border-border bg-muted/40 text-muted-foreground"
                }`}
              >
                {c.state === "ok" ? (
                  <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                )}
                <span>{c.text}</span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={pendingAction !== null}
            className="rounded-[10px] border border-border bg-card px-4 py-2 text-[13px] font-semibold text-foreground hover:bg-muted disabled:opacity-50"
          >
            {pendingAction === "save" ? "Saving..." : "Save check"}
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
          hint={!dob ? "Add a date of birth in Family Members first." : undefined}
        />

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 dark:border-red-800/50 dark:bg-red-950/35 px-3.5 py-2.5 text-[13px] font-medium text-red-700 dark:text-red-300">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] bg-[#e8f5ef] dark:border-emerald-800/50 dark:bg-emerald-950/35 px-3.5 py-2.5 text-[13px] font-medium text-[#15744f] dark:text-emerald-300">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}
      </div>

      {tool?.rules_list && tool.rules_list.length > 0 && (
        <div className="rounded-[16px] border-[1.5px] border-border bg-card p-5">
          <div className="mb-2 text-[12px] font-bold tracking-wider text-muted-foreground uppercase">
            Key F-4 CSPA Rules
          </div>
          <ul className="flex flex-col gap-1.5">
            {tool.rules_list.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2 text-[13px] text-muted-foreground">
                <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-border" />
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
