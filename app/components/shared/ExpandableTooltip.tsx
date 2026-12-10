"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface ExpandableTooltipProps {
  icon: React.ReactNode;
  title: string;
  message: string;
  defaultOpen?: boolean;
}

export const ExpandableTooltip = ({
  icon,
  title,
  message,
  defaultOpen = true,
}: ExpandableTooltipProps) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="mb-6 border border-brand/30 rounded-lg bg-rahvana-primary-pale overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-rahvana-primary/10 transition-colors duration-200"
      >
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded-full bg-rahvana-primary text-white text-xs flex items-center justify-center font-semibold">
            {icon}
          </div>
          <span className="text-sm font-medium text-brand-text">{title}</span>
        </div>
        <ChevronDown
          size={18}
          className={`text-brand transition-transform duration-300 ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="px-4 py-3 border-t border-brand/30 bg-surface-raised">
          <p className="text-xs text-brand-text leading-relaxed">{message}</p>
        </div>
      )}
    </div>
  );
};
