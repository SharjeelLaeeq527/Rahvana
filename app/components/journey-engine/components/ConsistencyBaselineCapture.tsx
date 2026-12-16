// components/ConsistencyBaselineCapture.tsx
//
// Captures three high-value dates at the I-130 fill step (step_1_4):
//   - Marriage date
//   - Petitioner date of birth
//   - Beneficiary date of birth
//
// These dates are stored in wizard metadata as `consistencyBaseline` and are
// used to:
//   (a) enable date-driven risk patterns from lib/case-strength
//       (e.g., short marriage duration)
//   (b) provide a canonical baseline for future cross-form consistency checks
//       (DS-260 at step_2_3, I-864 at step_2_5).
//
// Pure additive UI — does not modify the I-130 form data, only stores a
// separate Rahvana baseline.

import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ShieldAlert, AlertTriangle, Save, Check } from "lucide-react";
import { detectRiskFlags } from "@/lib/case-strength";
import type { RiskFlag } from "@/lib/case-strength";
import { resolveCaseStrengthProfile } from "@/lib/case-strength/categories";

export interface ConsistencyBaseline {
  marriageDate?: string;
  petitionerDateOfBirth?: string;
  beneficiaryDateOfBirth?: string;
  capturedAt?: string;
}

interface ConsistencyBaselineCaptureProps {
  baseline: ConsistencyBaseline | undefined | null;
  onSave: (next: ConsistencyBaseline) => void;
  journeyType?: string;
}

const TODAY = new Date().toISOString().slice(0, 10);

