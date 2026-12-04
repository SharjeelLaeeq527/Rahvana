"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, FileCheck2, ShieldAlert } from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import type { ApplicantStepStatus, JourneyApplicant } from "@/types/applicant";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";

const PASSPORT_STATUS_OPTIONS = [
  { value: "valid", label: "Valid passport on hand" },
  { value: "expiring_soon", label: "Expiring within 12 months" },
  { value: "expired", label: "Expired (renewal needed)" },
  { value: "needs_passport", label: "Not issued yet (e.g. young child)" },
];

const CNIC_BFORM_OPTIONS = [
  { value: "valid", label: "Valid & matches passport" },
  { value: "needs_update", label: "Needs renewal or spelling correction" },
  { value: "not_applicable", label: "Not applicable (non-Pakistani national)" },
];

export interface WaitDocsApplicantRecord {
  passportStatus?: "valid" | "expiring_soon" | "expired" | "needs_passport";
  passportExpiryDate?: string;
  cnicOrBFormStatus?: "valid" | "needs_update" | "not_applicable";
  birthCertVerified?: boolean;
  updatedAt?: string;
}

interface WaitDocsValidityToolProps {
  tool: {
    eyebrow?: string;
    guidelines?: string[];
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

export function getMonthsUntilExpiry(isoDate?: string): number | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const expiry = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(expiry.getTime())) return null;
  const now = new Date();
  const diffDays = (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  return Math.floor(diffDays / 30);
}

export const WaitDocsValidityTool: React.FC<WaitDocsValidityToolProps> = ({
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
  const applicantsObj = useMemo(
    () =>
      md.applicants && typeof md.applicants === "object"
        ? (md.applicants as Record<string, Record<string, unknown>>)
        : {},
    [md.applicants]
  );
  const savedWaitDocs = (md.waitDocsStatus ||
    md.waitDocs ||
    applicantsObj[applicant.id]?.waitDocsStatus ||
    applicantsObj[applicant.id]?.waitDocs ||
    {}) as WaitDocsApplicantRecord;

  const [passportStatus, setPassportStatus] = useState<
    NonNullable<WaitDocsApplicantRecord["passportStatus"]>
  >(savedWaitDocs.passportStatus || "valid");
  const [passportExpiryDate, setPassportExpiryDate] = useState(
    savedWaitDocs.passportExpiryDate || ""
  );
  const [cnicOrBFormStatus, setCnicOrBFormStatus] = useState<
    NonNullable<WaitDocsApplicantRecord["cnicOrBFormStatus"]>
  >(savedWaitDocs.cnicOrBFormStatus || "valid");
  const [birthCertVerified, setBirthCertVerified] = useState<boolean>(
    Boolean(savedWaitDocs.birthCertVerified)
  );
  const [pendingAction, setPendingAction] = useState<"save" | "complete" | "joining_later" | null>(
    null
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const prevApplicantIdRef = React.useRef<string>(applicant.id);
  const isDirtyRef = React.useRef<boolean>(false);

  // Sync from cloud only when switching applicants or before the user edits the form
  React.useEffect(() => {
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
    const nextMeta = (md.waitDocsStatus ||
      md.waitDocs ||
      applicantsObj[applicant.id]?.waitDocsStatus ||
      applicantsObj[applicant.id]?.waitDocs ||
      {}) as WaitDocsApplicantRecord;
    setPassportStatus(nextMeta.passportStatus || "valid");
    setPassportExpiryDate(nextMeta.passportExpiryDate || "");
    setCnicOrBFormStatus(nextMeta.cnicOrBFormStatus || "valid");
    setBirthCertVerified(Boolean(nextMeta.birthCertVerified));
  }, [applicant.id, md.waitDocsStatus, md.waitDocs, applicantsObj]);

  const monthsLeft = useMemo(
    () => getMonthsUntilExpiry(passportExpiryDate),
    [passportExpiryDate]
  );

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

  const currentSubStatus =
    applicant.status === "joining_later" ||
    state.applicantProgressByStep?.[stepKey]?.[applicant.id]?.status === "joining_later"
      ? "joining_later"
      : state.applicantProgressByStep?.[stepKey]?.[applicant.id]?.status === "done"
        ? "done"
        : "todo";

  const persistWaitDocs = async (markDone: boolean) => {
    if (guard && !guard()) return;
    setPendingAction(markDone ? "complete" : "save");
    setSavedMsg(null);
    setErrorMsg(null);
    isDirtyRef.current = true;
    try {
      await actions.updateMetadata({
        waitDocsStatus: {
          passportStatus,
          passportExpiryDate: passportExpiryDate || undefined,
          cnicOrBFormStatus,
          birthCertVerified,
          updatedAt: new Date().toISOString(),
        },
      });
      isDirtyRef.current = false;

      if (markDone && actions.setApplicantStepStatus) {
        const res = await actions.setApplicantStepStatus(stepKey, applicant.id, "done");
        if (!res) {
          setErrorMsg(
            "Record notes saved, but marking this applicant complete failed to sync to the cloud. Try again."
          );
          return;
        }
      }

      setSavedMsg(
        markDone
          ? `Saved and marked complete for ${applicant.fullName || applicant.relation}.`
          : `Saved document status for ${applicant.fullName || applicant.relation}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save changes. Please try again.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleJoiningLater = async () => {
    if (guard && !guard()) return;
    if (!actions.setApplicantStepStatus) return;
    setPendingAction("joining_later");
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      const res = await actions.setApplicantStepStatus(
        stepKey,
        applicant.id,
        currentSubStatus === "joining_later" ? "todo" : "joining_later"
      );
      if (!res) {
        setErrorMsg("Could not update applicant status. Please try again.");
        return;
      }
      setSavedMsg(
        currentSubStatus === "joining_later"
          ? `${applicant.fullName || applicant.relation} marked as accompanying.`
          : `${applicant.fullName || applicant.relation} marked as joining later.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update status. Please try again.");
    } finally {
      setPendingAction(null);
    }
  };

  const subjectLabel =
    applicant.relation === "Principal"
      ? applicant.fullName || "Principal Sibling"
      : `${applicant.fullName || applicant.relation} (${applicant.relation})`;

  return (
    <div className="mt-4 flex flex-col gap-5">
      {/* Dark Chapter-2 Header Card */}
      <div className="relative overflow-hidden rounded-[16px] border border-[var(--rv-ch2)]/40 bg-[var(--rv-ch2-module-bg)] p-6 shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--rv-ch2)] via-[#d99bc4] to-transparent opacity-80" />
        <div className="mb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
          {tool?.eyebrow || "Wait-Period Record Check"}
        </div>
        <div className="mb-2 flex items-center gap-2 text-[20px] font-bold text-white/95">
          <FileCheck2 size={18} className="shrink-0 text-[#e4a6cf]" />
          <span>Documents for {subjectLabel}</span>
        </div>
        <p className="text-[13px] leading-[1.6] text-white/70">
          Keep core identity documents valid and spellings aligned across NADRA records and passports
          while waiting for your priority date.
        </p>
      </div>

      {/* Warning: Do NOT get PCC or Medical early */}
      <div className="flex items-start gap-3 rounded-[14px] border border-[#f0d98a] bg-[#fef8e8] p-4">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-[#b45309]" />
        <div className="text-[13px] leading-[1.5] text-[#8a6200]">
          <strong>Do not obtain Police Certificates or a Medical Exam yet.</strong> Pakistan Police
          Character Certificates and Panel Physician medical exams expire quickly. Wait until NVC
          opens your case (for PCC) and until your interview letter arrives (for medical).
        </div>
      </div>

      {/* Per-Applicant Form */}
      <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] bg-white p-5 sm:p-6 shadow-[0_4px_24px_rgba(12,27,51,0.06)]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f4-wait-passport-status"
              className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase"
            >
              Passport Status
            </label>
            <CustomDropdown
              id="f4-wait-passport-status"
              value={passportStatus}
              onChange={(val) => {
                isDirtyRef.current = true;
                setPassportStatus(
                  val as NonNullable<WaitDocsApplicantRecord["passportStatus"]>
                );
              }}
              options={PASSPORT_STATUS_OPTIONS}
              maxLabelWidth="max-w-full"
              triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13.5px] font-medium text-[#0c1b33] shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
            />
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase">
              Passport Expiry Date
            </span>
            <input
              type="date"
              value={passportExpiryDate}
              onChange={(e) => {
                isDirtyRef.current = true;
                setPassportExpiryDate(e.target.value);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13.5px] font-semibold text-[#0c1b33] outline-none focus:border-[#3b7dd8]"
            />
          </label>
        </div>

        {monthsLeft !== null && monthsLeft < 6 && (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-700">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>
              {monthsLeft < 0
                ? "This passport has expired. Renew it before NVC opens your case."
                : `This passport expires in ~${monthsLeft} months. Immigrant visa issuance typically requires at least 6 months validity beyond travel.`}
            </span>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f4-wait-cnic-status"
              className="text-[11px] font-bold tracking-wider text-[#6b8097] uppercase"
            >
              NADRA CNIC / CRC (B-Form)
            </label>
            <CustomDropdown
              id="f4-wait-cnic-status"
              value={cnicOrBFormStatus}
              onChange={(val) => {
                isDirtyRef.current = true;
                setCnicOrBFormStatus(
                  val as NonNullable<WaitDocsApplicantRecord["cnicOrBFormStatus"]>
                );
              }}
              options={CNIC_BFORM_OPTIONS}
              maxLabelWidth="max-w-full"
              triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13.5px] font-medium text-[#0c1b33] shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-[10px] border border-[#d0e4f7] bg-[#f8fbff] px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={birthCertVerified}
              onChange={(e) => {
                isDirtyRef.current = true;
                setBirthCertVerified(e.target.checked);
              }}
              className="h-4 w-4 accent-[#520a50]"
            />
            <span className="text-[13px] font-medium text-[#1c2b3a]">
              Official birth certificate &amp; FRC match passport spelling
            </span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {applicant.relation !== "Principal" && (
              <button
                type="button"
                onClick={handleJoiningLater}
                disabled={pendingAction !== null}
                className="rounded-[10px] border border-[#d0e4f7] bg-[#fafcff] px-3.5 py-2 text-[12.5px] font-semibold text-[#3a4f63] hover:bg-[#eef4ff] disabled:opacity-50"
              >
                {pendingAction === "joining_later"
                  ? "Saving..."
                  : currentSubStatus === "joining_later"
                    ? "Mark Accompanying"
                    : `${applicant.fullName || applicant.relation} will join later`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => persistWaitDocs(false)}
              disabled={pendingAction !== null}
              className="rounded-[10px] border border-[#d0e4f7] bg-white px-4 py-2 text-[13px] font-semibold text-[#0c1b33] hover:bg-[#f4f7fb] disabled:opacity-50"
            >
              {pendingAction === "save" ? "Saving..." : "Save Notes"}
            </button>
            <button
              type="button"
              onClick={() => persistWaitDocs(true)}
              disabled={pendingAction !== null}
              className="rounded-[10px] bg-[var(--rv-ch2,#520a50)] px-4 py-2 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {pendingAction === "complete"
                ? "Saving..."
                : currentSubStatus === "done"
                  ? "Update & Keep Complete"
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

        {errorMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">
            <AlertTriangle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] bg-[#e8f5ef] px-3.5 py-2.5 text-[13px] font-medium text-[#15744f]">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}
      </div>

      {tool?.guidelines && tool.guidelines.length > 0 && (
        <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] bg-[#fafcff] p-5">
          <div className="mb-2 text-[12px] font-bold tracking-wider text-[#6b8097] uppercase">
            Wait-Period Document Checklist Tips
          </div>
          <ul className="flex flex-col gap-1.5">
            {tool.guidelines.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2 text-[13px] text-[#3a4f63]">
                <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b8d4f0]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
