"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Filter, X } from "lucide-react";
import { CustomDropdown, DropdownOption } from "./CustomDropdown";

export type FilterOption = DropdownOption;

export interface FilterField {
  key: string;
  label: string;
  options: FilterOption[];
  value: string;
}

interface FilterPanelProps {
  fields: FilterField[];
  onFilterChange: (filters: Record<string, string>) => void;
  itemCount: number;
  totalCount: number;
  title?: string;
  align?: "left" | "right";
}

export const FilterPanel = ({
  fields,
  onFilterChange,
  itemCount,
  totalCount,
  title = "Filter Sessions",
  align = "left",
}: FilterPanelProps) => {
  const [showPopover, setShowPopover] = useState(false);
  const [localFilters, setLocalFilters] = useState<Record<string, string>>(
    fields.reduce((acc, field) => ({ ...acc, [field.key]: field.value }), {})
  );
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Update local filters when parent props change (sync from parent)
  useEffect(() => {
    const updatedFilters = fields.reduce(
      (acc, field) => ({ ...acc, [field.key]: field.value }),
      {}
    );
    setLocalFilters(updatedFilters);
  }, [fields]);

  // Close popover when clicking outside (but not on select dropdowns)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;

      // Check if click is from a select dropdown trigger/content
      const isSelectDropdown = target.closest(
        '[role="combobox"], [role="listbox"], [role="option"]'
      );

      if (
        !isSelectDropdown &&
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        buttonRef.current &&
        !buttonRef.current.contains(target)
      ) {
        setShowPopover(false);
      }
    };

    if (showPopover) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [showPopover]);

  const handleFilterChange = (key: string, value: string) => {
    const updatedFilters = { ...localFilters, [key]: value };
    setLocalFilters(updatedFilters);
    onFilterChange(updatedFilters);
  };

  const handleReset = () => {
    const resetFilters = fields.reduce((acc, field) => ({ ...acc, [field.key]: "all" }), {});
    setLocalFilters(resetFilters);
    onFilterChange(resetFilters);
  };

  const activeFiltersCount = Object.values(localFilters).filter((v) => v !== "all").length;

  return (
    <div className="relative inline-block">
      <Button
        ref={buttonRef}
        onClick={() => setShowPopover(!showPopover)}
        variant="outline"
        className={`h-auto min-h-[46px] gap-2.5 rounded-xl border px-5 py-2.5 text-sm font-semibold shadow-[0_10px_30px_-12px_rgba(22,48,44,0.12)] transition-all sm:min-h-[54px] sm:px-6 ${
          activeFiltersCount > 0
            ? "border-[var(--tool-accent,var(--brand))] bg-[var(--tool-accent-tint,var(--brand-soft))] text-[var(--tool-accent-ink,var(--brand-text))] hover:bg-[var(--tool-accent-tint,var(--brand-soft))] hover:text-[var(--tool-accent-ink,var(--brand-text))] dark:border-brand/50 dark:bg-brand-soft dark:text-brand-text dark:hover:bg-brand-soft"
            : "border-line bg-card text-strong hover:border-primary/40 hover:bg-surface-raised hover:text-strong dark:border-brand/30 dark:bg-surface dark:text-strong dark:hover:border-brand/45 dark:hover:bg-surface-raised"
        }`}
      >
        <Filter className="h-4 w-4 shrink-0 text-current opacity-85" />
        <span>Filters</span>

        {activeFiltersCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--tool-accent,var(--rahvana-primary))] px-1.5 text-xs font-semibold text-white dark:bg-primary dark:text-primary-foreground">
            {activeFiltersCount}
          </span>
        )}
      </Button>

      {showPopover && (
        <div
          ref={popoverRef}
          className={`absolute top-full z-50 mt-2 max-h-125 w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-line bg-surface-raised shadow-xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="sticky top-0 flex items-center justify-between border-b border-line bg-surface-raised p-4">
            <h3 className="font-semibold text-strong">{title}</h3>
            <button
              onClick={() => setShowPopover(false)}
              className="text-subtle transition-colors hover:text-strong"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 p-4" onClick={(e) => e.stopPropagation()}>
            {fields.map((field) => (
              <div key={field.key} onClick={(e) => e.stopPropagation()}>
                <label className="mb-2 block text-xs font-semibold tracking-wide text-strong uppercase">
                  {field.label}
                </label>
                <CustomDropdown
                  value={localFilters[field.key] || ""}
                  onChange={(val) => {
                    handleFilterChange(field.key, val);
                  }}
                  options={field.options}
                  placeholder={`Select ${field.label}`}
                />
              </div>
            ))}
          </div>

          <div className="sticky bottom-0 space-y-3 border-t border-line bg-surface px-4 py-3">
            <div className="flex gap-2">
              {activeFiltersCount > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleReset();
                  }}
                  className="flex-1 rounded-lg bg-[var(--tool-accent,var(--rahvana-primary))] px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--tool-accent-dark,var(--rahvana-primary-dark))]"
                >
                  Reset
                </button>
              )}
              <button
                onClick={() => setShowPopover(false)}
                className="flex-1 rounded-lg bg-line px-3 py-2 text-sm font-medium text-default transition-colors hover:bg-line-strong"
              >
                Done
              </button>
            </div>
            <div className="text-center text-xs text-subtle">
              Showing <span className="font-semibold text-strong">{itemCount}</span> of{" "}
              <span className="font-semibold text-strong">{totalCount}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
