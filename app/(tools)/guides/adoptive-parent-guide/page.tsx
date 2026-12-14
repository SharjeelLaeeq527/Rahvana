"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import WizardHeader from "../../../components/guides/WizardHeader";
import WizardSidebar from "../../../components/guides/WizardSidebar";
import WizardInfoPanel, { InfoPanelData } from "../../../components/guides/WizardInfoPanel";
import { NarrativeModal } from "../../(visa)/221g-action-planner/components/NarrativeModal";
import { type WizardState, WizardStepId } from "@/types/guide-wizard";
import guideData from "@/data/adoption-guide-data.json";
import { ArrowLeft, ArrowRight, Check, AlertTriangle, Info, CheckCircle2 } from "lucide-react";
import { Loader } from "@/components/ui/spinner";

import FeedbackButton from "@/app/components/FeedbackButton";
import { useWizardSession } from "@/lib/guides/useWizardSession";
import { useGuideUpload } from "@/lib/guides/useGuideUpload";
import { useGuideSave } from "@/lib/guides/useGuideSave";
import { useGuideFeedback } from "@/lib/guides/useGuideFeedback";
import { NavigationGuard } from "@/lib/guides/useNavigationGuard";
import { useLanguage } from "@/app/context/LanguageContext";

const STEP_IDS: WizardStepId[] = [
  "document_need",
  "roadmap",
  "translation_standards" as WizardStepId,
  "validation",
];

const STEP_LABELS: Record<string, string> = {
  document_need: "Eligibility Check",
  roadmap: "Required Documents",
  translation_standards: "Translation Standards",
  validation: "Review & Finalize",
};

const INFO_PANEL_KEYS: Record<string, string> = {
  document_need: "document_need",
  roadmap: "roadmap",
  translation_standards: "translation_standards",
  validation: "validation",
};

