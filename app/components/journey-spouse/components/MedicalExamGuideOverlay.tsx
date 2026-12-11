import React from "react";
import { X, Info, ChevronLeft, ArrowRight } from "lucide-react";
import { SafeHtml } from "../../shared/SafeHTML";

interface MedicalExamGuideOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  medicalGuideIdx: number;
  setMedicalGuideIdx: (idx: number) => void;
  currentStep: any;
}

export const MedicalExamGuideOverlay: React.FC<MedicalExamGuideOverlayProps> = ({
  isOpen,
  onClose,
  medicalGuideIdx,
  setMedicalGuideIdx,
  currentStep,
}) => {
  if (!isOpen || currentStep?.tool_data?.type !== "medical_exam_guide") return null;

  const s = (currentStep.tool_data as any).tutorial[medicalGuideIdx];
  const isFirst = medicalGuideIdx === 0;
  const isLast = medicalGuideIdx === (currentStep.tool_data as any).tutorial.length - 1;

  return (
    <div className="fixed inset-0 z-200 bg-background flex flex-col animate-in slide-in-from-bottom duration-280 font-sans">
      {/* Topbar */}
      <div className="flex items-center p-[18px_24px] border-b border-border gap-[16px] shrink-0">
        <button
          onClick={onClose}
          className="w-[36px] h-[36px] rounded-full bg-muted flex items-center justify-center transition-colors hover:bg-muted/80 group"
        >
          <X size={16} strokeWidth={2} className="text-foreground/80 group-hover:text-foreground" />
        </button>
        <div className="flex-1 h-1.25 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-linear-to-r from-primary to-primary/70 transition-all duration-400"
            style={{
              width: `${((medicalGuideIdx + 1) / (currentStep.tool_data as any).tutorial.length) * 100}%`,
            }}
          />
        </div>
        <div className="text-[12px] font-medium text-muted-foreground shrink-0">
          {medicalGuideIdx + 1} / {(currentStep.tool_data as any).tutorial.length}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center p-[48px_24px_40px]">
        <div className="w-full max-w-[580px] flex flex-col">
          <div className="text-[11px] font-bold tracking-widest uppercase text-primary mb-[14px]">
            Medical Exam Guide · {s.label}
          </div>
          <h2 className="text-[clamp(20px,3.2vw,26px)] text-foreground mb-[8px] leading-[1.3]">
            {s.heading}
          </h2>
          <p className="text-[14px] text-foreground/80 leading-[1.7] mb-[22px]">{s.instruction}</p>

          <div className="w-full border-[1.5px] border-border rounded-xl overflow-hidden mb-[18px] bg-muted/40 shadow-sm">
            <div className="bg-muted/70 border-b border-border p-[10px_14px] flex items-center gap-[6px]">
              <div className="w-[9px] h-[9px] rounded-full bg-red-400" />
              <div className="w-[9px] h-[9px] rounded-full bg-amber-400" />
              <div className="w-[9px] h-[9px] rounded-full bg-emerald-400" />
              <div className="ml-auto text-[10px] font-bold uppercase tracking-[0.07em] text-muted-foreground">
                {s.vlabel}
              </div>
            </div>
            <SafeHtml className="p-[18px] medical-mock-visual" html={s.visual} />
          </div>

          {s.note && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-[11px_14px] flex gap-2.5 mb-[18px]">
              <Info size={16} className="text-amber-700 dark:text-amber-300 shrink-0 mt-[2px]" />
              <span className="text-[13px] text-amber-800 dark:text-amber-200 leading-[1.55]">{s.note}</span>
            </div>
          )}

          <div className="flex gap-[10px]">
            {!isFirst && (
              <button
                onClick={() => setMedicalGuideIdx(medicalGuideIdx - 1)}
                className="p-[12px_20px] bg-card border-[1.5px] border-border rounded-lg text-[14px] font-medium text-foreground/80 hover:border-foreground/50 transition-all flex items-center gap-2"
              >
                <ChevronLeft size={16} /> Back
              </button>
            )}
            <button
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  setMedicalGuideIdx(medicalGuideIdx + 1);
                }
              }}
              className={`flex-1 p-[12px_20px] text-white border-none rounded-lg text-[14px] font-bold transition-all flex items-center justify-center gap-2 ${
                isLast ? "bg-emerald-700 hover:bg-emerald-800" : "bg-primary hover:bg-primary/90"
              }`}
            >
              {isLast ? (
                "Done, return to step"
              ) : (
                <>
                  Next <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
