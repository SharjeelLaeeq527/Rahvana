// components/Ds260BaselineCapture.tsx
//
// Captures the same three high-value dates AGAIN at the DS-260 step (step_2_3):
//   - Marriage date
//   - Petitioner date of birth
//   - Beneficiary date of birth
//
// Unlike the I-130 baseline (ConsistencyBaselineCapture at step_1_4), this
// component's whole purpose is the CROSS-FORM CHECK: the values the user
// enters here are compared live against the I-130 baseline via
// `compareBaselines`. Any divergence is surfaced immediately as a critical
// advisory, because form-to-form inconsistencies between the I-130 and DS-260
// are one of the most common causes of NVC delays and interview RFEs.
//
// Stored in wizard metadata as `ds260Baseline`. The step_2_3 case-strength
// checker reads the SAME metadata + the SAME compareBaselines function, so the
// inline panel and the side panel always agree.
//
// Pure additive UI — does not modify the DS-260 itself, only stores a separate
// Rahvana baseline for consistency checking.
//
// Sourcing: U.S. Department of State 9 FAM 504.4 (DS-260 adjudication);
// INA 212(a)(6)(C) — material misrepresentation.

import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ShieldAlert, CheckCircle2, Save, Check } from "lucide-react";
import { compareBaselines } from "@/lib/case-strength";
import type { BaselineDates } from "@/lib/case-strength";
import { resolveCaseStrengthProfile } from "@/lib/case-strength/categories";

export interface Ds260Baseline {
  marriageDate?: string;
  petitionerDateOfBirth?: string;
  beneficiaryDateOfBirth?: string;
  capturedAt?: string;
}

interface Ds260BaselineCaptureProps {
  /** The canonical I-130 baseline captured at step_1_4 (read-only here). */
  i130Baseline: BaselineDates | undefined | null;
  /** The DS-260 baseline being captured at this step. */
  baseline: Ds260Baseline | undefined | null;
  onSave: (next: Ds260Baseline) => void;
  journeyType?: string;
  /** Optional applicant label for multi-applicant journeys (F-4). */
  applicantLabel?: string;
  /** True when capturing a derivative applicant (hides petitioner DOB comparison). */
  isDerivative?: boolean;
}

const TODAY = new Date().toISOString().slice(0, 10);