const AdoptionGuidePage = () => {
  const { isUrdu } = useLanguage();
  const [currentStep, setCurrentStep] = useState(0);
  const [highestReachedStep, setHighestReachedStep] = useState(0);
  const [showWhatsThis, setShowWhatsThis] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(
    typeof window !== "undefined" && localStorage.getItem("dont_show_adoption_welcome") === "true"
  );
  const [isSaved, setIsSaved] = useState(false);
  const [navigationHandled, setNavigationHandled] = useState(false);

  const [state, setState] = useState<WizardState>({
    documentNeed: { placementType: "", childAge: "", rulesMet: "" },
    ageCategory: null,
    birthSetting: null,
    province: null,
    district: null,
    city: null,
    checkedDocuments: [],
    validationChecks: [],
    uploadedFile: false,
    savedOffice: null,
  });

  const [isUploading, setIsUploading] = useState(false);
  const hasInitializedModal = useRef(false);

  const { saveWizardStep, session, loading } = useWizardSession(
    "adoptive-parent-guide",
    state,
    setState,
    STEP_IDS as string[],
    setCurrentStep,
    (prev, stepsData) => {
      // Restore state from database progress
      const docNeed = stepsData.document_need || prev.documentNeed;
      const checkedDocs = stepsData.roadmap?.checkedDocuments || prev.checkedDocuments;
      const valChecks = stepsData.validation?.checks || prev.validationChecks;
      const uploaded = stepsData.validation?.uploaded || prev.uploadedFile;

      return {
        ...prev,
        documentNeed: typeof docNeed === "string" ? JSON.parse(docNeed) : docNeed,
        checkedDocuments: checkedDocs,
        validationChecks: valChecks,
        uploadedFile: uploaded,
      };
    }
  );

  const { uploadFile: uploadFileHook } = useGuideUpload();
  const { submitFeedback: submitFeedbackHook } = useGuideFeedback();
  const { saveGuide, saving } = useGuideSave();

  // Wrapper functions for hook handlers
  const handleUploadFile = async (file: File) => {
    setIsUploading(true);
    try {
      await uploadFileHook(file, "adoptive-parent-guide", "validation");
      setState((s) => ({ ...s, uploadedFile: true }));
      saveWizardStep("validation", {
        checks: state.validationChecks,
        uploaded: true,
      });
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmitFeedback = async (
    feedbackType: string,
    description: string,
    attachment?: File
  ) => {
    await submitFeedbackHook(
      "adoptive-parent-guide",
      currentStepId as string,
      feedbackType,
      description,
      attachment
    );
  };

  const hasProgress = useMemo(() => {
    const answers = state.documentNeed as Record<string, string> | null;
    const hasAnswers = !!(answers?.placementType || answers?.childAge || answers?.rulesMet);
    return (
      currentStep > 0 ||
      hasAnswers ||
      state.checkedDocuments.length > 0 ||
      state.validationChecks.length > 0 ||
      state.uploadedFile
    );
  }, [currentStep, state]);

  useEffect(() => {
    if (!session) return;
    if (hasInitializedModal.current) return;
    hasInitializedModal.current = true;

    const localHide =
      typeof window !== "undefined" &&
      localStorage.getItem("dont_show_adoption_welcome") === "true";

    if (!session.hide_intro_modal && !localHide) {
      setShowWhatsThis(true);
    } else {
      setShowWhatsThis(false);
    }
  }, [session]);

  const handleCloseIntro = () => {
    if (dontShowAgain && typeof window !== "undefined") {
      localStorage.setItem("dont_show_adoption_welcome", "true");
    }
    setShowWhatsThis(false);
  };

  useEffect(() => {
    setHighestReachedStep((prev) => Math.max(prev, currentStep));
  }, [currentStep]);

  useEffect(() => {
    if (session?.saved) {
      setIsSaved(true);
    }
  }, [session]);

  // Before unload confirmation
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const answers = state.documentNeed as Record<string, string> | null;
      const hasAnyInput = !!(answers?.placementType || answers?.childAge || answers?.rulesMet);

      if ((currentStep > 0 || hasAnyInput) && !isSaved) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [currentStep, state.documentNeed, isSaved]);

  const currentStepId = STEP_IDS[currentStep];
  const infoPanelKey = INFO_PANEL_KEYS[currentStepId as string];
  const infoPanelData = (guideData.wizard.info_panel as any)[
    infoPanelKey
  ] as unknown as InfoPanelData;

  const canGoNext = (): boolean => {
    switch (currentStepId) {
      case "document_need": {
        const answers = state.documentNeed as Record<string, string> | null;
        return !!(
          answers?.placementType &&
          answers?.childAge &&
          answers?.rulesMet &&
          answers.childAge !== "over16" &&
          answers.rulesMet !== "no"
        );
      }
      case "roadmap":
        return true;
      case "translation_standards":
        return true;
      case "validation":
        return false;
      default:
        return false;
    }
  };

  const goNext = () => {
    if (currentStep < STEP_IDS.length - 1 && canGoNext()) {
      setCurrentStep(currentStep + 1);
    }
  };

  const goBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  // Eligibility answer handler
  const handleEligibilitySelect = (qId: string, optId: string) => {
    const prevAnswers = (state.documentNeed as Record<string, string>) || {};
    const newAnswers = { ...prevAnswers, [qId]: optId };
    setState((s) => ({
      ...s,
      documentNeed: newAnswers,
    }));
    saveWizardStep("document_need", JSON.stringify(newAnswers));
  };

  // Document checklist handler
  const handleToggleDoc = (docId: string) => {
    const newDocs = state.checkedDocuments.includes(docId)
      ? state.checkedDocuments.filter((d) => d !== docId)
      : [...state.checkedDocuments, docId];

    setState((s) => ({
      ...s,
      checkedDocuments: newDocs,
    }));
    saveWizardStep("roadmap", { checkedDocuments: newDocs });
  };

  // Validation checks handler
  const handleToggleValidationCheck = (label: string) => {
    const newChecks = state.validationChecks.includes(label)
      ? state.validationChecks.filter((c) => c !== label)
      : [...state.validationChecks, label];

    setState((s) => ({
      ...s,
      validationChecks: newChecks,
    }));
    saveWizardStep("validation", {
      checks: newChecks,
      uploaded: state.uploadedFile,
    });
  };

  const renderStepContent = () => {
    const answers = (state.documentNeed as Record<string, string>) || {};
    const qualifies = answers.childAge === "under16" && answers.rulesMet === "yes";
    const showResults = !!(answers.placementType && answers.childAge && answers.rulesMet);

    switch (currentStepId) {
      case "document_need":
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
            <div>
              <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-strong">
                Determine Adoptive Parent Qualification
              </h2>
              <p className="text-sm text-subtle">
                USCIS applies U.S. law to evaluate guardianships and adoptions from Pakistan.
                Complete these checks to review your eligibility status.
              </p>
            </div>

            {/* Question 1 */}
            <div className="rounded-2xl border border-line bg-surface-sunken/50 p-6">
              <h3 className="mb-4 flex items-start gap-2 text-base font-bold text-strong">
                <span className="mt-0.5 flex h-6 min-h-6 w-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-rahvana-primary text-xs leading-none font-bold text-white">
                  1
                </span>

                <span className="flex-1 leading-6">
                  How was the child placed with the parent in Pakistan?
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("placementType", "guardianship")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.placementType === "guardianship"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">Guardianship Court Order</span>
                  <span className="text-xs leading-normal text-subtle">
                    The child was placed under legal guardianship by a Pakistani court decree.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("placementType", "full_adoption")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.placementType === "full_adoption"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">
                    Full Legal Adoption (Alternative)
                  </span>
                  <span className="text-xs leading-normal text-subtle">
                    A full legal adoption process was completed under applicable rules.
                  </span>
                </button>
              </div>
            </div>

            {/* Question 2 */}
            <div className="rounded-2xl border border-line bg-surface-sunken/50 p-6">
              <h3 className="mb-4 flex items-start gap-2 text-base font-bold text-strong">
                <span className="mt-0.5 flex h-6 min-h-6 w-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-rahvana-primary text-xs leading-none font-bold text-white">
                  2
                </span>

                <span className="flex-1 leading-6">
                  How old was the child when this legal relationship was established?
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("childAge", "under16")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.childAge === "under16"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">Under 16 Years Old</span>
                  <span className="text-xs leading-normal text-subtle">
                    The relationship was legally created before the child&apos;s 16th birthday.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("childAge", "over16")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.childAge === "over16"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">16 Years Old or Older</span>
                  <span className="text-xs leading-normal text-subtle">
                    The relationship was established on or after the child&apos;s 16th birthday.
                  </span>
                </button>
              </div>
            </div>

            {/* Question 3 */}
            <div className="rounded-2xl border border-line bg-surface-sunken/50 p-6">
              <h3 className="mb-4 flex items-start gap-2 text-base font-bold text-strong">
                <span className="mt-0.5 flex h-6 min-h-6 w-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-rahvana-primary text-xs leading-none font-bold text-white">
                  3
                </span>

                <span className="flex-1 leading-6">
                  Have the 2-year legal custody and 2-year co-residence rules been met?
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("rulesMet", "yes")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.rulesMet === "yes"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">
                    Yes, both rules are fully met
                  </span>
                  <span className="text-xs leading-normal text-subtle">
                    The parent has had legal custody and lived together with the child for at least
                    2 full years.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEligibilitySelect("rulesMet", "no")}
                  className={`flex flex-col gap-1 rounded-xl border p-4 text-left transition-all duration-250 ${
                    answers.rulesMet === "no"
                      ? "border-primary bg-brand-soft/50 shadow-sm ring-1 ring-primary"
                      : "border-line bg-surface-raised hover:border-line-strong"
                  }`}
                >
                  <span className="text-sm font-bold text-strong">
                    No, one or both rules are unmet
                  </span>
                  <span className="text-xs leading-normal text-subtle">
                    Custody or co-residence is currently less than 2 years.
                  </span>
                </button>
              </div>
            </div>

            {/* Results alert banner */}
            <AnimatePresence mode="wait">
              {showResults && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col gap-3"
                >
                  {answers.placementType === "guardianship" && (
                    <div className="flex gap-3 rounded-xl border border-info/25 bg-info-soft/40 p-4 text-info">
                      <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" />
                      <div className="flex flex-col gap-0.5 text-xs">
                        <span className="font-bold">Pakistan Guardianship Note</span>
                        <span className="opacity-90">
                          Guardianship alone does not automatically qualify as an adoption. USCIS
                          will evaluate the custody decree to determine if U.S. requirements are
                          satisfied.
                        </span>
                      </div>
                    </div>
                  )}

                  <div
                    className={`flex gap-4 rounded-2xl border p-5 ${
                      qualifies
                        ? "border-success/25 bg-success-soft/40 text-success"
                        : "border-warning/25 bg-warning-soft/40 text-warning"
                    }`}
                  >
                    <div className="mt-0.5">
                      {qualifies ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col gap-1">
                      <span className="text-sm font-bold">
                        {qualifies
                          ? "Relationship Generally Qualifies"
                          : "Adoptive Parent Ineligibility"}
                      </span>
                      <span className="text-xs leading-relaxed opacity-90">
                        {qualifies
                          ? "Based on your selections, the adoptive parent-child relationship meets the timing, custody, and residence requirements under U.S. immigration law."
                          : answers.childAge === "over16"
                            ? "Under U.S. immigration law, adoption petitions are ineligible if the adoption was completed after the child turned 16. Because your case does not meet this requirement, the relationship does not qualify, and the continue button has been disabled."
                            : "U.S. immigration law requires the child to have been in the legal custody of and resided with the adoptive parent for at least 2 years. Since these requirements are not met, the relationship does not qualify, and the continue button has been disabled."}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );

      case "roadmap":
        const docList = [
          {
            id: "court_order",
            name: "Court-Issued Adoption or Guardianship Order",
            desc: "The official court document establishing the legal relationship. Upload the guardianship order if your case involves guardianship.",
            required: true,
          },
          {
            id: "custody_docs",
            name: "Legal Custody Documents",
            desc: "Upload court orders, adoption decrees, or guardianship papers showing that the parent has held legal custody for at least 2 years.",
            required: true,
          },
          {
            id: "residence_proof",
            name: "Evidence of Living Together",
            desc: "School records, medical records, household registries, or other official files showing the parent and child lived together for at least 2 years.",
            required: true,
          },
          {
            id: "birth_cert",
            name: "Child's Birth Certificate (If Available)",
            desc: "Submit the child's original birth certificate if available, alongside court records.",
            required: false,
          },
        ];

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
            <div>
              <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-strong">
                Compile Your Documents
              </h2>
              <p className="text-sm text-subtle">
                You must obtain the following records to substantiate the adoptive parent
                relationship. Check off each document as you acquire it.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {docList.map((doc) => {
                const isChecked = state.checkedDocuments.includes(doc.id);
                return (
                  <div
                    key={doc.id}
                    onClick={() => handleToggleDoc(doc.id)}
                    className={`flex cursor-pointer items-start gap-4 rounded-2xl border p-5 transition-all duration-200 ${
                      isChecked
                        ? "border-primary/40 bg-brand-soft/15"
                        : "border-line bg-surface-raised hover:border-line-strong hover:shadow-md"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isChecked
                          ? "border-primary bg-rahvana-primary text-white"
                          : "border-line-strong bg-surface-raised"
                      }`}
                    >
                      {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </div>
                    <div className="flex-1">
                      <div className="mb-1 flex items-center justify-between gap-4">
                        <span
                          className={`text-sm font-bold ${isChecked ? "text-brand-text" : "text-strong"}`}
                        >
                          {doc.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                            doc.required ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
                          }`}
                        >
                          {doc.required ? "Required" : "If Available"}
                        </span>
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${isChecked ? "text-subtle" : "text-subtle"}`}
                      >
                        {doc.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case "translation_standards":
        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
            <div>
              <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-strong">
                Ensure Translation Standards
              </h2>
              <p className="text-sm text-subtle">
                All foreign-language documents submitted to USCIS must be accompanied by a certified
                English translation following strict statutory guidelines.
              </p>
            </div>

            <div className="flex gap-3 rounded-r-xl border-l-4 border-primary bg-brand-soft/40 p-4">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-text" />
              <p className="text-xs leading-relaxed text-brand-text">
                <strong>CRITICAL RULE:</strong> Do not translate the documents yourself. Even if you
                are bilingual, USCIS requires a third-party certifier to confirm the
                translation&apos;s completeness and accuracy.
              </p>
            </div>

            {/* Steps / checklist of translation rules */}
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
                  1
                </span>
                <div>
                  <h4 className="mb-0.5 text-sm font-bold text-strong">
                    Complete English Translation
                  </h4>
                  <p className="text-xs leading-normal text-subtle">
                    The translation must map word-for-word to the original layout, including seals,
                    stamps, signatures, and margins.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
                  2
                </span>
                <div>
                  <h4 className="mb-0.5 text-sm font-bold text-strong">
                    Translator Certification Statement
                  </h4>
                  <p className="text-xs leading-normal text-subtle">
                    A signed statement stating: &quot;I certify that I am competent to translate
                    from [Language] into English, and that the translation is complete and
                    accurate.&quot;
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand-text">
                  3
                </span>
                <div>
                  <h4 className="mb-0.5 text-sm font-bold text-strong">
                    Translator&apos;s Credentials
                  </h4>
                  <p className="text-xs leading-normal text-subtle">
                    The statement must list the translator&apos;s printed name, signature, date, and
                    contact details (phone, email, and address).
                  </p>
                </div>
              </div>
            </div>

            {/* Document Unavailability Info */}
            <div className="mt-4 rounded-xl border border-line bg-surface-sunken/50 p-4">
              <h4 className="mb-1 text-sm font-bold text-strong">
                If a Required Document Is Unavailable
              </h4>
              <p className="text-xs leading-relaxed text-subtle">
                If you cannot obtain a required document, try to obtain a written statement from the
                issuing authority confirming it is unavailable. If permitted, provide secondary
                evidence supporting the missing information. USCIS reviews secondary evidence on a
                case-by-case basis.
              </p>
            </div>
          </div>
        );

      case "validation":
        const checkItems = [
          "All names are spelled consistently across every document.",
          "Every court document and legal custody order related to the adoption or guardianship is compiled.",
          "Proof of 2-year co-residence (school, medical, or government logs) is attached.",
          "Certified English translations are attached for every foreign-language document.",
        ];

        return (
          <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
            <div>
              <h2 className="mb-2 text-3xl font-extrabold tracking-tight text-strong">
                Review & Finalize
              </h2>
              <p className="text-sm text-subtle">
                Review our checklists to ensure names, dates, and documentation align with USCIS
                policies.
              </p>
            </div>

            <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-sunken/50 p-5">
              <span className="text-xs font-bold tracking-wider text-subtle uppercase">
                Final USCIS Checklist
              </span>
              <div className="flex flex-col gap-3">
                {checkItems.map((item, idx) => {
                  const isChecked = state.validationChecks.includes(item);
                  return (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-start gap-3 text-default select-none"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleValidationCheck(item)}
                        className="mt-1 h-4 w-4 cursor-pointer rounded accent-primary"
                      />
                      <span className="text-xs leading-relaxed">{item}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex gap-4 rounded-2xl border border-danger/25 bg-danger-soft/40 p-5 text-danger">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <div className="flex flex-1 flex-col gap-1">
                <span className="text-sm font-bold">Important Reminder</span>
                <span className="text-xs leading-relaxed opacity-90">
                  Providing these documents does not automatically establish eligibility. USCIS will
                  review your case to determine whether the adoptive parent-child relationship
                  qualifies under U.S. immigration law.
                </span>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface pt-14">
        <Loader size="md" />
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col bg-surface pt-26 ${isUrdu ? "font-urdu-body" : ""}`}
    >
      {/* Header */}
      <WizardHeader onWhatsThis={() => setShowWhatsThis(true)} title={guideData.wizard.title} />

      {/* Grid Layout Container matching other guides */}
      <div className="grid flex-1 grid-cols-1 gap-4 p-4 md:p-6 xl:grid-cols-[320px_minmax(0,1fr)_350px] xl:items-start xl:gap-6">
        {/* Sidebar */}
        <WizardSidebar
          currentStep={STEP_IDS.indexOf(currentStepId)}
          steps={STEP_IDS}
          onStepClick={(stepIndex) => setCurrentStep(stepIndex)}
          stepLabels={STEP_LABELS}
          guideSlug="adoptive-parent-guide"
          onSaveGuide={saveGuide}
          onGuideSaved={() => setIsSaved(true)}
          saving={saving}
          session={session}
          highestReachedStep={highestReachedStep}
        />

        {/* Main Work Area */}
        <main className="relative flex min-w-0 flex-col items-center justify-center p-4 sm:p-6 xl:items-start xl:justify-start xl:overflow-y-auto">
          {/* Subtle grid background pattern */}
          <div
            className="pointer-events-none fixed inset-0 z-0"
            style={{
              backgroundImage:
                "linear-gradient(var(--guide-grid-color) 1px, transparent 1px), linear-gradient(90deg, var(--guide-grid-color) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          <div className="relative z-10 flex min-h-[500px] w-full flex-col items-center justify-start xl:items-start">
            <div className="w-full max-w-full md:max-w-3xl">
              {/* Active Step Content container card */}
              <div className="flex min-h-[420px] flex-col justify-between rounded-3xl border border-line bg-surface-raised p-6 shadow-sm sm:p-10">
                <div>{renderStepContent()}</div>

                {/* Footer Navigation Buttons */}
                <div className="mt-10 flex items-center justify-between border-t border-line pt-6">
                  {currentStep > 0 ? (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={goBack}
                      className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-strong bg-surface-raised px-5 py-2.5 text-xs font-semibold text-default transition-colors hover:bg-surface-sunken"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span className="hidden md:inline-block">Back</span>
                    </motion.button>
                  ) : (
                    <div />
                  )}

                  <span className="text-xs font-semibold text-faint">
                    Step {currentStep + 1} of {STEP_IDS.length}
                  </span>

                  {currentStep < STEP_IDS.length - 1 ? (
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={goNext}
                      disabled={!canGoNext()}
                      className={`flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                        canGoNext()
                          ? "cursor-pointer bg-linear-to-br from-rahvana-primary to-rahvana-primary-light text-white shadow-sm hover:from-rahvana-primary-dark hover:to-rahvana-primary"
                          : "cursor-not-allowed border border-line bg-surface-sunken text-faint"
                      } `}
                    >
                      <span className="hidden md:inline-block">Continue</span>
                      <ArrowRight className="h-4 w-4" />
                    </motion.button>
                  ) : (
                    <div />
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Right Info Panel */}
        <WizardInfoPanel
          data={infoPanelData}
          lastVerified={guideData.wizard.last_verified}
          guideData={guideData as any}
          guideType="other"
        />
      </div>

      {/* Welcome Narrative Modal overlay */}
      <NarrativeModal
        isOpen={showWhatsThis}
        onClose={handleCloseIntro}
        onComplete={handleCloseIntro}
        dontShowAgain={dontShowAgain}
        onDontShowAgainChange={setDontShowAgain}
        variant="adoption"
      />

      {/* Navigation Block Guard */}
      <NavigationGuard
        shouldBlock={hasProgress && !isSaved}
        onSave={async () => {
          await saveGuide("adoptive-parent-guide");
          setIsSaved(true);
        }}
        navigationHandled={navigationHandled}
        setNavigationHandled={setNavigationHandled}
      />

      {/* Floating Feedback Button */}
      <FeedbackButton
        steps={Object.values(STEP_LABELS)}
        currentStepName={STEP_LABELS[currentStepId as string] || ""}
        onSubmit={handleSubmitFeedback}
      />
    </div>
  );
};

export default AdoptionGuidePage;
