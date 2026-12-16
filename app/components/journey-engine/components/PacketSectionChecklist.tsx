// components/PacketSectionChecklist.tsx
//
// Interactive packet-assembly checklist rendered on step_1_13 (Assemble Filing
// Packet — mailing path). Reads the section list from JSON
// (step_1_13.action_data.packet_section_checklist) and lets the user check
// off each section as it goes into the physical mailing packet.
//
// Persists to state.metadata.packetChecklist as a key→boolean map.
//
// Source basis: USCIS I-130 paper filing instructions (uscis.gov/i-130)

import React, { useMemo } from "react";
import { PackageCheck, Square, CheckSquare, AlertCircle } from "lucide-react";

export interface PacketSectionConfig {
  id: string;
  label: string;
  position?: string;
  required?: boolean;
  required_when?: string;
}

export interface PacketChecklistConfig {
  title?: string;
  instruction?: string;
  sections: PacketSectionConfig[];
  source_basis?: string;
}

interface PacketSectionChecklistProps {
  config: PacketChecklistConfig | undefined | null;
  checked: Record<string, boolean> | undefined | null;
  onToggle: (next: Record<string, boolean>) => void;
}

export function PacketSectionChecklist({ config, checked, onToggle }: PacketSectionChecklistProps) {
  if (!config?.sections || config.sections.length === 0) return null;

  const checkedMap = checked ?? {};

  const requiredSections = useMemo(
    () => config.sections.filter((s) => s.required === true),
    [config.sections]
  );
  const conditionalSections = useMemo(
    () => config.sections.filter((s) => !!s.required_when),
    [config.sections]
  );

  const requiredDone = requiredSections.filter((s) => checkedMap[s.id]).length;
  const allRequiredDone = requiredDone === requiredSections.length;

  const handleToggle = (id: string) => {
    const next = { ...checkedMap, [id]: !checkedMap[id] };
    onToggle(next);
  };

  return (
    <div
      className="mt-[12px] px-3 sm:mb-7 sm:px-4 md:px-0"
      role="region"
      aria-label="Packet section checklist"
    >
      <div className="mx-auto w-full max-w-3xl">
        <div
          className="rounded-[12px] border-[1.5px] border-border bg-card p-4 sm:p-5"
        >
          {/* Header */}
          <div className="mb-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${
                    allRequiredDone
                      ? "bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46] dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300"
                      : "bg-[#eff6ff] border-[#bfdbfe] text-[#1e40af] dark:bg-blue-950/40 dark:border-blue-800/50 dark:text-blue-300"
                  }`}
                >
                  <PackageCheck size={18} />
                </div>
                <h3 className="truncate text-[14px] leading-snug font-bold text-foreground sm:text-[15px]">
                  {config.title ?? "Packet section checklist"}
                </h3>
              </div>
              <div
                className={`shrink-0 rounded px-2 py-0.5 text-[12px] font-bold whitespace-nowrap ${
                  allRequiredDone
                    ? "bg-[#dcfce7] text-[#065f46] dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "bg-[#dbeafe] text-[#1e40af] dark:bg-blue-950/50 dark:text-blue-300"
                }`}
              >
                {requiredDone} / {requiredSections.length}
              </div>
            </div>
            <p className="w-full text-[12px] leading-relaxed text-muted-foreground">
              {config.instruction ??
                "Confirm each section is present and in correct order before mailing."}
            </p>
          </div>

          {/* Progress bar */}
          <div
            className="mb-4 h-[6px] w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${
                  requiredSections.length === 0 ? 0 : (requiredDone / requiredSections.length) * 100
                }%`,
                background: allRequiredDone ? "#16a34a" : "#3b82f6",
              }}
            />
          </div>

          {/* Required sections */}
          <div className="mb-4">
            <h4 className="mb-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              Required sections ({requiredSections.length})
            </h4>
            <div
              className="overflow-hidden rounded-[8px] border border-border bg-background divide-y divide-border/60"
            >
              {requiredSections.map((section) => {
                const isChecked = !!checkedMap[section.id];
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => handleToggle(section.id)}
                    className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                  >
                    {isChecked ? (
                      <CheckSquare size={18} className="mt-0.5 shrink-0 text-[#16a34a] dark:text-emerald-400" />
                    ) : (
                      <Square size={18} className="mt-0.5 shrink-0 text-muted-foreground/60" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[12.5px] leading-snug font-semibold sm:text-[13px] ${
                          isChecked
                            ? "text-[#15803d] dark:text-emerald-300 line-through decoration-[#86efac]"
                            : "text-foreground"
                        }`}
                      >
                        {section.label}
                      </div>
                      {section.position && (
                        <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
                          Position: {section.position}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditional sections */}
          {conditionalSections.length > 0 && (
            <div className="mb-4">
              <h4 className="mb-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                Conditional sections ({conditionalSections.length})
              </h4>
              <div
                className="overflow-hidden rounded-[8px] border border-border bg-background divide-y divide-border/60"
              >
                {conditionalSections.map((section) => {
                  const isChecked = !!checkedMap[section.id];
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => handleToggle(section.id)}
                      className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
                    >
                      {isChecked ? (
                        <CheckSquare size={18} className="mt-0.5 shrink-0 text-[#16a34a] dark:text-emerald-400" />
                      ) : (
                        <Square size={18} className="mt-0.5 shrink-0 text-muted-foreground/60" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[12.5px] leading-snug font-semibold sm:text-[13px] ${
                            isChecked
                              ? "text-[#15803d] dark:text-emerald-300 line-through decoration-[#86efac]"
                              : "text-foreground"
                          }`}
                        >
                          {section.label}
                        </div>
                        {section.required_when && (
                          <div className="mt-0.5 text-[11px] leading-snug text-[#92400e] dark:text-amber-300 italic">
                            Required when: {section.required_when}
                          </div>
                        )}
                        {section.position && (
                          <div className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
                            Position: {section.position}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Completion advisory */}
          {!allRequiredDone && requiredDone > 0 && (
            <div
              className="mb-3 flex items-start gap-3 rounded-[10px] border p-3 bg-[#fffbeb] border-[#fde68a] dark:bg-amber-950/35 dark:border-amber-700/50"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-[#92400e] dark:text-amber-300" />
              <p className="text-[11.5px] leading-relaxed text-[#78350f] dark:text-amber-200">
                {requiredSections.length - requiredDone} required section
                {requiredSections.length - requiredDone === 1 ? "" : "s"} remaining. Do not seal the
                envelope until every required section is in the packet.
              </p>
            </div>
          )}

          {allRequiredDone && (
            <div
              className="mb-3 flex items-start gap-3 rounded-[10px] border p-3 bg-[#ecfdf5] border-[#a7f3d0] dark:bg-emerald-950/35 dark:border-emerald-800/50"
            >
              <PackageCheck size={16} className="mt-0.5 shrink-0 text-[#065f46] dark:text-emerald-300" />
              <p className="text-[11.5px] leading-relaxed text-[#065f46] dark:text-emerald-200">
                All required sections are checked off. Do one final flip-through of the packet for
                legibility and page order before sealing.
              </p>
            </div>
          )}

          {/* Source */}
          <p className="text-[10.5px] leading-relaxed text-muted-foreground italic">
            Source:{" "}
            {config.source_basis ?? "USCIS I-130 paper filing instructions, uscis.gov/i-130"}.
            Advisory checklist, not legal advice. Verify the current USCIS instructions before
            mailing.
          </p>
        </div>
      </div>
    </div>
  );
}