export function Ds260BaselineCapture({
  i130Baseline,
  baseline,
  onSave,
  journeyType,
  applicantLabel,
  isDerivative = false,
}: Ds260BaselineCaptureProps) {
  const [marriageDate, setMarriageDate] = useState(baseline?.marriageDate ?? "");
  const [petitionerDob, setPetitionerDob] = useState(baseline?.petitionerDateOfBirth ?? "");
  const [beneficiaryDob, setBeneficiaryDob] = useState(baseline?.beneficiaryDateOfBirth ?? "");
  const [justSaved, setJustSaved] = useState(false);

  const profile = useMemo(() => resolveCaseStrengthProfile(journeyType), [journeyType]);
  const hasMarriageField = useMemo(
    () => profile.baselineFields.some((f) => f.field === "marriageDate"),
    [profile.baselineFields]
  );

  // The parent feeds defaults derived from the user's profile (e.g. dates
  // auto-filled from passport OCR), which can arrive after first render
  // (profile loads async). Mirrors the I-130 baseline (step_1_4) exactly so the
  // two forms stay in sync by default:
  //   - DOBs follow the passport: whenever the incoming value CHANGES we sync the
  //     field to it, so the DS-260 baseline never silently disagrees with the
  //     I-130 / Step 2 passport. The dependency array gates the effect to only
  //     fire on an actual prop change, so a correction the user types between
  //     uploads is never clobbered.
  //   - Marriage date has no passport source, so it's only seeded when empty.
  useEffect(() => {
    if (baseline?.marriageDate) setMarriageDate((v) => v || baseline.marriageDate!);
  }, [baseline?.marriageDate]);

  useEffect(() => {
    if (baseline?.petitionerDateOfBirth) setPetitionerDob(baseline.petitionerDateOfBirth);
  }, [baseline?.petitionerDateOfBirth]);

  useEffect(() => {
    if (baseline?.beneficiaryDateOfBirth) setBeneficiaryDob(baseline.beneficiaryDateOfBirth);
  }, [baseline?.beneficiaryDateOfBirth]);

  const handleSave = () => {
    const next: Ds260Baseline = {
      marriageDate: marriageDate || undefined,
      petitionerDateOfBirth: petitionerDob || undefined,
      beneficiaryDateOfBirth: beneficiaryDob || undefined,
      capturedAt: new Date().toISOString(),
    };
    onSave(next);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  const hasI130 = !!(
    i130Baseline?.marriageDate ||
    i130Baseline?.petitionerDateOfBirth ||
    i130Baseline?.beneficiaryDateOfBirth
  );

  // Live cross-form comparison against the SAVED DS-260 baseline.
  // Uses the same pure function as the step_2_3 checker so they never diverge.
  const mismatches = useMemo(
    () => compareBaselines(i130Baseline ?? null, baseline ?? null),
    [i130Baseline, baseline]
  );

  // Of the fields present on both forms, how many actually match?
  const matchedCount = useMemo(() => {
    if (!hasI130 || !baseline) return 0;
    let n = 0;
    for (const f of ["marriageDate", "petitionerDateOfBirth", "beneficiaryDateOfBirth"] as const) {
      const a = (i130Baseline?.[f] ?? "").trim();
      const b = (baseline?.[f] ?? "").trim();
      if (a && b && a === b) n++;
    }
    return n;
  }, [hasI130, i130Baseline, baseline]);

  return (
    <div className="mt-[12px] mb-6" role="region" aria-label="Capture DS-260 dates for consistency">
      <div
        className="rounded-[12px] border-[1.5px] p-4 sm:p-5 bg-[#fafaf9] dark:bg-card border-[#e7e5e4] dark:border-border"
      >
        {/* Header */}
        <div className="mb-4">
          <div className="flex items-center gap-3 mb-2">
            <div
              className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 bg-[#eff6ff] dark:bg-blue-950/40 border border-[#bfdbfe] dark:border-blue-800/50"
            >
              <CalendarDays size={18} className="text-[#1e40af] dark:text-blue-400" />
            </div>
            <h3 className="text-[14px] sm:text-[15px] font-bold text-[#1c1917] dark:text-foreground leading-snug">
              {applicantLabel
                ? `Confirm DS-260 dates for ${applicantLabel}`
                : "Confirm these dates match your DS-260"}
            </h3>
          </div>
          <p className="text-[12px] text-[#57534e] dark:text-muted-foreground leading-relaxed">
            Enter the dates exactly as you put them on the DS-260. Rahvana compares them against
            what you filed on the I-130, any mismatch between the two forms is flagged so you can
            correct it before submitting. Independent of the DS-260 form data.
          </p>
        </div>

        {/* If no I-130 baseline yet, tell the user to capture it first */}
        {!hasI130 && (
          <div
            className="rounded-[10px] border p-3 mb-3 flex items-start gap-3 bg-[#fffbeb] dark:bg-amber-950/35 border-[#fde68a] dark:border-amber-800/50"
          >
            <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#92400e] dark:text-amber-400" />
            <p className="text-[12px] leading-relaxed text-[#78350f] dark:text-amber-200">
              No I-130 baseline found. Save your key dates at the I-130 step (step 1.4) first so
              Rahvana can compare the two forms.
            </p>
          </div>
        )}

        {/* Fields */}
        <div className={`grid grid-cols-1 ${hasMarriageField ? "sm:grid-cols-3" : "sm:grid-cols-2"} gap-3 mb-3`}>
          {hasMarriageField && (
            <div className="flex flex-col gap-1">
              <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#57534e] dark:text-muted-foreground">
                Marriage date
              </label>
              <input
                type="date"
                max={TODAY}
                value={marriageDate}
                onChange={(e) => setMarriageDate(e.target.value)}
                className="w-full rounded-md px-3 py-2 text-[13px] outline-none border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground"
              />
              {i130Baseline?.marriageDate && (
                <span className="text-[10px] text-[#78716c] dark:text-muted-foreground">
                  I-130: {i130Baseline.marriageDate}
                </span>
              )}
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#57534e] dark:text-muted-foreground">
              Petitioner DOB
            </label>
            <input
              type="date"
              max={TODAY}
              value={petitionerDob}
              onChange={(e) => setPetitionerDob(e.target.value)}
              className="w-full rounded-md px-3 py-2 text-[13px] outline-none border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground"
            />
            {i130Baseline?.petitionerDateOfBirth && (
              <span className="text-[10px] text-[#78716c] dark:text-muted-foreground">
                I-130: {i130Baseline.petitionerDateOfBirth}
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold uppercase tracking-wider text-[#57534e] dark:text-muted-foreground">
              {isDerivative ? `${applicantLabel || "Applicant"} DOB` : "Beneficiary DOB"}
            </label>
            <input
              type="date"
              max={TODAY}
              value={beneficiaryDob}
              onChange={(e) => setBeneficiaryDob(e.target.value)}
              className="w-full rounded-md px-3 py-2 text-[13px] outline-none border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground"
            />
            {i130Baseline?.beneficiaryDateOfBirth && (
              <span className="text-[10px] text-[#78716c] dark:text-muted-foreground">
                I-130: {i130Baseline.beneficiaryDateOfBirth}
              </span>
            )}
          </div>
        </div>

        {/* Save button */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={!marriageDate && !petitionerDob && !beneficiaryDob}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-[12.5px] font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "#0e1e38" }}
          >
            {justSaved ? <Check size={14} /> : <Save size={14} />}
            {justSaved ? "Saved" : "Save & compare"}
          </button>
          {baseline?.capturedAt && (
            <span className="text-[11px] text-[#78716c] dark:text-muted-foreground">
              Last saved: {new Date(baseline.capturedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Cross-form comparison result */}
        {baseline?.capturedAt && hasI130 && (
          <div className="mt-4 flex flex-col gap-2">
            {mismatches.length > 0 ? (
              <>
                <div className="flex items-center gap-2">
                  <ShieldAlert size={14} className="text-[#991b1b] dark:text-rose-400" />
                  <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[#991b1b] dark:text-rose-300">
                    {mismatches.length} field{mismatches.length === 1 ? "" : "s"} do not match the
                    I-130
                  </span>
                </div>
                {mismatches.map((m) => (
                  <div
                    key={m.field}
                    className="rounded-[10px] border p-3 flex items-start gap-3 bg-[#fef2f2] dark:bg-rose-950/35 border-[#fecaca] dark:border-rose-900/50"
                  >
                    <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#991b1b] dark:text-rose-400" />
                    <div className="min-w-0">
                      <h5
                        className="text-[12.5px] font-semibold leading-snug text-[#991b1b] dark:text-rose-200"
                      >
                        {m.label} differs between forms
                      </h5>
                      <p className="text-[12px] mt-1 leading-relaxed text-[#7f1d1d] dark:text-rose-300">
                        I-130 says <strong>{m.i130Value}</strong>, DS-260 says{" "}
                        <strong>{m.ds260Value}</strong>. Correct one of them so both forms agree, inconsistencies between the I-130 and DS-260 are a leading cause of NVC
                        delays and interview questions.
                      </p>
                      <p
                        className="text-[10.5px] mt-1.5 leading-relaxed italic opacity-80 text-[#7f1d1d] dark:text-rose-300"
                      >
                        Source: 9 FAM 504.4; INA 212(a)(6)(C), material misrepresentation
                      </p>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              matchedCount > 0 && (
                <div
                  className="rounded-[10px] border p-3 flex items-start gap-3 bg-[#f0fdf4] dark:bg-emerald-950/35 border-[#bbf7d0] dark:border-emerald-800/50"
                >
                  <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-[#15803d] dark:text-emerald-400" />
                  <p className="text-[12px] leading-relaxed text-[#166534] dark:text-emerald-200">
                    All {matchedCount} compared field{matchedCount === 1 ? "" : "s"} match your
                    I-130. Keep these consistent on every later form.
                  </p>
                </div>
              )
            )}
          </div>
        )}

        <p className="text-[10.5px] text-[#78716c] dark:text-muted-foreground mt-3 leading-relaxed italic">
          Advisory only, not legal advice. Rahvana stores these values separately from the DS-260
          form data.
        </p>
      </div>
    </div>
  );
}