function ageGapYears(petitionerDob: string, beneficiaryDob: string): number | null {
  const p = new Date(petitionerDob);
  const b = new Date(beneficiaryDob);
  if (Number.isNaN(p.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.abs((p.getTime() - b.getTime()) / (1000 * 60 * 60 * 24 * 365.25));
}

export function ConsistencyBaselineCapture({
  baseline,
  onSave,
  journeyType,
}: ConsistencyBaselineCaptureProps) {
  const [marriageDate, setMarriageDate] = useState(baseline?.marriageDate ?? "");
  const [petitionerDob, setPetitionerDob] = useState(baseline?.petitionerDateOfBirth ?? "");
  const [beneficiaryDob, setBeneficiaryDob] = useState(baseline?.beneficiaryDateOfBirth ?? "");
  const [justSaved, setJustSaved] = useState(false);

  const profile = useMemo(() => resolveCaseStrengthProfile(journeyType), [journeyType]);
  const hasMarriageField = useMemo(
    () => profile.baselineFields.some((f) => f.field === "marriageDate"),
    [profile.baselineFields]
  );

  // The parent feeds defaults derived from the user's profile (e.g. dates auto-filled
  // from passport OCR), which can arrive after first render (profile loads async).
  //
  // DOBs follow the passport: whenever the incoming value CHANGES (a passport was
  // uploaded/updated) we sync the field to it so this step never disagrees with the
  // Step 2 passport. The dependency array gates the effect to only fire on an actual
  // prop change, so a correction the user types between uploads is never clobbered.
  // Marriage date has no passport source, so it's only seeded when still empty.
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
    const next: ConsistencyBaseline = {
      marriageDate: marriageDate || undefined,
      petitionerDateOfBirth: petitionerDob || undefined,
      beneficiaryDateOfBirth: beneficiaryDob || undefined,
      capturedAt: new Date().toISOString(),
    };
    onSave(next);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  // Date-driven risk detection — uses the existing library for marriage
  const flags: RiskFlag[] = useMemo(() => {
    if (!hasMarriageField || !baseline?.marriageDate) return [];
    return detectRiskFlags({
      marriage_date: baseline.marriageDate,
      petitioner_dob: baseline.petitionerDateOfBirth,
      beneficiary_dob: baseline.beneficiaryDateOfBirth,
    });
  }, [hasMarriageField, baseline?.marriageDate, baseline?.petitionerDateOfBirth, baseline?.beneficiaryDateOfBirth]);

  // Age gap advisory (applies to spouses only, not parent-child)
  const gapAdvisory = useMemo(() => {
    if (!hasMarriageField) return null;
    if (!baseline?.petitionerDateOfBirth || !baseline?.beneficiaryDateOfBirth) return null;
    const gap = ageGapYears(baseline.petitionerDateOfBirth, baseline.beneficiaryDateOfBirth);
    if (gap === null) return null;
    if (gap >= 15) {
      return {
        title: `Significant age gap (${gap.toFixed(0)} years)`,
        advisory:
          "Large age gaps between spouses can attract additional adjudicator attention. " +
          "Address this proactively by including a relationship-context cover letter and " +
          "providing strong bona fide evidence (joint financial documents, communication " +
          "history, third-party affidavits).",
        source_basis: "Practitioner-reported adjudication pattern; not a formal USCIS rule",
      };
    }
    return null;
  }, [hasMarriageField, baseline?.petitionerDateOfBirth, baseline?.beneficiaryDateOfBirth]);

  const allFlagsCount = flags.length + (gapAdvisory ? 1 : 0);

  return (
    <div className="mt-[12px] mb-6" role="region" aria-label="Capture key dates">
      <div
        className="rounded-[12px] border-[1.5px] p-4 sm:p-5 bg-[#fafaf9] dark:bg-card border-[#e7e5e4] dark:border-border"
      >
        {/* Header */}
        <div className="mb-4">
          <div className="mb-2 flex items-center gap-3">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#eff6ff] dark:bg-blue-950/40 border border-[#bfdbfe] dark:border-blue-800/50"
            >
              <CalendarDays size={18} className="text-[#1e40af] dark:text-blue-400" />
            </div>
            <h3 className="text-[14px] leading-snug font-bold text-[#1c1917] dark:text-foreground sm:text-[15px]">
              Save key dates for consistency checking
            </h3>
          </div>
          <p className="text-[12px] leading-relaxed text-[#57534e] dark:text-muted-foreground">
            {hasMarriageField
              ? "Saving these here lets Rahvana detect date-driven risk patterns (e.g., short marriage duration) and cross-check the same values against DS-260 and I-864 later. Independent of the I-130 form data."
              : "Saving these here lets Rahvana cross-check the dates of birth against civil documents and Form DS-260 later. Independent of the I-130 form data."}
          </p>
        </div>

        {/* Fields */}
        <div className={`mb-3 grid grid-cols-1 gap-3 ${hasMarriageField ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {hasMarriageField && (
            <div className="flex flex-col gap-1">
              <label className="text-[10.5px] font-semibold tracking-wider text-[#57534e] dark:text-muted-foreground uppercase">
                Marriage date
              </label>
              <input
                type="date"
                max={TODAY}
                value={marriageDate}
                onChange={(e) => setMarriageDate(e.target.value)}
                className="w-full rounded-md border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground px-3 py-2 text-[13px] outline-none"
              />
            </div>
          )}
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold tracking-wider text-[#57534e] dark:text-muted-foreground uppercase">
              Petitioner DOB
            </label>
            <input
              type="date"
              max={TODAY}
              value={petitionerDob}
              onChange={(e) => setPetitionerDob(e.target.value)}
              className="w-full rounded-md border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground px-3 py-2 text-[13px] outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-[10.5px] font-semibold tracking-wider text-[#57534e] dark:text-muted-foreground uppercase">
              Beneficiary DOB
            </label>
            <input
              type="date"
              max={TODAY}
              value={beneficiaryDob}
              onChange={(e) => setBeneficiaryDob(e.target.value)}
              className="w-full rounded-md border bg-white dark:bg-background border-[#d6d3d1] dark:border-border text-foreground px-3 py-2 text-[13px] outline-none"
            />
          </div>
        </div>

        {/* Save button */}
        <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={!marriageDate && !petitionerDob && !beneficiaryDob}
            className="inline-flex items-center justify-center gap-1.5 rounded-md px-4 py-2 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 w-full sm:w-auto"
            style={{ background: "#0e1e38" }}
          >
            {justSaved ? <Check size={14} /> : <Save size={14} />}
            {justSaved ? "Saved" : "Save baseline"}
          </button>
          {baseline?.capturedAt && (
            <span className="text-[11px] text-[#78716c] dark:text-muted-foreground">
              Last saved: {new Date(baseline.capturedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Date-driven risk flags */}
        {allFlagsCount > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <ShieldAlert size={14} className="text-[#991b1b] dark:text-rose-400" />
              <span className="text-[11.5px] font-semibold tracking-wider text-[#991b1b] dark:text-rose-300 uppercase">
                {allFlagsCount} date-driven advisor{allFlagsCount === 1 ? "y" : "ies"}
              </span>
            </div>

            {flags.map((flag) => {
              const isCritical = flag.severity === "critical";
              const boxCls = isCritical
                ? "bg-[#fef2f2] dark:bg-rose-950/35 border-[#fecaca] dark:border-rose-900/50"
                : "bg-[#fffbeb] dark:bg-amber-950/35 border-[#fde68a] dark:border-amber-800/50";
              const fgCls = isCritical
                ? "text-[#7f1d1d] dark:text-rose-300"
                : "text-[#78350f] dark:text-amber-300";
              const titleCls = isCritical
                ? "text-[#991b1b] dark:text-rose-200"
                : "text-[#92400e] dark:text-amber-200";
              const iconCls = isCritical
                ? "text-[#991b1b] dark:text-rose-400"
                : "text-[#92400e] dark:text-amber-400";
              const Icon = isCritical ? ShieldAlert : AlertTriangle;
              return (
                <div
                  key={flag.id}
                  className={`flex items-start gap-3 rounded-[10px] border p-3 ${boxCls}`}
                >
                  <Icon size={16} className={`mt-0.5 shrink-0 ${iconCls}`} />
                  <div className="min-w-0">
                    <h5 className={`text-[12.5px] leading-snug font-semibold ${titleCls}`}>
                      {flag.title}
                    </h5>
                    <p className={`mt-1 text-[12px] leading-relaxed ${fgCls}`}>
                      {flag.advisory}
                    </p>
                    <p className={`mt-1.5 text-[10.5px] leading-relaxed italic opacity-80 ${fgCls}`}>
                      Source: {flag.source_basis}
                    </p>
                  </div>
                </div>
              );
            })}

            {gapAdvisory && (
              <div
                className="flex items-start gap-3 rounded-[10px] border p-3 bg-[#fffbeb] dark:bg-amber-950/35 border-[#fde68a] dark:border-amber-800/50"
              >
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#92400e] dark:text-amber-400" />
                <div className="min-w-0">
                  <h5 className="text-[12.5px] leading-snug font-semibold text-[#92400e] dark:text-amber-200">
                    {gapAdvisory.title}
                  </h5>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#78350f] dark:text-amber-300">
                    {gapAdvisory.advisory}
                  </p>
                  <p className="mt-1.5 text-[10.5px] leading-relaxed italic opacity-80 text-[#78350f] dark:text-amber-300">
                    Source: {gapAdvisory.source_basis}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="mt-3 text-[10.5px] leading-relaxed text-[#78716c] dark:text-muted-foreground italic">
          Advisory only, not legal advice. Rahvana stores these values separately from the I-130
          form data.
        </p>
      </div>
    </div>
  );
}
