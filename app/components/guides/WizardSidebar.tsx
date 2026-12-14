import { motion } from "framer-motion";
import { ClipboardList, MapPin, Map, Search, Star, Bookmark, Languages } from "lucide-react";
import { type WizardStepId } from "@/types/guide-wizard";
import { ConfirmationModal } from "../shared/ConfirmationModal";
import { AuthRequiredModal } from "../shared/AuthRequiredModal";
import { useAuth } from "@/app/context/AuthContext";
import { useState, useEffect } from "react";
import { useLanguage } from "@/app/context/LanguageContext";

const STEP_ICONS: Record<string, React.ElementType> = {
  document_need: ClipboardList,
  location: MapPin,
  roadmap: Map,
  office_finder: Search,
  validation: Star,
  translation_standards: Languages,
};

interface WizardSidebarProps {
  currentStep: number;
  steps: WizardStepId[];
  onStepClick: (step: number) => void;
  stepLabels?: Record<string, string>;
  guideSlug: string;
  onSaveGuide: (slug: string) => Promise<void>;
  onGuideSaved?: () => void;
  saving: boolean;
  session: any;
  /** Highest step index the user has reached — steps up to this are clickable */
  highestReachedStep?: number;
}

const DEFAULT_LABELS: Record<string, string> = {
  document_need: "Document Need",
  location: "Location",
  roadmap: "Roadmap",
  office_finder: "Office Finder",
  validation: "Validation",
};

type StepStatus = "completed" | "active" | "available" | "upcoming";

const getStatus = (index: number, currentStep: number, highestReachedStep: number): StepStatus => {
  if (index === currentStep) return "active";
  if (index < currentStep) return "completed";
  if (index <= highestReachedStep) return "available";

  return "upcoming";
};

const WizardSidebar = ({
  currentStep,
  steps,
  onStepClick,
  stepLabels,
  guideSlug,
  onSaveGuide,
  onGuideSaved,
  saving,
  session,
  highestReachedStep,
}: WizardSidebarProps) => {
  const { t, tRaw } = useLanguage();
  const labels = stepLabels || DEFAULT_LABELS;
  const progress = currentStep + 1;
  const total = steps.length;
  const progressPercent = (progress / total) * 100;
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { isAuthenticated } = useAuth();
  const [localSaved, setLocalSaved] = useState(false);

  // Reset localSaved if the guide slug changes, or if the session saved state updates
  useEffect(() => {
    setLocalSaved(false);
  }, [guideSlug, session?.saved]);

  const handleSaveClick = () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setShowConfirmation(true);
  };

  const handleConfirmSave = async () => {
    try {
      await onSaveGuide(guideSlug);
      setLocalSaved(true);
      setShowConfirmation(false);
      onGuideSaved?.();
    } catch (error) {
      console.error("Failed to save guide:", error);
      setShowConfirmation(false);
    }
  };

  return (
    <>
      <aside className="flex w-full shrink-0 flex-col bg-surface-raised border-b xl:border-b-0 xl:border-r border-line rounded-xl my-3 xl:h-137.5">
        {/* Add to Active Wizards Button */}
        {(!session || (!session.saved && !localSaved)) && (
          <div className="p-4 border-b border-line rounded-t-xl">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleSaveClick}
              disabled={saving || session?.saved || localSaved}
              className="w-full flex items-center justify-center gap-2
                 px-4 py-2.5 rounded-lg font-medium transition-all
                 bg-primary text-white hover:bg-primary/80 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Bookmark className="w-5 h-5" />
              {saving ? t("wizard.common.saving") : t("wizard.common.addToMyGuides")}
            </motion.button>
          </div>
        )}

        {/* Steps */}
        <nav className="flex-1 overflow-y-auto p-4 custom-scrollbar">
          {steps.map((stepId, index) => {
            const maxReached = highestReachedStep ?? currentStep;
            const status = getStatus(index, currentStep, maxReached);

            const Icon = STEP_ICONS[stepId] || ClipboardList;
            const label = labels[stepId] || stepId;

            const isClickable = status !== "upcoming";

            return (
              <div key={stepId}>
                <motion.button
                  type="button"
                  onClick={() => {
                    if (isClickable) {
                      onStepClick(index);
                    }
                  }}
                  whileHover={isClickable ? { x: 4 } : undefined}
                  className={`w-full flex items-start gap-3 p-2 rounded-lg text-left transition-colors ${
                    status === "active"
                      ? "bg-primary/10 cursor-pointer text-primary"
                      : status === "completed" || status === "available"
                        ? "hover:bg-surface-sunken cursor-pointer text-default"
                        : "opacity-50 cursor-not-allowed text-subtle"
                  }`}
                >
                  <div className="shrink-0 mt-0.5">
                    {status === "completed" ? (
                      <div className="w-8 h-8 bg-primary/10 text-primary rounded-full flex items-center justify-center">
                        <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                          <path
                            d="M6.5 10.5L9 13L14.5 7.5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          status === "active"
                            ? "bg-primary shadow-md"
                            : status === "available"
                              ? "bg-primary/10"
                              : "bg-surface-sunken"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 ${
                            status === "active"
                              ? "text-primary-foreground"
                              : status === "available"
                                ? "text-primary"
                                : "text-faint"
                          }`}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 py-1">
                    <p
                      className={`font-medium text-sm truncate ${
                        status === "active" ? "font-bold" : ""
                      }`}
                    >
                      {label}
                    </p>

                    <p
                      className={`text-xs mt-0.5 ${
                        status === "active" || status === "available"
                          ? "text-primary"
                          : "text-faint"
                      }`}
                    >
                      {status === "completed"
                        ? t("wizard.common.completed")
                        : status === "active" || status === "available"
                          ? t("wizard.common.inProgress")
                          : t("wizard.common.upcoming")}
                    </p>
                  </div>
                </motion.button>

                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className="flex justify-start pl-6 py-0.5">
                    <div
                      className={`w-0.5 h-4 ${index < maxReached ? "bg-primary" : "bg-line"}`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Progress Bar */}
        <div className="p-4 border-t border-line bg-surface-sunken rounded-b-xl">
          <div className="flex items-center justify-between text-xs text-subtle mb-2 font-medium">
            <span>{t("wizard.common.overallProgress")}</span>
            <span className="text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {t("wizard.common.stepOf", { current: progress, total })}
            </span>
          </div>
          <div className="w-full bg-line rounded-full h-1.5 animate-pulse">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.5, ease: "easeInOut" }}
              className="h-1.5 rounded-full transition-all duration-500 shadow-sm bg-primary"
            />
          </div>
        </div>
      </aside>

      {/* Confirmation Modal */}
      <ConfirmationModal
        open={showConfirmation}
        onOpenChange={setShowConfirmation}
        title={t("wizard.common.saveConfirmTitle")}
        description={t("wizard.common.saveConfirmDesc")}
        cancelText={t("wizard.common.dontSave")}
        confirmText={t("wizard.common.save")}
        confirmVariant="primary"
        onConfirm={handleConfirmSave}
        loading={saving}
      />

      <AuthRequiredModal
        open={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        redirectTo="/"
      />
    </>
  );
};

export default WizardSidebar;
