"use client";

import React from "react";
// import { ChevronRight } from "lucide-react";

interface StepHeaderProps {
  stepNumber?: number;
  chapterNumber: number;
  chapterName: string;
  stepName: string;
  stepDescription?: string;
  isBeneficiaryTheme?: boolean;
}

export const StepHeader: React.FC<StepHeaderProps> = ({
  chapterNumber,
  chapterName,
  stepName,
  stepDescription,
  isBeneficiaryTheme,
}) => {
  return (
    <div className="flex flex-col mb-3.5 sm:mb-4 mt-0 pt-0 animate-in fade-in slide-in-from-top-4 duration-500">
      {/* Main Title */}
      <h1 className="text-[clamp(28px,4vw,36px)] font-bold text-foreground leading-[1.15] tracking-tight mb-2">
        {stepName}
      </h1>

      {/* Description */}
      {stepDescription && (
        <p className="text-muted-foreground text-[15px] leading-relaxed max-w-[540px]">
          {stepDescription}
        </p>
      )}
    </div>
  );
};
