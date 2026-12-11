"use client";

import { cn } from "@/lib/utils";

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}

export const ToggleSwitch = ({ checked, onChange, className }: ToggleSwitchProps) => {
  return (
    <div className="flex items-center gap-3">
      {/* No text - left of toggle */}
      <span
        className={cn(
          "text-sm font-medium transition-colors duration-200",
          checked ? "text-faint" : "text-default"
        )}
      >
        No
      </span>

      {/* Toggle button */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors duration-200",
          checked ? "bg-primary" : "bg-line-strong",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
          className
        )}
      >
        <span
          className={cn(
            "inline-flex h-5 w-5 transform items-center justify-center rounded-full bg-surface-raised shadow-md transition-transform duration-200",
            checked ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>

      {/* Yes text - right of toggle */}
      <span
        className={cn(
          "text-sm font-medium transition-colors duration-200",
          checked ? "text-default" : "text-faint"
        )}
      >
        Yes
      </span>
    </div>
  );
};
