"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Info,
  Pencil,
  ShieldAlert,
  Users,
} from "lucide-react";

import WizardHeader from "../../../components/guides/WizardHeader";
import WizardSidebar from "../../../components/guides/WizardSidebar";
import WizardInfoPanel, { InfoPanelData } from "../../../components/guides/WizardInfoPanel";
import SectionTabs from "@/app/components/shared/SectionTabs";

import { NarrativeModal } from "../../(visa)/221g-action-planner/components/NarrativeModal";
import { Loader } from "@/components/ui/spinner";
import FeedbackButton from "@/app/components/FeedbackButton";

import { useWizardSession } from "@/lib/guides/useWizardSession";
import { useGuideSave } from "@/lib/guides/useGuideSave";
import { useGuideFeedback } from "@/lib/guides/useGuideFeedback";
import { NavigationGuard } from "@/lib/guides/useNavigationGuard";
import { useLanguage } from "@/app/context/LanguageContext";

import type { WizardStepId } from "@/types/guide-wizard";
import guideData from "@/data/f4-sibling-relationship.json";

// Types

type RelationshipType = "full" | "maternal_half" | "paternal_half" | "step" | "adopted" | "unsure";

type AnswerValue = string;
type Answers = Record<string, AnswerValue>;

type GuideState = {
  documentNeed: Answers;
  checkedDocuments: string[];
  validationChecks: string[];
  currentQuestionIndex: number;
};

type ExpandedDocumentSection = {
  common: boolean;
  relationship: boolean;
};

type GuideOption = {
  label: string;
  value: string;
  description?: string;
};

type GuideQuestion = {
  id: string;
  number: number;
  title: string;
  description?: string;
  type: "single";
  required?: boolean;
  show_if?: Record<string, string[]>;
  options: GuideOption[];
};

type GuideDocument = {
  id: string;
  name: string;
  description: string;
  required: boolean | "if_applicable" | "supporting";
};

type ReviewCheck = {
  id: string;
  label: string;
};

type ReviewFlag = {
  id: string;
  condition: string;
  severity: "review" | "critical";
  title: string;
  message: string;
};

const GUIDE_SLUG = "f4-sibling-relationship-guide";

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

const INITIAL_STATE: GuideState = {
  documentNeed: {},
  checkedDocuments: [],
  validationChecks: [],
  currentQuestionIndex: 0,
};

// Data helpers
const data = guideData as any;

const isRecord = (value: unknown): value is Record<string, any> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getRelationship = (answers: Answers): RelationshipType | null =>
  (answers.relationship_type as RelationshipType) || null;

/**
 * A question is visible only when every condition in show_if is satisfied.
 *
 * Example:
 * show_if: {
 *   relationship_type: ["paternal_half"],
 *   paternal_birth_status: ["one_or_both_outside"]
 * }
 */
const isQuestionVisible = (question: GuideQuestion, answers: Answers): boolean => {
  if (!question.show_if) return true;

  return Object.entries(question.show_if).every(([answerId, allowedValues]) => {
    const answer = answers[answerId];
    return !!answer && allowedValues.includes(answer);
  });
};

const getVisibleQuestions = (answers: Answers): GuideQuestion[] => {
  const questions = (data.eligibility?.questions || []) as GuideQuestion[];

  return questions.filter((question) => isQuestionVisible(question, answers));
};

/**
 * Remove answers belonging to questions that become hidden after a
 * relationship or parent-answer change.
 */
const removeHiddenAnswers = (answers: Answers): Answers => {
  const nextAnswers = { ...answers };
  const questions = (data.eligibility?.questions || []) as GuideQuestion[];

  let changed = true;

  while (changed) {
    changed = false;

    for (const question of questions) {
      if (
        Object.prototype.hasOwnProperty.call(nextAnswers, question.id) &&
        !isQuestionVisible(question, nextAnswers)
      ) {
        delete nextAnswers[question.id];
        changed = true;
      }
    }
  }

  return nextAnswers;
};

const getRequiredVisibleQuestions = (answers: Answers): GuideQuestion[] =>
  getVisibleQuestions(answers).filter((question) => question.required !== false);

const getRelationshipLabel = (relationship: RelationshipType | null): string => {
  const labels: Record<RelationshipType, string> = {
    full: "Full siblings",
    maternal_half: "Maternal half-siblings",
    paternal_half: "Paternal half-siblings",
    step: "Step-siblings",
    adopted: "Adopted siblings",
    unsure: "Relationship not confirmed",
  };

  return relationship ? labels[relationship] : "Not selected";
};

const getRequirementLabel = (
  required: GuideDocument["required"]
): { label: string; className: string } => {
  if (required === true) {
    return {
      label: "Required",
      className: "bg-danger-soft text-danger",
    };
  }

  if (required === "if_applicable") {
    return {
      label: "If Applicable",
      className: "bg-warning-soft text-warning",
    };
  }

  return {
    label: "Supporting",
    className: "bg-info-soft text-info",
  };
};

