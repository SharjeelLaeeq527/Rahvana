"use client";

import type { ReactNode } from "react";

export type SectionTab<T extends string> = {
  id: T;
  label: ReactNode;
  count?: {
    current: number;
    total: number;
  };
  /** Optional custom indicator rendered after the label (e.g. a status dot or issue count). */
  indicator?: ReactNode;
};

type SectionTabsProps<T extends string> = {
  tabs: SectionTab<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
  /** Compact density for dense report / toolbar contexts. */
  compact?: boolean;
  /** Allow horizontal scrolling instead of compressing tabs on narrow screens. */
  scrollable?: boolean;
  className?: string;
};

export default function SectionTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
  compact = false,
  scrollable = false,
  className = "",
}: SectionTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex w-full rounded-xl border border-line bg-surface ${
        compact ? "gap-1 p-1" : "p-1.5"
      } ${scrollable ? "overflow-x-auto" : ""} ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            onClick={() => onChange(tab.id)}
            aria-selected={isActive}
            className={`flex items-center justify-center rounded-lg font-semibold transition-all duration-200 ${
              scrollable ? "shrink-0 whitespace-nowrap" : "min-w-0 flex-1"
            } ${
              compact ? "gap-1.5 px-3 py-2 text-xs" : "gap-2 px-3 py-3 text-sm"
            } ${
              isActive
                ? "bg-surface-raised text-strong shadow-sm ring-1 ring-line"
                : "text-subtle hover:bg-surface-raised/60 hover:text-strong"
            }`}
          >
            <span className="truncate">{tab.label}</span>
            {tab.indicator}
            {tab.count && (
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  isActive ? "bg-brand-soft text-brand-text" : "bg-surface-raised text-subtle"
                }`}
              >
                {tab.count.current}/{tab.count.total}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
