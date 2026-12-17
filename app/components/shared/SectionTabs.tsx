"use client";

import type { ReactNode } from "react";

type SectionTab<T extends string> = {
  id: T;
  label: ReactNode;
  count?: {
    current: number;
    total: number;
  };
};

type SectionTabsProps<T extends string> = {
  tabs: SectionTab<T>[];
  activeTab: T;
  onChange: (tab: T) => void;
  ariaLabel: string;
};

export default function SectionTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  ariaLabel,
}: SectionTabsProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex w-full rounded-xl border border-line bg-surface p-1.5"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            aria-pressed={isActive}
            className={`flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-3 text-sm font-semibold transition-all duration-200 ${
              isActive
                ? "bg-surface-raised text-strong shadow-sm ring-1 ring-line"
                : "text-subtle hover:bg-surface-raised hover:text-strong"
            }`}
          >
            <span className="truncate">{tab.label}</span>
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