const evaluateCondition = (condition: string, answers: Answers): boolean => {
  if (!condition) return false;

  // Supports the simple condition expressions used by review_flags:
  // answer_id == value
  // answer_id == value || answer_id == value

  return condition.split("||").some((part) => {
    const match = part.trim().match(/^([a-zA-Z0-9_]+)\s*==\s*([a-zA-Z0-9_]+)$/);

    if (!match) return false;

    const [, answerId, expectedValue] = match;
    return answers[answerId] === expectedValue;
  });
};

const getActiveReviewFlags = (answers: Answers): ReviewFlag[] => {
  const flags = (data.eligibility?.review_flags || []) as ReviewFlag[];

  return flags.filter((flag) => evaluateCondition(flag.condition, answers));
};

const getEligibilityStatus = (
  answers: Answers
): "incomplete" | "identified" | "review" | "not_qualifying" => {
  const relationship = getRelationship(answers);

  if (!relationship || relationship === "unsure") return "incomplete";

  const requiredQuestions = getRequiredVisibleQuestions(answers);
  const allAnswered = requiredQuestions.every((question) => !!answers[question.id]);

  if (!allAnswered) return "incomplete";

  // A paternal half-sibling born outside marriage may qualify through
  // legitimation or the bona fide father-child relationship route.
  if (relationship === "paternal_half" && answers.paternal_birth_status === "one_or_both_outside") {
    if (
      answers.paternal_out_of_wedlock_route === "not_legitimated" &&
      answers.paternal_bona_fide_relationship === "no"
    ) {
      return "not_qualifying";
    }

    if (
      answers.paternal_out_of_wedlock_route === "unsure" ||
      answers.paternal_bona_fide_relationship === "unsure" ||
      answers.paternal_marriage_history === "possible_overlap" ||
      answers.paternal_marriage_history === "unsure"
    ) {
      return "review";
    }
  }

  if (relationship === "paternal_half" && answers.paternal_birth_status === "unsure") {
    return "review";
  }

  if (relationship === "step" && answers.step_relationship_age === "one_or_both_18") {
    return "not_qualifying";
  }

  if (
    relationship === "step" &&
    (answers.step_marriage_status === "annulled_or_disputed" ||
      answers.step_marriage_status === "unsure" ||
      answers.step_continuing_relationship === "unsure" ||
      answers.step_continuing_relationship === "does_not_continue")
  ) {
    return "review";
  }

  if (relationship === "adopted" && answers.adoption_type === "guardianship_only") {
    return "review";
  }

  if (relationship === "adopted" && answers.adoption_type === "unsure") {
    return "review";
  }

  if (relationship === "adopted" && answers.adoption_age === "18_or_older") {
    return "not_qualifying";
  }

  if (
    relationship === "adopted" &&
    (answers.adoption_age === "unsure" ||
      answers.adoption_custody_residence === "not_met" ||
      answers.adoption_custody_residence === "unsure")
  ) {
    return "review";
  }

  if (relationship === "adopted" && answers.adoption_age === "sibling_exception") {
    // The age exception is narrow and requires confirmation that the
    // natural sibling was adopted by the same parent(s) before age 16.
    return "review";
  }

  return "identified";
};

const getEligibilityResult = (answers: Answers) => {
  const relationship = getRelationship(answers);
  const status = getEligibilityStatus(answers);

  const configuredResult =
    relationship && data.eligibility?.results?.[relationship]
      ? data.eligibility.results[relationship]
      : null;

  if (status === "not_qualifying") {
    return {
      state: "critical",
      title: "A Key Relationship Requirement May Not Be Met",
      body: "Based on your answers, a key requirement may not be satisfied. Additional documents alone may not resolve this issue. Review the applicable law and obtain individual legal advice before relying on this relationship for an F-4 petition.",
    };
  }

  if (status === "review") {
    return {
      state: "review",
      title: "Further Legal Review Needed",
      body: "Your answers identify a relationship route that may require additional legal analysis. Review the relevant records and circumstances carefully. This guide cannot determine whether the relationship qualifies under U.S. immigration law.",
    };
  }

  if (status === "identified" && configuredResult) {
    return {
      state: "success",
      title: configuredResult.title,
      body: configuredResult.body,
    };
  }

  return null;
};

