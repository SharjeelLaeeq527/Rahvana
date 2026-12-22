"use client";

import React from "react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { IR5_ENABLED, IR2_ENABLED } from "@/lib/feature-flags";
import { useJourneyEnvironment } from "@/app/context/JourneyEnvironmentContext";

interface DqRecordingToolProps {
  tool?: {
    subtitle?: string;
    note?: string;
    disclaimer?: string;
  };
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

const DQ_CATEGORY_OPTIONS = [
  {
    value: "IR-1",
    label: "IR-1",
  },
  {
          value: "F-4",
          label: "F-4",
        },
  
  {
          value: "IR-2",
          label: "IR-2",
        },
  // IR-5 is hidden on production (see lib/feature-flags) until it launches.
  ...(IR5_ENABLED
    ? [
        {
          value: "IR-5",
          label: "IR-5",
        },
      ]
    : []),
];

function normalizeCategory(category?: string | null): string {
  if (!category) return "";
  const compact = category.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (compact === "F4") return "F-4";
  if (compact === "IR1" || compact === "CR1") return "IR-1";
  if (compact === "IR2" || compact === "CR2") return "IR-2";
  if (compact === "IR5") return "IR-5";
  return category.trim();
}

export const DqRecordingTool: React.FC<DqRecordingToolProps> = ({ tool, dqState, actions, guard }) => {
  const { dqSaved, setDqSaved, dqDate, setDqDate, dqCategory, setDqCategory, dqCountry } = dqState;
  const { journeyCategory } = useJourneyEnvironment();

  const [isSaving, setIsSaving] = React.useState(false);

  // Inside a specific journey (e.g. F-4, IR-2, IR-5, IR-1), the journey's own category is authoritative.
  const normalizedJourneyCategory = normalizeCategory(journeyCategory);
  const effectiveCategory = normalizedJourneyCategory || normalizeCategory(dqCategory) || "IR-1";

  React.useEffect(() => {
    if (normalizedJourneyCategory && normalizeCategory(dqCategory) !== normalizedJourneyCategory) {
      setDqCategory(normalizedJourneyCategory);
    }
  }, [dqCategory, normalizedJourneyCategory, setDqCategory]);

  const handleSave = async () => {
    if (guard && !guard()) return;

    setIsSaving(true);

    try {
      await actions.updateMetadata({
        dqSaved: true,
        dqDate,
        dqCategory: effectiveCategory,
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
        <span className="rounded-full border border-[#e8d47a] dark:border-amber-800/50 bg-[#fffbec] dark:bg-amber-950/40 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-[#b38600] dark:text-amber-300 uppercase">
          Major Milestone
        </span>

        <span className="rounded-full border border-[#d0e4f7] dark:border-blue-800/50 bg-[#e8f1fb] dark:bg-blue-950/40 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-[#2d4a6e] dark:text-blue-300 uppercase">
          Tracking Active
        </span>

        <span className="rounded-full border border-[#c9bef2] dark:border-purple-800/50 bg-[#f3f0fb] dark:bg-purple-950/40 px-[12px] py-[3px] text-[11px] font-semibold tracking-wider text-[#4a2d8a] dark:text-purple-300 uppercase">
          Dashboard Update
        </span>
      </div>

      <div className="relative mb-[18px] overflow-hidden rounded-[16px] bg-[#1a0a18] p-[22px_26px]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[#b38600] via-[#f0d98a] to-transparent opacity-90" />

        <div className="mb-[5px] text-[10px] font-bold tracking-widest text-white/40 uppercase">
          NVC — Documentary Qualification Received
        </div>

        <div className="mb-[6px] text-[22px] text-white/90">
          Your documents have been accepted by NVC
        </div>

        <div className="text-[13px] leading-[1.55] text-white/55">
          {tool?.subtitle ||
            "This is a significant milestone. Your case is now documentarily complete."}
        </div>
      </div>

      {(tool?.note || effectiveCategory === "F-4") && (
        <div className="mb-[14px] rounded-[12px] border border-[#f0d98a] dark:border-amber-800/50 bg-[#fef8e8] dark:bg-amber-950/35 p-3.5 text-[12.5px] leading-[1.55] text-[#8a6200] dark:text-amber-200">
          {tool?.note ||
            "For F-4 cases, verify that every active accompanying applicant shows Accepted/DQ status in CEAC. Interview scheduling still requires your F-4 Final Action Date (Chart A) to be current."}
        </div>
      )}

      {!dqSaved ? (
        <div className="mb-[14px] rounded-[16px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-card p-[22px_24px]">
          <div className="mb-[16px] grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <input
              type="date"
              value={dqDate}
              max={new Date().toISOString().split("T")[0]}
              onChange={(event) => setDqDate(event.target.value)}
              className="min-h-[42px] w-full rounded-lg border-[1.5px] border-[#4A7772] dark:border-teal-700 bg-white dark:bg-background px-3 py-2 text-[13.5px] font-semibold text-[#2E5450] dark:text-foreground transition-colors outline-none hover:border-[#3C6561] focus:ring-2 focus:ring-[#4A7772]/20"
            />

            {journeyCategory ? (
              <div className="flex min-h-[42px] items-center justify-start rounded-lg border-[1.5px] border-[#d0e4f7] dark:border-border bg-[#f8fbff] dark:bg-muted/40 px-3.5 py-2">
                <span className="text-[12px] font-medium text-slate-500 dark:text-muted-foreground">Category: </span>
                <span className="text-[13.5px] font-bold text-[#2d4a6e] dark:text-blue-300"> {effectiveCategory}</span>
              </div>
            ) : (
              <CustomDropdown
                value={effectiveCategory}
                onChange={setDqCategory}
                options={DQ_CATEGORY_OPTIONS}
                placeholder="Select visa category"
                className="w-full"
                collapseWhenSingle
              />
            )}
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !dqDate}
            className="bg-primary hover:bg-primary/90 w-full rounded-lg py-3 font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? "Saving..." : "Save DQ & Activate Tracking"}
          </button>
        </div>
      ) : (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/35 p-4">
          <div>
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">✓ DQ Recorded ({dqDate})</div>

            <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Category: {effectiveCategory}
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
