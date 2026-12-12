import React from "react";
import { CheckCircle2, Lock } from "lucide-react";
import { RoadmapStep } from "@/app/(tools)/(visa)/visa-category/[visa-journey]/components/types";

interface StepCompletionFooterProps {
  currentStep: RoadmapStep;
  isCompleted: boolean;
  incompletePrerequisite: RoadmapStep | null;
  onToggleComplete: () => void;
}

export const StepCompletionFooter: React.FC<StepCompletionFooterProps> = ({
  currentStep,
  isCompleted,
  incompletePrerequisite,
  onToggleComplete,
}) => {
  // Only render for specific step types, just like StepView did
  const type = currentStep.step_type;
  if (type !== "docs" && type !== "tool" && type !== "action" && type !== "filing") {
    return null;
  }

  return (
    <div className="mt-8 pb-12 w-full max-w-[680px] mx-auto px-4">
      <button
        disabled={!!incompletePrerequisite && !isCompleted}
        onClick={onToggleComplete}
        className={`w-full p-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all group ${
          isCompleted
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
            : incompletePrerequisite
              ? "bg-muted text-muted-foreground/60 border border-border cursor-not-allowed grayscale"
              : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:-translate-y-0.5 active:translate-y-0"
        }`}
      >
        {isCompleted ? (
          <>
            <CheckCircle2 size={18} />
            <span>Completed, Well Done!</span>
          </>
        ) : incompletePrerequisite ? (
          <>
            <Lock size={16} strokeWidth={2.5} />
            <span>Finish "{incompletePrerequisite.step_name.slice(0, 20)}..." first</span>
          </>
        ) : (
          <span>Mark Step as Done</span>
        )}
      </button>
    </div>
  );
};
