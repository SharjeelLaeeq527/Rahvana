"use client";

import React, { useState } from "react";
import Actual221GFormChecker from "@/app/(tools)/(visa)/221g-action-planner/components/Actual221GFormChecker";
import { FormSelections } from "@/app/(tools)/(visa)/221g-action-planner/types/221g";
import { Check, ChevronRight } from "lucide-react";

interface Input221gToolProps {
  tool: any;
  state: any;
  actions: any;
  guard?: () => boolean;
}

export const Input221gTool: React.FC<Input221gToolProps> = ({ tool, state, actions, guard }) => {
  const [selectedItems, setSelectedItems] = useState<FormSelections>(
    state.metadata?.twentyTwoOneGSelections || {}
  );
  const [isSaved, setIsSaved] = useState(!!state.metadata?.twentyTwoOneGSelections);

  const handleSelectionChange = (newSelected: FormSelections) => {
    setSelectedItems(newSelected);
  };

  const handleSave = () => {
    if (guard && !guard()) return;
    setIsSaved(true);
    actions.updateMetadata({ twentyTwoOneGSelections: selectedItems });
  };

  const handleEdit = () => {
    setIsSaved(false);
  };

  return (
    <div className="flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300 w-full">
      {!isSaved ? (
        <div className="mb-2 sm:mb-4">
          <div className="bg-card rounded-xl overflow-hidden border border-border">
            <Actual221GFormChecker
              selectedItems={selectedItems}
              onSelectionChange={handleSelectionChange}
              onNext={() => {}}
              smartModeEnabled={true}
              consularPost={state.metadata?.interviewLocation || "U.S. Embassy"}
              visaType="Immigrant"
            />
          </div>
          <button
            onClick={handleSave}
            className="w-full mt-4 p-3.5 bg-primary text-primary-foreground rounded-xl font-bold transition-all shadow-[0_4px_16px_rgba(47,111,212,0.3)] hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2"
          >
            Generate Action Plan <ChevronRight size={18} />
          </button>
        </div>
      ) : (
        <div className="bg-card border-[1.5px] border-emerald-500/60 rounded-[16px] p-6 mb-2 sm:mb-4 shadow-[0_4px_24px_rgba(12,27,51,0.08)] animate-in fade-in duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <div className="w-6 h-6 rounded-full bg-emerald-500/15 flex items-center justify-center">
                <Check size={14} strokeWidth={2.5} />
              </div>
              <div className="text-[12px] font-bold uppercase tracking-widest">
                Requirements Logged
              </div>
            </div>
            <button
              onClick={handleEdit}
              className="text-[12px] font-bold text-primary hover:underline"
            >
              Edit
            </button>
          </div>
          <div className="text-[13px] text-foreground/80 leading-relaxed">
            Your 221(g) requirements have been logged. Your personalized action plan is ready in the
            next step.
          </div>
        </div>
      )}
    </div>
  );
};