const F4SiblingRelationshipGuidePage = () => {
  const { isUrdu } = useLanguage();

  const [currentStep, setCurrentStep] = useState(0);
  const [highestReachedStep, setHighestReachedStep] = useState(0);
  const [showWhatsThis, setShowWhatsThis] = useState(false);
  const [state, setState] = useState<GuideState>(INITIAL_STATE);
  const [dontShowAgain, setDontShowAgain] = useState(
    typeof window !== "undefined" &&
      localStorage.getItem(`dont_show_${GUIDE_SLUG}_welcome`) === "true"
  );
  const [isSaved, setIsSaved] = useState(false);
  const [navigationHandled, setNavigationHandled] = useState(false);
  const [expandedDocSection, setExpandedDocSection] = useState<ExpandedDocumentSection>({
    common: true,
    relationship: false,
  });
  const [expandedPakistanNotes, setExpandedPakistanNotes] = useState(false);
  const hasInitializedModal = useRef(false);

  // Session persistence
  const { saveWizardStep, session, loading } = useWizardSession(
    GUIDE_SLUG,
    state,
    setState,
    STEP_IDS as string[],
    setCurrentStep,
    (prev, stepsData) => {
      const eligibilityData = stepsData.document_need || prev.documentNeed;

      const checkedDocs = stepsData.roadmap?.checkedDocuments || prev.checkedDocuments;

      const reviewChecks = stepsData.validation?.checks || prev.validationChecks;

      let parsedAnswers: Answers = {};

      try {
        parsedAnswers =
          typeof eligibilityData === "string"
            ? JSON.parse(eligibilityData)
            : isRecord(eligibilityData)
              ? eligibilityData
              : {};
      } catch {
        parsedAnswers = {};
      }

      return {
        ...prev,
        documentNeed: removeHiddenAnswers(parsedAnswers),
        checkedDocuments: Array.isArray(checkedDocs) ? checkedDocs : [],
        validationChecks: Array.isArray(reviewChecks) ? reviewChecks : [],
      };
    }
  );

  const { saveGuide, saving } = useGuideSave();
  const { submitFeedback: submitFeedbackHook } = useGuideFeedback();

  // Derived state
  const currentStepId = STEP_IDS[currentStep];
  const infoPanelKey = INFO_PANEL_KEYS[currentStepId as string];

  const infoPanelData = (data.wizard.info_panel as any)[infoPanelKey] as unknown as InfoPanelData;

  const answers = state.documentNeed || {};
  const relationship = getRelationship(answers);

  const visibleQuestions = useMemo(() => getVisibleQuestions(answers), [answers]);

  const eligibilityStatus = useMemo(() => getEligibilityStatus(answers), [answers]);

  const eligibilityResult = useMemo(() => getEligibilityResult(answers), [answers]);

  const activeReviewFlags = useMemo(() => getActiveReviewFlags(answers), [answers]);

  const hasCompletedEligibility = eligibilityStatus !== "incomplete" && !!relationship;

  const commonDocuments = (data.document_checklists?.common || []) as GuideDocument[];

  const relationshipChecklist = relationship
    ? data.document_checklists?.by_relationship?.[relationship]
    : null;

  const relationshipDocuments = (relationshipChecklist?.documents || []) as GuideDocument[];

  const allVisibleDocuments = useMemo(
    () => [...commonDocuments, ...relationshipDocuments],
    [commonDocuments, relationshipDocuments]
  );

  const finalReviewCommon = (data.final_review?.common_checks || []) as ReviewCheck[];

  const finalReviewRelationship = ((relationship &&
    data.final_review?.relationship_checks?.[relationship]) ||
    []) as ReviewCheck[];

  const allReviewChecks = useMemo(
    () => [...finalReviewCommon, ...finalReviewRelationship],
    [finalReviewCommon, finalReviewRelationship]
  );

  const hasProgress = useMemo(
    () =>
      currentStep > 0 ||
      Object.keys(state.documentNeed || {}).length > 0 ||
      state.checkedDocuments.length > 0 ||
      state.validationChecks.length > 0,
    [currentStep, state]
  );

  // Modal and navigation lifecycle
  useEffect(() => {
    if (!session || hasInitializedModal.current) return;

    hasInitializedModal.current = true;

    const localHide =
      typeof window !== "undefined" &&
      localStorage.getItem(`dont_show_${GUIDE_SLUG}_welcome`) === "true";

    if (!session.hide_intro_modal && !localHide) {
      setShowWhatsThis(true);
    } else {
      setShowWhatsThis(false);
    }
  }, [session]);

  useEffect(() => {
    setHighestReachedStep((previous) => Math.max(previous, currentStep));
  }, [currentStep]);

  useEffect(() => {
    if (session?.saved) setIsSaved(true);
  }, [session]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasProgress && !isSaved) {
        event.preventDefault();
        event.returnValue = "";
        return "";
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasProgress, isSaved]);

  const handleCloseIntro = () => {
    if (dontShowAgain && typeof window !== "undefined") {
      localStorage.setItem(`dont_show_${GUIDE_SLUG}_welcome`, "true");
    }

    setShowWhatsThis(false);
  };

  // Eligibility handlers
  const handleEligibilitySelect = useCallback(
    (questionId: string, optionValue: string) => {
      const previousAnswers = state.documentNeed || {};

      let nextAnswers: Answers = {
        ...previousAnswers,
        [questionId]: optionValue,
      };

      // Remove all answers for questions that are no longer visible.
      nextAnswers = removeHiddenAnswers(nextAnswers);

      const relationshipChanged =
        questionId === "relationship_type" && previousAnswers.relationship_type !== optionValue;

      setState((previous) => ({
        ...previous,
        documentNeed: nextAnswers,
        currentQuestionIndex: Math.min(
          previous.currentQuestionIndex + 1,
          visibleQuestions.length - 1
        ),
        checkedDocuments: relationshipChanged ? [] : previous.checkedDocuments,
        validationChecks: relationshipChanged ? [] : previous.validationChecks,
      }));

      setIsSaved(false);

      saveWizardStep("document_need", JSON.stringify(nextAnswers));

      if (relationshipChanged) {
        saveWizardStep("roadmap", { checkedDocuments: [] });
        saveWizardStep("validation", { checks: [] });
      }
    },
    [state.documentNeed, saveWizardStep, visibleQuestions.length]
  );

  // Document and final review handlers
  const handleToggleDocument = (documentId: string) => {
    const nextDocuments = state.checkedDocuments.includes(documentId)
      ? state.checkedDocuments.filter((id) => id !== documentId)
      : [...state.checkedDocuments, documentId];

    setState((previous) => ({
      ...previous,
      checkedDocuments: nextDocuments,
    }));

    setIsSaved(false);

    saveWizardStep("roadmap", {
      checkedDocuments: nextDocuments,
    });
  };

  const handleToggleReviewCheck = (checkId: string) => {
    const nextChecks = state.validationChecks.includes(checkId)
      ? state.validationChecks.filter((id) => id !== checkId)
      : [...state.validationChecks, checkId];

    setState((previous) => ({
      ...previous,
      validationChecks: nextChecks,
    }));

    setIsSaved(false);

    saveWizardStep("validation", {
      checks: nextChecks,
    });
  };

  // Step validation and navigation
  const canGoNext = (): boolean => {
    switch (currentStepId) {
      case "document_need":
        return hasCompletedEligibility && eligibilityStatus !== "not_qualifying";

      case "roadmap":
        return !!relationship && relationship !== "unsure";

      case "translation_standards":
        return true;

      case "validation":
      default:
        return false;
    }
  };

  const goNext = () => {
    if (currentStep < STEP_IDS.length - 1 && canGoNext()) {
      setCurrentStep((previous) => previous + 1);
    }
  };

  const goBack = () => {
    if (currentStep > 0) {
      setCurrentStep((previous) => previous - 1);
    }
  };

  const handleStepClick = (stepIndex: number) => {
    // Preserve the existing sidebar navigation pattern, but prevent
    // opening later steps before the relationship is identified.
    if (stepIndex <= highestReachedStep) {
      setCurrentStep(stepIndex);
      return;
    }

    if (stepIndex === currentStep + 1 && canGoNext()) {
      setCurrentStep(stepIndex);
    }
  };

  // Feedback and save handlers
  const handleSubmitFeedback = async (
    feedbackType: string,
    description: string,
    attachment?: File
  ) => {
    await submitFeedbackHook(
      GUIDE_SLUG,
      currentStepId as string,
      feedbackType,
      description,
      attachment
    );
  };

  const handleSaveGuide = async () => {
    await saveGuide(GUIDE_SLUG);
    setIsSaved(true);
  };

  // Shared UI helpers
  const renderSectionHeading = (heading: string, subtitle?: string) => (
    <div>
      <h2 className="text-strong mb-2 text-3xl font-extrabold tracking-tight">{heading}</h2>

      {subtitle && <p className="text-subtle text-sm leading-relaxed">{subtitle}</p>}
    </div>
  );

  const renderInfoNotice = (
    title: string,
    description: string,
    variant: "info" | "warning" | "danger" = "info"
  ) => {
    const styles = {
      info: {
        wrapper: "border-info/25 bg-info-soft/40 text-info",
        icon: <Info className="mt-0.5 h-5 w-5 shrink-0" />,
      },
      warning: {
        wrapper: "border-warning/25 bg-warning-soft/40 text-warning",
        icon: <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />,
      },
      danger: {
        wrapper: "border-danger/25 bg-danger-soft/40 text-danger",
        icon: <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />,
      },
    };

    const style = styles[variant];

    return (
      <div className={`flex gap-3 rounded-xl border p-4 ${style.wrapper}`}>
        {style.icon}

        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm font-bold">{title}</span>
          <p className="text-xs leading-relaxed opacity-90">{description}</p>
        </div>
      </div>
    );
  };

  // Step 1: Eligibility question renderer
  const renderEligibilityQuestion = (question: GuideQuestion) => {
    const selectedValue = answers[question.id];

    return (
      <motion.section
        key={question.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.18 }}
        className="border-line bg-surface-sunken/50 rounded-2xl border p-5 sm:p-6"
      >
        <div className="mb-4 flex items-start gap-3">
          <span className="bg-rahvana-primary mt-0.5 flex h-7 min-h-7 w-7 min-w-7 shrink-0 items-center justify-center rounded-full text-xs leading-none font-bold text-white">
            {question.number}
          </span>

          <div className="min-w-0 flex-1">
            <h3 className="text-strong text-base leading-6 font-bold">{question.title}</h3>

            {question.description && (
              <p className="text-subtle mt-1.5 text-xs leading-relaxed">{question.description}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {question.options.map((option) => {
            const selected = selectedValue === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleEligibilitySelect(question.id, option.value)}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-all duration-200 ${
                  selected
                    ? "border-primary bg-brand-soft/50 ring-primary shadow-sm ring-1"
                    : "border-line bg-surface-raised hover:border-line-strong"
                }`}
              >
                <span className="text-strong text-sm font-bold">{option.label}</span>

                {option.description && (
                  <span className="text-subtle text-xs leading-relaxed">{option.description}</span>
                )}
              </button>
            );
          })}
        </div>
      </motion.section>
    );
  };

  const renderEligibilityStep = () => {
    const introNote = data.eligibility?.intro_note;
    const currentQuestion = visibleQuestions[state.currentQuestionIndex];
    const hasNextQuestion = state.currentQuestionIndex < visibleQuestions.length - 1;
    const hasRelationship = !!relationship && relationship !== "unsure";

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
        {renderSectionHeading(
          data.eligibility?.title || "Determine Your Sibling Relationship",
          data.eligibility?.subtitle
        )}

        {introNote && (
          <div className="border-info/25 bg-info-soft/30 rounded-xl border p-4">
            <div className="text-info mb-1 flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0" />
              <span className="text-sm font-bold">{introNote.title}</span>
            </div>

            <p className="text-subtle text-xs leading-relaxed">{introNote.description}</p>

            {introNote.link?.url && (
              <a
                href={introNote.link.url}
                className="text-brand-text mt-2 inline-flex text-xs font-semibold underline underline-offset-4"
              >
                {introNote.link.label}
              </a>
            )}
          </div>
        )}

        {/* Current question with progress */}
        {currentQuestion && (
          <div className="flex flex-col gap-3">
            {visibleQuestions.length > 1 && (
              <div className="flex items-center justify-between">
                <span className="text-subtle text-xs font-semibold">
                  Question {state.currentQuestionIndex + 1} of {visibleQuestions.length}
                </span>
              </div>
            )}
            {renderEligibilityQuestion(currentQuestion)}
          </div>
        )}

        {eligibilityResult && (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${relationship}-${eligibilityStatus}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className={`flex gap-3 rounded-2xl border p-5 ${
                eligibilityResult.state === "success"
                  ? "border-success/25 bg-success-soft/40 text-success"
                  : eligibilityResult.state === "critical"
                    ? "border-danger/25 bg-danger-soft/40 text-danger"
                    : "border-warning/25 bg-warning-soft/40 text-warning"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {eligibilityResult.state === "success" ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm font-bold">{eligibilityResult.title}</span>

                <p className="text-xs leading-relaxed opacity-90">{eligibilityResult.body}</p>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {activeReviewFlags.length > 0 && (
          <div className="flex flex-col gap-3">
            {activeReviewFlags.map((flag) => (
              <div
                key={flag.id}
                className={`flex gap-3 rounded-xl border p-4 ${
                  flag.severity === "critical"
                    ? "border-danger/25 bg-danger-soft/30 text-danger"
                    : "border-warning/25 bg-warning-soft/30 text-warning"
                }`}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />

                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs font-bold">{flag.title}</span>

                  <p className="text-xs leading-relaxed opacity-90">{flag.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Navigation between questions - previous and next only */}
        {visibleQuestions.length > 1 && (
          <div className="flex items-center justify-between gap-3 pt-4">
            <button
              type="button"
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  currentQuestionIndex: Math.max(0, prev.currentQuestionIndex - 1),
                }))
              }
              disabled={state.currentQuestionIndex === 0}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                state.currentQuestionIndex === 0
                  ? "text-faint cursor-not-allowed"
                  : "text-brand-text hover:bg-brand-soft/20 cursor-pointer"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Previous</span>
            </button>

            {hasNextQuestion && (
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    currentQuestionIndex: Math.min(
                      visibleQuestions.length - 1,
                      prev.currentQuestionIndex + 1
                    ),
                  }))
                }
                className="flex items-center gap-1.5 rounded-lg bg-brand-soft/20 px-3 py-2 text-xs font-semibold text-brand-text transition-all hover:bg-brand-soft/30 ml-auto"
              >
                <span className="hidden sm:inline">Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Step 2: Conditional document checklist
  const renderDocumentCard = (document: GuideDocument) => {
    const checked = state.checkedDocuments.includes(document.id);
    const requirement = getRequirementLabel(document.required);

    return (
      <button
        key={document.id}
        type="button"
        aria-pressed={checked}
        onClick={() => handleToggleDocument(document.id)}
        className={`flex w-full cursor-pointer items-start gap-4 rounded-2xl border p-5 text-left transition-all duration-200 ${
          checked
            ? "border-primary/40 bg-brand-soft/15"
            : "border-line bg-surface-raised hover:border-line-strong hover:shadow-md"
        }`}
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
            checked
              ? "border-primary bg-rahvana-primary text-white"
              : "border-line-strong bg-surface-raised"
          }`}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex flex-wrap items-start justify-between gap-2">
            <span className={`text-sm font-bold ${checked ? "text-brand-text" : "text-strong"}`}>
              {document.name}
            </span>

            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase ${requirement.className}`}
            >
              {requirement.label}
            </span>
          </span>

          <span className="text-subtle text-xs leading-relaxed">{document.description}</span>
        </span>
      </button>
    );
  };

  const renderDocumentStep = () => {
    const checklist = relationshipChecklist;
    const pakistanNotes = data.document_checklists?.pakistan_document_notes || [];
    const secondaryEvidence = data.document_checklists?.secondary_evidence;

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
        {renderSectionHeading(
          data.document_checklists?.title || "Compile Your Relationship Evidence",
          data.document_checklists?.subtitle
        )}

        {!relationship || relationship === "unsure" || !checklist ? (
          renderInfoNotice(
            "Complete the Eligibility Check First",
            "Select the sibling relationship in Step 1 to see the documents relevant to your circumstances.",
            "warning"
          )
        ) : (
          <>
            {/* Selected Relationship Summary */}
<div className="flex items-center justify-between gap-4 rounded-xl border border-primary/15 bg-surface-raised px-4 py-3.5 shadow-sm">
  <div className="flex min-w-0 items-center gap-3">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft/60">
      <Users className="h-5 w-5 text-brand-text" />
    </div>

    <div className="min-w-0">
      <p className="text-xs font-medium text-brand-text">
        Selected relationship
      </p>
      <p className="mt-0.5 truncate text-sm font-semibold text-strong">
        {getRelationshipLabel(relationship)}
      </p>
    </div>
  </div>

  <button
    type="button"
    onClick={() => goBack()}
    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-brand-text transition-colors hover:bg-brand-soft/60 hover:text-brand-text-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
  >
    <Pencil className="h-3.5 w-3.5" />
    Edit
  </button>
</div>

            {/* Document Section Navigation */}
            <SectionTabs
              ariaLabel="Document sections"
              activeTab={expandedDocSection.common ? "common" : "relationship"}
              onChange={(section) =>
                setExpandedDocSection({
                  common: section === "common",
                  relationship: section === "relationship",
                })
              }
              tabs={[
                {
                  id: "common",
                  label: "Common Documents",
                  count: {
                    current: state.checkedDocuments.filter((id) =>
                      commonDocuments.find((document) => document.id === id)
                    ).length,
                    total: commonDocuments.length,
                  },
                },
                ...(relationshipDocuments.length > 0
                  ? [
                      {
                        id: "relationship" as const,
                        label: checklist.heading,
                        count: {
                          current: state.checkedDocuments.filter((id) =>
                            relationshipDocuments.find((document) => document.id === id)
                          ).length,
                          total: relationshipDocuments.length,
                        },
                      },
                    ]
                  : []),
              ]}
            />

            {/* Common Documents Section */}
            {expandedDocSection.common && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-3"
              >
                <p className="text-subtle text-xs leading-relaxed">
                  Standard identity and relationship records required for all F-4 sibling petitions.
                </p>
                {commonDocuments.map(renderDocumentCard)}
              </motion.div>
            )}

            {/* Relationship-specific Documents Section */}
            {expandedDocSection.relationship && relationshipDocuments.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-3"
              >
                <p className="text-subtle text-xs leading-relaxed">
                  {checklist.description}
                </p>
                {relationshipDocuments.map(renderDocumentCard)}
              </motion.div>
            )}

            {/* Secondary Evidence Info Section */}
            {secondaryEvidence && (
              <div className="border-line bg-surface-sunken/50 rounded-2xl border p-5 mt-4">
                <div className="mb-3 flex items-start gap-2">
                  <Info className="text-info mt-0.5 h-4 w-4 shrink-0" />
                  <h3 className="text-strong text-sm font-bold">{secondaryEvidence.heading}</h3>
                </div>

                <p className="text-subtle text-xs leading-relaxed mb-3">
                  {secondaryEvidence.description}
                </p>

                {Array.isArray(secondaryEvidence.examples) && (
                  <ul className="flex flex-col gap-2">
                    {secondaryEvidence.examples.map((example: string, index: number) => (
                      <li
                        key={index}
                        className="text-subtle flex items-start gap-2 text-xs leading-relaxed"
                      >
                        <span className="bg-primary mt-1.5 h-1 w-1 shrink-0 rounded-full" />
                        {example}
                      </li>
                    ))}
                  </ul>
                )}

                {secondaryEvidence.important_note && (
                  <p className="bg-warning-soft/40 text-warning mt-3 rounded-lg p-3 text-xs leading-relaxed">
                    {secondaryEvidence.important_note}
                  </p>
                )}
              </div>
            )}

            {/* Pakistan-Specific Notes - Collapsible */}
            {pakistanNotes.length > 0 && (
              <section className="flex flex-col gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => setExpandedPakistanNotes(!expandedPakistanNotes)}
                  aria-expanded={expandedPakistanNotes}
                  className="flex items-start gap-3 text-left"
                >
                  <div className="flex-1">
                    <h3 className="text-strong text-sm font-bold">
                      Pakistan-Specific Document Notes
                    </h3>
                    <p className="text-subtle text-xs leading-relaxed mt-1">
                      Important document requirements and guidelines specific to Pakistan records.
                    </p>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className={`mt-1 h-4 w-4 shrink-0 text-brand-text transition-transform duration-200 ${
                      expandedPakistanNotes ? "rotate-90" : ""
                    }`}
                  />
                </button>

                {expandedPakistanNotes && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col gap-3 ml-1"
                  >
                    {pakistanNotes.map((note: any, index: number) => (
                      <div
                        key={note.title || index}
                        className="border-line bg-surface-raised rounded-xl border p-4"
                      >
                        <h4 className="text-strong text-xs font-bold uppercase tracking-wider text-subtle">
                          {note.title}
                        </h4>

                        <p className="text-subtle mt-2 text-xs leading-relaxed">{note.description}</p>
                      </div>
                    ))}
                  </motion.div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    );
  };

  // Step 3: Translation standards
  const renderTranslationStep = () => {
    const translation = data.translation_standards || {};
    const notice = translation.notice;
    const steps = translation.steps || [];

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
        {renderSectionHeading(
          translation.title || "Ensure Translation Standards",
          translation.subtitle
        )}

        {notice && renderInfoNotice(notice.title, notice.description, "info")}

        <div className="flex flex-col gap-5">
          {steps.map((step: any) => (
            <div key={step.number} className="flex items-start gap-4">
              <span className="bg-brand-soft text-brand-text mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                {step.number}
              </span>

              <div className="min-w-0 flex-1">
                <h3 className="text-strong text-sm font-bold">{step.title}</h3>

                <p className="text-subtle mt-1 text-xs leading-relaxed">{step.description}</p>
              </div>
            </div>
          ))}
        </div>

        {translation.sample_certification && (
          <div className="border-line bg-surface-sunken/50 rounded-xl border p-4">
            <h3 className="text-strong mb-2 text-sm font-bold">Sample Translator Certification</h3>

            <p className="text-subtle text-xs leading-relaxed">
              {translation.sample_certification}
            </p>
          </div>
        )}

        {translation.clarification &&
          renderInfoNotice("Important Clarification", translation.clarification, "warning")}
      </div>
    );
  };

  // Step 4: Final review
  const renderReviewCheck = (item: ReviewCheck) => {
    const checked = state.validationChecks.includes(item.id);

    return (
      <label
        key={item.id}
        className="text-default flex cursor-pointer items-start gap-3 select-none"
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={() => handleToggleReviewCheck(item.id)}
          className="accent-primary mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded"
        />

        <span className={`text-xs leading-relaxed ${checked ? "text-subtle" : "text-default"}`}>
          {item.label}
        </span>
      </label>
    );
  };

  const renderFinalReviewStep = () => {
    const finalReview = data.final_review || {};

    const completedCount = allReviewChecks.filter((item) =>
      state.validationChecks.includes(item.id)
    ).length;

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 flex flex-col gap-6 duration-300">
        {renderSectionHeading(finalReview.title || "Review & Finalize", finalReview.subtitle)}

        {!relationship || relationship === "unsure" ? (
          renderInfoNotice(
            "Relationship Not Selected",
            "Return to the Eligibility Check and identify the sibling relationship before completing the final review.",
            "warning"
          )
        ) : (
          <>
            <div className="border-primary/20 bg-brand-soft/25 rounded-xl border p-4">
              <span className="text-brand-text text-[10px] font-bold tracking-wider uppercase">
                Relationship being reviewed
              </span>

              <p className="text-strong mt-1 text-sm font-bold">
                {getRelationshipLabel(relationship)}
              </p>
            </div>

            <div className="border-line bg-surface-sunken/50 flex flex-col gap-4 rounded-2xl border p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-subtle text-xs font-bold tracking-wider uppercase">
                  Final Document Review Checklist
                </span>

                <span className="text-subtle text-xs font-semibold tabular-nums">
                  {completedCount} / {allReviewChecks.length} completed
                </span>
              </div>

              <div className="bg-surface-sunken h-2 overflow-hidden rounded-full">
                <div
                  className="bg-rahvana-primary h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      allReviewChecks.length > 0
                        ? (completedCount / allReviewChecks.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>

              <div className="flex flex-col gap-3">{finalReviewCommon.map(renderReviewCheck)}</div>

              {finalReviewRelationship.length > 0 && (
                <>
                  <div className="border-line border-t pt-4">
                    <h3 className="text-strong mb-3 text-xs font-bold">
                      {getRelationshipLabel(relationship)} – Additional Checks
                    </h3>

                    <div className="flex flex-col gap-3">
                      {finalReviewRelationship.map(renderReviewCheck)}
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {finalReview.closing_notice &&
          renderInfoNotice(
            finalReview.closing_notice.title,
            finalReview.closing_notice.description,
            "danger"
          )}
      </div>
    );
  };

  // Step content switch
  const renderStepContent = () => {
    switch (currentStepId) {
      case "document_need":
        return renderEligibilityStep();

      case "roadmap":
        return renderDocumentStep();

      case "translation_standards":
        return renderTranslationStep();

      case "validation":
        return renderFinalReviewStep();

      default:
        return null;
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="bg-surface flex min-h-screen items-center justify-center pt-14">
        <Loader size="md" />
      </div>
    );
  }

  return (
    <div
      className={`bg-surface flex min-h-screen flex-col pt-26 ${isUrdu ? "font-urdu-body" : ""}`}
    >
      {/* Header */}
      <WizardHeader onWhatsThis={() => setShowWhatsThis(true)} title={data.wizard.title} />

      {/* Main grid */}
      <div className="grid flex-1 grid-cols-1 gap-4 p-4 md:p-6 xl:grid-cols-[320px_minmax(0,1fr)_350px] xl:items-start xl:gap-6">
        {/* Sidebar */}
        <WizardSidebar
          currentStep={STEP_IDS.indexOf(currentStepId)}
          steps={STEP_IDS}
          onStepClick={handleStepClick}
          stepLabels={STEP_LABELS}
          guideSlug={GUIDE_SLUG}
          onSaveGuide={handleSaveGuide}
          onGuideSaved={() => setIsSaved(true)}
          saving={saving}
          session={session}
          highestReachedStep={highestReachedStep}
        />

        {/* Main work area */}
        <main className="relative flex min-w-0 flex-col items-center justify-center p-4 sm:p-6 xl:items-start xl:justify-start xl:overflow-y-auto">
          {/* Background grid */}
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
              <div className="border-line bg-surface-raised flex min-h-[420px] flex-col justify-between rounded-3xl border p-6 shadow-sm sm:p-10">
                <div>{renderStepContent()}</div>

                {/* Footer navigation */}
                <div className="border-line mt-10 flex items-center justify-between border-t pt-6">
                  {currentStep > 0 ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={goBack}
                      className="border-line-strong bg-surface-raised text-default hover:bg-surface-sunken flex cursor-pointer items-center gap-1.5 rounded-xl border px-5 py-2.5 text-xs font-semibold transition-colors"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span className="hidden md:inline-block">Back</span>
                    </motion.button>
                  ) : (
                    <div />
                  )}

                  <span className="text-faint text-xs font-semibold">
                    Step {currentStep + 1} of {STEP_IDS.length}
                  </span>

                  {currentStep < STEP_IDS.length - 1 ? (
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={goNext}
                      disabled={!canGoNext()}
                      className={`flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold transition-all ${
                        canGoNext()
                          ? "from-rahvana-primary to-rahvana-primary-light hover:from-rahvana-primary-dark hover:to-rahvana-primary cursor-pointer bg-linear-to-br text-white shadow-sm"
                          : "border-line bg-surface-sunken text-faint cursor-not-allowed border"
                      }`}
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

        {/* Right information panel */}
        <WizardInfoPanel
          data={infoPanelData}
          lastVerified={data.wizard.last_verified}
          guideData={data as any}
          guideType="other"
        />
      </div>

      {/* Welcome modal */}
      <NarrativeModal
        isOpen={showWhatsThis}
        onClose={handleCloseIntro}
        onComplete={handleCloseIntro}
        dontShowAgain={dontShowAgain}
        onDontShowAgainChange={setDontShowAgain}
        variant="f4-sibling"
      />

      {/* Navigation guard */}
      <NavigationGuard
        shouldBlock={hasProgress && !isSaved}
        onSave={handleSaveGuide}
        navigationHandled={navigationHandled}
        setNavigationHandled={setNavigationHandled}
      />

      {/* Feedback */}
      <FeedbackButton
        steps={Object.values(STEP_LABELS)}
        currentStepName={STEP_LABELS[currentStepId as string] || ""}
        onSubmit={handleSubmitFeedback}
      />
    </div>
  );
};

export default F4SiblingRelationshipGuidePage;
