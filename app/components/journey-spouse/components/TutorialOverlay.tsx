import React from "react";
import { X } from "lucide-react";
import Image from "next/image";
import { ZoomableGuideImage } from "@/app/components/shared/ZoomableGuideImage";
import { TutorialVideo } from "@/app/components/shared/TutorialVideo";
import { TutorialStepData } from "@/app/(tools)/(visa)/visa-category/[visa-journey]/components/types";
import { USCIS_TUTORIAL_STEPS } from "../UscisTutorialData";
import { HOUSEHOLD_TUTORIAL_STEPS } from "../HouseholdTutorialData";
import { SafeHtml } from "../../shared/SafeHTML";

interface TutorialOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  tutorialIdx: number;
  setTutorialIdx: (idx: number) => void;
  tutorialPath: "household_member" | "joint_sponsor" | null;
  setTutorialPath: (path: "household_member" | "joint_sponsor" | null) => void;
  useCeacGuideData: boolean;
  setUseCeacGuideData: (use: boolean) => void;
  currentStep: any;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  isOpen,
  onClose,
  tutorialIdx,
  setTutorialIdx,
  tutorialPath,
  setTutorialPath,
  useCeacGuideData,
  setUseCeacGuideData,
  currentStep,
}) => {
  if (!isOpen) return null;

  const tool = currentStep?.tool_data;
  const dynamicStepsRaw = tool?.tutorial_steps;

  let dynamicSteps: any[] | null = null;
  let commonSteps: any[] | null = null;
  let isDynamic = false;
  const effectivePath = tutorialPath || "household_member";

  if (dynamicStepsRaw) {
    if (Array.isArray(dynamicStepsRaw)) {
      dynamicSteps = dynamicStepsRaw;
      isDynamic = dynamicStepsRaw.length > 0;
    } else if (typeof dynamicStepsRaw === "object") {
      const rawSteps = dynamicStepsRaw as any;
      if (Array.isArray(rawSteps.common)) {
        commonSteps = rawSteps.common;
      }
      const branchSteps = rawSteps[effectivePath];
      if (tutorialPath && Array.isArray(commonSteps) && Array.isArray(branchSteps)) {
        dynamicSteps = [...commonSteps, ...branchSteps];
      } else if (Array.isArray(commonSteps) && !tutorialPath) {
        dynamicSteps = commonSteps;
      } else {
        dynamicSteps = branchSteps;
      }
      isDynamic = !!(dynamicSteps && dynamicSteps.length > 0);
    }
  }

  const steps =
    isDynamic && dynamicSteps
      ? dynamicSteps
      : tool?.type === "household_member"
        ? HOUSEHOLD_TUTORIAL_STEPS
        : USCIS_TUTORIAL_STEPS;

  const currentTutStep = steps[tutorialIdx];
  const branchChoiceActive =
    !tutorialPath && Array.isArray(commonSteps) && tutorialIdx === commonSteps.length - 1;

  // Specific rendering for Step 1.2 CEAC Guide if needed
  if (useCeacGuideData && currentStep?.step_key === "step_1_2") {
    const ceacSteps = (currentStep as any).tool_data?.ceac_steps || [];
    const ceacTutStep = ceacSteps[tutorialIdx];
    if (!ceacTutStep) return null;

    return (
      <div className="fixed inset-0 bg-background z-[120] flex flex-col animate-in slide-in-from-bottom-[18px] duration-[0.28s] ease-in-out">
        <div className="flex items-center h-[54px] sm:h-[72px] border-b border-border px-3.5 sm:px-6 gap-3 sm:gap-4 shrink-0 bg-background">
          <button
            onClick={() => {
              onClose();
              setUseCeacGuideData(false);
            }}
            className="w-9 h-9 rounded-full bg-muted border-none flex items-center justify-center text-muted-foreground hover:bg-primary/30 transition-all cursor-pointer"
          >
            <X size={16} strokeWidth={2} />
          </button>

          <div className="flex-1 h-[5px] bg-primary/30 rounded-[10px] overflow-hidden">
            <div
              className="h-full bg-linear-to-r from-primary to-primary rounded-[10px] transition-all duration-[0.4s] ease-out"
              style={{
                width: `${((tutorialIdx + 1) / ceacSteps.length) * 100}%`,
              }}
            />
          </div>

          <div className="text-[12px] font-medium text-muted-foreground whitespace-nowrap shrink-0">
            {tutorialIdx + 1} / {ceacSteps.length}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto bg-background p-[48px_24px_40px] flex flex-col items-center">
          <div className="w-full max-w-[580px] flex flex-col">
            <div className="text-[11px] font-semibold tracking-widest uppercase text-primary mb-4">
              {ceacTutStep.label}
            </div>
            <h2 className="text-[clamp(20px,3.2vw,26px)] font-black text-foreground mb-2 leading-[1.3]">
              {ceacTutStep.heading}
            </h2>
            <SafeHtml
  className="text-[14px] text-muted-foreground leading-[1.7] mb-5"
  html={ceacTutStep.instruction}
/>

            {ceacTutStep.choiceOptions ? (
              <div className="mb-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-2">
                  {ceacTutStep.vlabel}
                </div>
                <div className="text-[15px] text-muted-foreground leading-[1.65] mb-4">
                  Select the person you are adding so Rahvana can continue with the correct branch.
                </div>
              </div>
            ) : (
              <div className="w-full rounded-[10px] overflow-hidden border-[1.5px] border-border mb-5 shadow-xs bg-muted/30">
                <div className="bg-muted border-b border-border h-[34px] flex items-center px-[14px] gap-[7px]">
                  <div className="w-[10px] h-[10px] rounded-full bg-red-400" />
                  <div className="w-[10px] h-[10px] rounded-full bg-amber-400" />
                  <div className="w-[10px] h-[10px] rounded-full bg-emerald-400" />
                  <div className="flex-1 h-[20px] bg-background rounded-[5px] border border-border ml-[10px] flex items-center px-[10px]">
                    <span className="text-[10px] text-muted-foreground font-mono">ceac.state.gov</span>
                  </div>
                </div>

                <div
                  className="relative w-full p-[24px_28px] flex flex-col items-center justify-center overflow-hidden"
                  style={{ aspectRatio: "4/3" }}
                >
                  <div className="absolute inset-0 flex flex-col gap-[16px] px-[24px] py-[28px] items-center justify-center">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground bg-primary/10 border border-primary/20 rounded-full px-[12px] py-[4px] shrink-0">
                      {ceacTutStep.vlabel}
                    </span>
                    <div className="text-[18px] font-semibold text-foreground text-center leading-snug">
                      {ceacTutStep.heading}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {branchChoiceActive && (currentTutStep as any).choiceOptions && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[12px] mb-5">
                {(currentTutStep as any).choiceOptions.map((option: any) => {
                  const isHousehold = option.path === "household_member";
                  return (
                    <button
                      key={option.path}
                      onClick={() => {
                        setTutorialPath(option.path);
                        setTutorialIdx(commonSteps?.length || 0);
                      }}
                      className={`group relative overflow-hidden text-left rounded-[18px] border-[1.5px] p-[16px_16px_15px] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                        isHousehold
                          ? "border-emerald-500/30 bg-emerald-500/10 hover:border-emerald-500/50"
                          : "border-blue-500/30 bg-blue-500/10 hover:border-blue-500/50"
                      }`}
                    >
                      <div
                        className={`absolute left-0 top-0 h-full w-[4px] ${
                          isHousehold ? "bg-emerald-600" : "bg-blue-600"
                        }`}
                      />
                      <div className="flex items-start justify-between gap-4 pl-2.5">
                        <div>
                          <div className="text-[15px] font-semibold text-foreground leading-tight">
                            {option.label}
                          </div>
                          <div className="text-[12px] text-muted-foreground mt-1.5 leading-[1.55] max-w-[250px]">
                            {isHousehold
                              ? "Use this when the person lives with the petitioner and their income will be counted as a household member."
                              : "Use this when the person is a separate sponsor meeting the income requirement on their own."}
                          </div>
                        </div>
                        <div
                          className={`mt-0.5 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border text-[16px] font-semibold ${
                            isHousehold
                              ? "border-emerald-500/30 bg-card text-emerald-700 dark:text-emerald-400"
                              : "border-blue-500/30 bg-card text-blue-600 dark:text-blue-400"
                          }`}
                        >
                          →
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {ceacTutStep.note && (
              <div className="bg-emerald-500/10 border-l-4 border-emerald-600 p-[12px_14px] rounded-[4px] mb-5">
                <div className="text-[12px] text-foreground/85 leading-[1.6]">{ceacTutStep.note}</div>
              </div>
            )}

            <div className="flex items-center justify-center py-[20px]">
              <div className="w-full flex gap-[10px] items-center">
                {tutorialIdx > 0 && (
                  <button
                    onClick={() => setTutorialIdx(tutorialIdx - 1)}
                    className="p-[13px_22px] bg-transparent text-foreground border-[1.5px] border-border rounded-[10px] font-sans text-[14px] font-medium cursor-pointer transition-all hover:bg-muted"
                  >
                    ← Back
                  </button>
                )}
                {branchChoiceActive ? (
                  <button
                    onClick={() => setTutorialIdx(commonSteps?.length || 0)}
                    className="flex-1 p-[13px_22px] bg-primary text-white border-none rounded-[10px] font-sans text-[14px] font-semibold cursor-pointer transition-all hover:bg-primary/80 hover:-translate-y-px active:translate-y-0 text-center"
                  >
                    Continue after choosing
                  </button>
                ) : tutorialIdx < ceacSteps.length - 1 ? (
                  <button
                    onClick={() => setTutorialIdx(tutorialIdx + 1)}
                    className="flex-1 p-[13px_22px] bg-primary text-white border-none rounded-[10px] font-sans text-[14px] font-semibold cursor-pointer transition-all hover:bg-primary/80 hover:-translate-y-px active:translate-y-0 text-center"
                  >
                    Next →
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      onClose();
                      setUseCeacGuideData(false);
                    }}
                    className="flex-1 p-[13px_22px] bg-emerald-700 text-white border-none rounded-[10px] font-sans text-[14px] font-semibold cursor-pointer transition-all hover:bg-emerald-800 hover:-translate-y-px text-center"
                  >
                    Done, return to step
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-background z-[120] flex flex-col animate-in slide-in-from-bottom-[18px] duration-[0.28s] ease-in-out">
      {/* Tutorial Topbar */}
      <div className="flex items-center h-[54px] sm:h-[72px] border-b border-border px-3.5 sm:px-6 gap-3 sm:gap-4 shrink-0 bg-background">
        <button
          onClick={() => {
            onClose();
            setTutorialPath(null);
            setUseCeacGuideData(false);
          }}
          className="w-9 h-9 rounded-full bg-muted border-none flex items-center justify-center text-muted-foreground hover:bg-primary/30 transition-all cursor-pointer"
        >
          <X size={16} strokeWidth={2} />
        </button>

        <div className="flex-1 h-[5px] bg-primary/30 rounded-[10px] overflow-hidden">
          <div
            className="h-full bg-linear-to-r from-primary to-primary rounded-[10px] transition-all duration-[0.4s] ease-out"
            style={{
              width: `${((tutorialIdx + 1) / steps.length) * 100}%`,
            }}
          />
        </div>

        <div className="text-[12px] font-medium text-muted-foreground whitespace-nowrap shrink-0">
          {tutorialIdx + 1} / {steps.length}
        </div>
      </div>

      {/* Tutorial Body */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-background p-[48px_24px_40px] flex flex-col items-center">
        <div className="w-full max-w-[580px] flex flex-col">
          <div className="text-[11px] font-semibold tracking-widest uppercase text-primary mb-4">
            {isDynamic ? currentTutStep.label : (currentTutStep as any).label}
          </div>
          <h2 className="text-[clamp(20px,3.2vw,26px)] font-black text-foreground mb-2 leading-[1.3]">
            {currentTutStep.heading}
          </h2>
          <SafeHtml
  className="text-[14px] text-muted-foreground leading-[1.7] mb-5"
  html={currentTutStep.instruction}
/>

          {/* Screenshot Block */}
          {isDynamic ? (
            /* Dynamic steps: browser chrome + structured visual */
            <div className="w-full rounded-[10px] overflow-hidden border-[1.5px] border-border mb-5 shadow-xs">
              {/* Browser Chrome Bar */}
              <div className="bg-muted border-b border-border h-[34px] flex items-center px-[14px] gap-[7px]">
                <div className="w-[10px] h-[10px] rounded-full bg-red-400" />
                <div className="w-[10px] h-[10px] rounded-full bg-amber-400" />
                <div className="w-[10px] h-[10px] rounded-full bg-emerald-400" />
                <div className="flex-1 h-[20px] bg-background rounded-[5px] border border-border ml-[10px] flex items-center px-[10px]">
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {(currentTutStep as TutorialStepData).url}
                  </span>
                </div>
              </div>

              {/* Content Area — aspectRatio only, no minHeight */}
              <div className="relative w-full bg-muted/30" style={{ aspectRatio: "4/3" }}>
                {(currentTutStep as TutorialStepData).media?.src ? (
                  (currentTutStep as TutorialStepData).media?.type === "video" ? (
                    <TutorialVideo
                      key={(currentTutStep as TutorialStepData).media?.src!}
                      src={(currentTutStep as TutorialStepData).media?.src!}
                      poster={(currentTutStep as TutorialStepData).videoMeta?.poster}
                      alt={(currentTutStep as TutorialStepData).screenTitle}
                    />
                  ) : (
                    <ZoomableGuideImage
                      key={(currentTutStep as TutorialStepData).media?.src!}
                      src={(currentTutStep as TutorialStepData).media?.src!}
                      alt={(currentTutStep as TutorialStepData).screenTitle}
                      fill
                      sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                      quality={95}
                      priority={tutorialIdx === 0}
                    />
                  )
                ) : (currentTutStep as TutorialStepData).video ? (
                  <TutorialVideo
                    src={(currentTutStep as TutorialStepData).video!}
                    poster={(currentTutStep as TutorialStepData).videoMeta?.poster}
                    alt={(currentTutStep as TutorialStepData).screenTitle}
                  />
                ) : (currentTutStep as TutorialStepData).screenshot ? (
                  <Image
                    src={(currentTutStep as TutorialStepData).screenshot!}
                    alt={(currentTutStep as TutorialStepData).screenTitle}
                    fill
                    className="object-contain"
                    sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                    quality={95}
                    priority={tutorialIdx === 0}
                  />
                ) : (
                  /* Fallback placeholder — absolute to fill ratio box */
                  <div className="absolute inset-0 flex flex-col gap-[16px] px-[24px] py-[28px] items-center justify-center overflow-hidden">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground bg-primary/10 border border-primary/20 rounded-full px-[12px] py-[4px] shrink-0">
                      {(currentTutStep as TutorialStepData).ss_label}
                    </span>

                    <div className="text-[18px] font-semibold text-foreground text-center leading-snug">
                      {(currentTutStep as TutorialStepData).ss_headline ||
                        (currentTutStep as TutorialStepData).screenTitle}
                    </div>

                    {((currentTutStep as TutorialStepData).ss_desc ||
                      (currentTutStep as TutorialStepData).screenDesc) && (
                      <div className="text-[13px] text-muted-foreground leading-[1.55] bg-muted/40 border-l-[3px] border-border pl-[12px] py-[8px] text-center">
                        {(currentTutStep as TutorialStepData).ss_desc ||
                          (currentTutStep as TutorialStepData).screenDesc}
                      </div>
                    )}

                    {(currentTutStep as TutorialStepData).ss_highlight && (
                      <div className="px-[16px] py-[12px] bg-blue-500/10 border-[1.5px] border-blue-500/25 rounded-[10px] text-[13px] font-semibold text-primary text-center">
                        ✓ {(currentTutStep as TutorialStepData).ss_highlight}
                      </div>
                    )}

                    {(currentTutStep as TutorialStepData).fields &&
                      (currentTutStep as TutorialStepData).fields!.length > 0 && (
                        <div className="flex flex-col gap-[8px] w-full max-w-[320px]">
                          {(currentTutStep as TutorialStepData).fields!.map((field, idx) =>
                            field.type === "btn" ? (
                              <div
                                key={idx}
                                className="w-full px-[16px] py-[10px] bg-blue-600 text-white border-none rounded-[8px] text-[13px] font-semibold cursor-default opacity-90 text-center"
                              >
                                {field.label}
                              </div>
                            ) : (
                              <div key={idx} className="flex flex-col gap-[4px]">
                                {field.label && (
                                  <label className="text-[12px] font-medium text-muted-foreground">
                                    {field.label}
                                  </label>
                                )}
                                <input
                                  type={field.isPassword ? "password" : "text"}
                                  placeholder={field.placeholder}
                                  disabled
                                  className="w-full px-[12px] py-[8px] border border-border rounded-[6px] text-[13px] bg-muted text-muted-foreground"
                                />
                              </div>
                            )
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>

              {/* Caption Bar */}
              <div
                className={`p-[8px_14px_10px] border-t text-[11px] leading-normal ${
                  (currentTutStep as TutorialStepData).caption_class === "success"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-medium"
                    : "bg-card border-border text-muted-foreground"
                }`}
              >
                {(currentTutStep as TutorialStepData).caption}
              </div>
            </div>
          ) : (
            /* Static USCIS steps */
            <div className="w-full bg-muted/30 border-[1.5px] border-border rounded-[10px] overflow-hidden mb-5 flex flex-col">
              {/* Browser Chrome Bar */}
              <div className="bg-muted border-b border-border h-[32px] flex items-center px-[14px] gap-[7px]">
                <div className="w-[10px] h-[10px] rounded-full bg-red-400" />
                <div className="w-[10px] h-[10px] rounded-full bg-amber-400" />
                <div className="w-[10px] h-[10px] rounded-full bg-emerald-400" />
                <div className="flex-1 h-[18px] bg-background rounded-[4px] border border-border ml-[8px] flex items-center px-[10px]">
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {(currentTutStep as any).url}
                  </span>
                </div>
              </div>

              {/* Content Area — aspectRatio only, no minHeight */}
              <div className="relative w-full bg-muted/30" style={{ aspectRatio: "4/3" }}>
                {(currentTutStep as any).media?.src ? (
                  (currentTutStep as any).media.type === "img" ? (
                    <ZoomableGuideImage
                      key={(currentTutStep as any).media.src}
                      src={(currentTutStep as any).media.src!}
                      alt={(currentTutStep as any).screenTitle}
                      fill
                      sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                      quality={95}
                      priority
                    />
                  ) : (
                    <TutorialVideo
                      key={(currentTutStep as any).media.src}
                      src={(currentTutStep as any).media.src!}
                      poster={(currentTutStep as any).videoMeta?.poster}
                      alt={(currentTutStep as any).screenTitle}
                    />
                  )
                ) : (
                  /* Fallback placeholder — absolute to fill ratio box */
                  <div className="absolute inset-0 flex flex-col gap-[16px] px-[24px] py-[12px] items-center justify-center overflow-hidden">
                    <div className="text-[18px] font-semibold text-foreground text-center leading-snug">
                      {(currentTutStep as any).ss_headline || (currentTutStep as any).screenTitle}
                    </div>

                    {((currentTutStep as any).ss_desc || (currentTutStep as any).screenDesc) && (
                      <div className="text-[13px] text-muted-foreground leading-[1.55] bg-muted/40 border-l-[3px] border-border pl-[12px] py-[8px] text-center">
                        {(currentTutStep as any).ss_desc || (currentTutStep as any).screenDesc}
                      </div>
                    )}

                    {Array.isArray((currentTutStep as any)?.fields) &&
                      ((currentTutStep as any)?.fields?.length ?? 0) > 0 && (
                        <div className="flex flex-col gap-[8px] w-full max-w-[320px]">
                          {((currentTutStep as any)?.fields ?? []).map((field: any, idx: number) =>
                            field?.type === "btn" ? (
                              <div
                                key={idx}
                                className="w-full px-[22px] py-[10px] bg-blue-600 text-white border-none rounded-[8px] text-[13px] font-semibold cursor-default opacity-90 text-center"
                              >
                                {field.label}
                              </div>
                            ) : (
                              <div key={idx} className="flex flex-col gap-[4px]">
                                {field.label && (
                                  <label className="text-[12px] font-medium text-muted-foreground">
                                    {field.label}
                                  </label>
                                )}
                                <input
                                  type={field.isPassword ? "password" : "text"}
                                  placeholder={field.placeholder}
                                  disabled
                                  className="w-full px-[12px] py-[8px] border border-border rounded-[6px] text-[13px] bg-muted text-muted-foreground"
                                />
                              </div>
                            )
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Note Block */}
          {((isDynamic && (currentTutStep as TutorialStepData).note) ||
            (!isDynamic && (currentTutStep as any).note)) && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-[10px] p-[12px_15px] mb-[22px]">
              <div className="text-[13px] text-amber-700 dark:text-amber-400 leading-[1.55]">
                {isDynamic ? (
                  (currentTutStep as TutorialStepData).note
                ) : (
                  <SafeHtml html={(currentTutStep as any).note!} />
                )}
              </div>
            </div>
          )}

          {/* Nav buttons */}
          <div className="flex gap-[10px] items-center pb-2">
            {tutorialIdx > 0 && (
              <button
                onClick={() => setTutorialIdx(tutorialIdx - 1)}
                className="p-[13px_22px] bg-transparent text-foreground border-[1.5px] border-border rounded-[10px] font-sans text-[14px] font-medium cursor-pointer transition-all hover:bg-muted"
              >
                ← Back
              </button>
            )}
            {tutorialIdx < steps.length - 1 ? (
              <button
                onClick={() => setTutorialIdx(tutorialIdx + 1)}
                className="flex-1 p-[13px_22px] bg-primary text-white border-none rounded-[10px] font-sans text-[14px] font-semibold cursor-pointer transition-all hover:bg-primary/80 hover:-translate-y-px active:translate-y-0 text-center"
              >
                Next →
              </button>
            ) : (
              <button
                onClick={onClose}
                className="flex-1 p-[13px_22px] bg-emerald-700 text-white border-none rounded-[10px] font-sans text-[14px] font-semibold cursor-pointer transition-all hover:bg-emerald-800 hover:-translate-y-px text-center"
              >
                Done, return to step
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
