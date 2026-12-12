"use client";

import React from "react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { IR5_ENABLED, IR2_ENABLED } from "@/lib/feature-flags";

interface DqRecordingToolProps {
  dqState: {
    dqSaved: boolean;
    setDqSaved: (value: boolean) => void;
    dqDate: string;
    setDqDate: (value: string) => void;
    dqCategory: string;
    setDqCategory: (value: string) => void;
    dqCountry: string;
    setDqCountry: (value: string) => void;
    dqPost?: string;
    setDqPost?: (value: string) => void;
  };
  actions: {
    updateMetadata: (data: Record<string, unknown>) => void | Promise<void>;
  };
  guard?: () => boolean;
}

export const DqRecordingTool: React.FC<DqRecordingToolProps> = ({ dqState, actions, guard }) => {
  const { dqSaved, setDqSaved, dqDate, setDqDate, dqCategory, setDqCategory, dqCountry } = dqState;

  const [isSaving, setIsSaving] = React.useState(false);

  // Select IR-1 by default when no category has been saved.
  React.useEffect(() => {
    if (!dqCategory) {
      setDqCategory("IR-1");
    }
  }, [dqCategory, setDqCategory]);

  const selectedCategory = dqCategory || "IR-1";

  const handleSave = async () => {
    if (guard && !guard()) return;

    setIsSaving(true);

    try {
      await actions.updateMetadata({
        dqSaved: true,
        dqDate,
        dqCategory: selectedCategory,
        dqCountry,
      });

      setDqSaved(true);
    } catch (error) {
      console.error("Failed to save DQ information:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 flex flex-col duration-380">
      <div className="mb-[32px] flex flex-wrap gap-[7px]">
        <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-amber-700 dark:text-amber-300 uppercase">
          Major Milestone
        </span>

        <span className="rounded-full border border-primary/20 bg-primary/10 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-primary uppercase">
          Tracking Active
        </span>

        <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-purple-700 dark:text-purple-300 uppercase">
          Dashboard Update
        </span>
      </div>

      <div className="relative mb-[18px] overflow-hidden rounded-[16px] bg-[rgb(26,10,24)] p-[22px_26px]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-amber-600 via-amber-200 to-transparent opacity-90" />

        <div className="mb-[5px] text-[10px] font-bold tracking-widest text-zinc-50/40 uppercase">
          NVC — Documentary Qualification Received
        </div>

        <div className="mb-[6px] text-[22px] text-zinc-50/90">
          Your documents have been accepted by NVC
        </div>

        <div className="text-[13px] leading-[1.55] text-zinc-50/55">
          This is a significant milestone. Your case is now documentarily complete.
        </div>
      </div>

      {!dqSaved ? (
        <div className="mb-[14px] rounded-[16px] border-[1.5px] border-border bg-card p-[22px_24px]">
          <div className="mb-[16px] grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <input
              type="date"
              value={dqDate}
              max={new Date().toISOString().split("T")[0]}
              onChange={(event) => setDqDate(event.target.value)}
              className="min-h-[42px] w-full rounded-lg border-[1.5px] border-primary/50 bg-background px-3 py-2 text-[13.5px] font-semibold text-foreground transition-colors outline-none hover:border-primary focus:ring-2 focus:ring-primary/20"
            />

            <div className="flex min-h-[42px] items-center justify-between rounded-lg border-[1.5px] border-border bg-muted/40 px-3.5 py-2">
              <span className="text-[12px] font-medium text-muted-foreground">Category: </span>{" "}
              <span className="text-[13.5px] font-bold text-primary">IR-1</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !dqDate}
            className="bg-primary hover:bg-primary/90 w-full rounded-lg py-3 font-bold text-primary-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? "Saving..." : "Save DQ & Activate Tracking"}
          </button>
        </div>
      ) : (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <div>
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">✓ DQ Recorded ({dqDate})</div>

            <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Category: {selectedCategory}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsSaving(false);
              setDqSaved(false);
            }}
            className="text-primary text-xs font-semibold hover:underline"
          >
            Edit
          </button>
        </div>
      )}
    </div>
  );
};
