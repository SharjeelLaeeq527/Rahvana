"use client";

import React from "react";
import { X, ExternalLink } from "lucide-react";
import { getStepIcon } from "../StepIcon";
import { useToast } from "@/app/components/shared/ToastProvider";
import Link from "next/link";
import { E, msg } from "@/lib/errors";
import { JOURNEY_CARD_PAD, JOURNEY_OVERLAY_PAD, JOURNEY_GRID_2 } from "@/app/components/journey-engine/viewSpacing";

interface MedicalExamToolProps {
  state: any;
  actions: any;
  medState: {
    medSaved: boolean;
    setMedSaved: (v: boolean) => void;
    medDate: string;
    setMedDate: (v: string) => void;
    medTime: string;
    setMedTime: (v: string) => void;
    medClinic: string;
    setMedClinic: (v: string) => void;
    isMedWizardOpen: boolean;
    setIsMedWizardOpen: (v: boolean) => void;
    medWizardStep: number;
    setMedWizardStep: (v: any) => void;
    medWizardMode: "service" | "guide" | "";
    setMedWizardMode: (v: "service" | "guide" | "") => void;
  };
  guard?: () => boolean;
  tool?: any;
}

export const MedicalExamTool: React.FC<MedicalExamToolProps> = ({ actions, medState, guard, tool }) => {
  const { showToast } = useToast();
  const {
    medSaved,
    setMedSaved,
    medDate,
    setMedDate,
    medTime,
    setMedTime,
    medClinic,
    setMedClinic,
    isMedWizardOpen,
    setIsMedWizardOpen,
    medWizardStep,
    setMedWizardStep,
    medWizardMode,
    setMedWizardMode,
  } = medState;
  const [isSaving, setIsSaving] = React.useState(false);
  const [medErrors, setMedErrors] = React.useState<Record<string, string>>({});
  const data = tool || {};

  const to12h = (t24: string) => {
    if (!t24) return "";
    const [h, m] = t24.split(":");
    const hours = parseInt(h);
    const suffix = hours >= 12 ? "PM" : "AM";
    const h12 = hours % 12 || 12;
    return `${h12.toString().padStart(2, "0")}:${m} ${suffix}`;
  };

  const to24h = (t12: string) => {
    if (!t12) return "";
    const match = t12.match(/(\d{1,2}):(\d{2})\s(AM|PM)/i);
    if (!match) return "";
    let h = parseInt(match[1]);
    const m = match[2];
    const ampm = match[3].toUpperCase();
    if (ampm === "PM" && h < 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    return `${h.toString().padStart(2, "0")}:${m}`;
  };

  const currentSteps = medWizardMode === "service" ? data.serviceSteps : data.guideSteps;
  const s = currentSteps[medWizardStep];

  return (
    <div className="flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-380">

      {!medSaved ? (
        <div className="relative bg-[#0e1e38] rounded-2xl border border-white/5 shadow-2xl overflow-hidden mb-4">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-linear-to-r from-teal-500 to-blue-500 opacity-75" />
          <div className={JOURNEY_CARD_PAD}>
            <div className="text-[10px] font-black tracking-widest uppercase text-white/30 mb-1">
              {data.decisionModule.eyebrow}
            </div>
            <div className="text-xl text-white/95 font-bold mb-6">
              {data.decisionModule.heading}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.decisionModule.paths.map((p: any) => (
                <button
                  key={p.id}
                  onClick={() => {
                    if (guard && !guard()) return;
                    setMedWizardMode(p.id);
                    setMedWizardStep(0);
                    setIsMedWizardOpen(true);
                  }}
                  className="bg-white/5 border border-white/10 rounded-xl p-5 text-left transition-all hover:bg-white/10 hover:-translate-y-1 active:translate-y-0 group"
                >
                  <div className="text-2xl mb-3 group-hover:scale-110 transition-transform">
                    {getStepIcon(p.icon, 28, p.id === "service" ? "text-teal-400" : "text-blue-400")}
                  </div>
                  <div className="text-sm font-bold text-white mb-1">{p.title}</div>
                  <div className="text-[10px] text-white/50 leading-relaxed">{p.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/50 p-5 rounded-2xl mb-4 shadow-sm flex justify-between items-center animate-in fade-in">
          <div>
            <div className="text-[10px] font-black uppercase text-emerald-800 dark:text-emerald-300 mb-1">
              ✓ Medical Appointment Confirmed
            </div>
            <div className="text-sm font-bold text-emerald-900 dark:text-emerald-100">
              {medDate} at {medTime}
            </div>
            <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">{medClinic}</div>
          </div>
          <button
            onClick={() => setMedSaved(false)}
            className="text-primary font-bold text-xs hover:underline"
          >
            Edit
          </button>
        </div>
      )}

      {isMedWizardOpen && (
        <div className="fixed inset-0 z-200 bg-white dark:bg-background flex flex-col animate-in slide-in-from-bottom-5 duration-300">
          <div className="p-6 border-b dark:border-border flex items-center gap-4">
            <button
              onClick={() => setIsMedWizardOpen(false)}
              className="w-10 h-10 rounded-full bg-slate-100 dark:bg-muted flex items-center justify-center hover:bg-slate-200 dark:hover:bg-muted/80 transition-colors"
            >
              <X size={20} className="text-slate-600 dark:text-foreground" />
            </button>
            <div className="flex-1 h-1.5 bg-slate-100 dark:bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{
                  width: `${((medWizardStep + 1) / currentSteps.length) * 100}%`,
                }}
              />
            </div>
            <div className="text-xs font-bold text-slate-400 dark:text-muted-foreground">
              {medWizardStep + 1} / {currentSteps.length}
            </div>
          </div>
          <div className={`flex-1 overflow-y-auto ${JOURNEY_OVERLAY_PAD} flex flex-col items-center`}>
            <div className="w-full max-w-lg">
              <div className="text-[10px] font-bold text-primary uppercase mb-2">
                Step {medWizardStep + 1}, {medWizardMode === "service" ? "Service" : "Guide"}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-foreground mb-2">{s.heading}</h2>
              <p className="text-sm text-slate-600 dark:text-muted-foreground leading-relaxed mb-8">{s.sub}</p>

              {(s as any).card && (
                <div className="bg-slate-50 dark:bg-card border dark:border-border rounded-2xl p-6 mb-8 shadow-sm">
                  <div className="font-bold text-slate-900 dark:text-foreground mb-1">{(s as any).card.title}</div>
                  <div className="text-sm text-slate-500 dark:text-muted-foreground mb-6">{(s as any).card.description}</div>
                  <Link
                    href={(s as any).card.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full bg-primary text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 group cursor-pointer"
                  >
                    {(s as any).card.buttonLabel}{" "}
                    <ExternalLink
                      size={16}
                      className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform"
                    />
                  </Link>
                </div>
              )}

              {s.form && (
                <div className={`${JOURNEY_GRID_2} gap-4 mb-8`}>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-muted-foreground uppercase">Date</label>
                    <input
                      type="date"
                      value={medDate}
                      min={new Date().toISOString().split("T")[0]}
                      onChange={(e) => {
                        setMedDate(e.target.value);
                        setMedErrors((prev) => ({ ...prev, medDate: "" }));
                      }}
                      className={`p-3 border rounded-xl bg-background text-foreground ${medErrors.medDate ? "border-red-500 bg-red-50/30 dark:bg-rose-950/30" : "border-border"}`}
                    />
                    {medErrors.medDate && (
                      <span className="text-[9px] font-bold text-red-500 uppercase px-1">
                        {medErrors.medDate}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-muted-foreground uppercase">Time</label>
                    <input
                      type="time"
                      value={to24h(medTime)}
                      onChange={(e) => {
                        setMedTime(to12h(e.target.value));
                        setMedErrors((prev) => ({ ...prev, medTime: "" }));
                      }}
                      className={`p-3 border rounded-xl font-mono appearance-none bg-background text-foreground ${medErrors.medTime ? "border-red-500 bg-red-50/30 dark:bg-rose-950/30" : "border-border"}`}
                    />
                    {medErrors.medTime && (
                      <span className="text-[9px] font-bold text-red-500 uppercase px-1">
                        {medErrors.medTime}
                      </span>
                    )}
                  </div>
                  <div className="col-span-2 flex flex-col gap-1">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-muted-foreground uppercase">
                        Clinic / Physician Name
                      </label>
                      <span
                        className={`text-[9px] font-medium ${medClinic.length >= 80 ? "text-red-500" : "text-slate-400 dark:text-muted-foreground"}`}
                      >
                        {medClinic.length}/80
                      </span>
                    </div>
                    <input
                      type="text"
                      value={medClinic}
                      maxLength={80}
                      placeholder="e.g. IOM Islamabad"
                      onChange={(e) => {
                        const val = e.target.value
                          .replace(/[^a-zA-Z0-9\s\-\.,\/]/g, "")
                          .slice(0, 80);
                        setMedClinic(val);
                        setMedErrors((prev) => ({ ...prev, medClinic: "" }));
                      }}
                      className={`p-3 border rounded-xl bg-background text-foreground ${medErrors.medClinic ? "border-red-500 bg-red-50/30 dark:bg-rose-950/30" : "border-border"}`}
                    />
                    {medErrors.medClinic && (
                      <span className="text-[9px] font-bold text-red-500 uppercase px-1">
                        {medErrors.medClinic}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                {medWizardStep > 0 && (
                  <button
                    onClick={() => setMedWizardStep((v: number) => v - 1)}
                    className="p-4 border dark:border-border rounded-xl font-bold text-slate-600 dark:text-foreground hover:bg-slate-50 dark:hover:bg-muted transition-colors"
                  >
                    Back
                  </button>
                )}
                <button
                  onClick={async () => {
                    if ((s as any).nav?.save) {
                      const saveErrors: Record<string, string> = {};
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);

                      if (!medDate) {
                        saveErrors.medDate = msg(E.JOURNEY_MEDICAL_DATE_REQUIRED);
                      } else if (new Date(medDate) < today) {
                        saveErrors.medDate = msg(E.JOURNEY_MEDICAL_DATE_PAST);
                      }

                      const timeRegex = /^(0?[1-9]|1[0-2]):[0-5][0-9] (AM|PM)$/;
                      if (!medTime || !timeRegex.test(medTime)) {
                        saveErrors.medTime = msg(E.JOURNEY_MEDICAL_TIME_INVALID);
                      }

                      const clinic = medClinic.trim();
                      if (!clinic) {
                        saveErrors.medClinic = msg(E.JOURNEY_MEDICAL_CLINIC_REQUIRED);
                      } else if (clinic.length < 2) {
                        saveErrors.medClinic = msg(E.JOURNEY_MEDICAL_CLINIC_TOO_SHORT);
                      } else if (!/^[a-zA-Z0-9\s\-\.,\/]+$/.test(clinic)) {
                        saveErrors.medClinic = msg(E.JOURNEY_MEDICAL_CLINIC_INVALID);
                      }

                      if (Object.keys(saveErrors).length > 0) {
                        setMedErrors(saveErrors);
                        showToast(msg(E.JOURNEY_MEDICAL_FIX_ERRORS), "error");
                        return;
                      }
                      setIsSaving(true);
                      try {
                        setMedSaved(true);
                        await actions.updateMetadata({
                          med_appt_saved: "true",
                          med_date: medDate,
                          med_time: medTime,
                          med_clinic: medClinic,
                        });
                        setIsMedWizardOpen(false);
                        showToast("Medical appointment saved!", "success");
                      } finally {
                        setIsSaving(false);
                      }
                    } else if (medWizardStep < currentSteps.length - 1) {
                      setMedWizardStep((v: number) => v + 1);
                    }
                  }}
                  disabled={isSaving}
                  className="flex-1 bg-primary text-white p-4 rounded-xl font-bold hover:bg-primary transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSaving
                    ? "Saving..."
                    : (s as any).nav?.save
                      ? "Save Appointment"
                      : (s as any).nav?.next || "Continue"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
