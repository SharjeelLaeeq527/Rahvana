"use client";

import { Button } from "@/components/ui/button";
import { BookOpen, Mic, Zap } from "lucide-react";

interface InterviewModeTabsProps {
  mode: "prep" | "rapid" | "mock";
  onPrep: () => void;
  onRapid: () => void;
  onMock: () => void;
}

export function InterviewModeTabs({ mode, onPrep, onRapid, onMock }: InterviewModeTabsProps) {
  return (
    <>
      {/* Mobile: Segmented Control */}
      <div className="flex w-full rounded-xl border border-line bg-surface p-1 md:hidden">
        {/* Prep */}
        <button
          type="button"
          onClick={onPrep}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all duration-200 ${
            mode === "prep" ? "bg-rahvana-primary text-white shadow-sm" : "text-brand-text hover:bg-surface-raised"
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>Prep</span>
        </button>

        {/* Rapid */}
        <button
          type="button"
          onClick={onRapid}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all duration-200 ${
            mode === "rapid" ? "bg-[#6b5b7b] text-white shadow-sm" : "text-[#6b5b7b] dark:text-[#c4b5d4] hover:bg-surface-raised"
          }`}
        >
          <Zap className="h-4 w-4 shrink-0" />
          <span>Rapid</span>
        </button>

        {/* Mock */}
        <button
          type="button"
          onClick={onMock}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all duration-200 ${
            mode === "mock" ? "bg-[#db8090] text-white shadow-sm" : "text-[#db8090] hover:bg-surface-raised"
          }`}
        >
          <Mic className="h-4 w-4 shrink-0" />
          <span>Mock</span>
        </button>
      </div>

      {/* Desktop: Full Buttons */}
      <div className="mx-auto hidden items-center justify-center gap-3 md:flex">
        {/* Prep Mode */}
        <Button
          onClick={onPrep}
          variant={mode === "prep" ? "default" : "outline"}
          className={`w-full transition-all duration-200 md:w-auto ${
            mode === "prep"
              ? "bg-rahvana-primary shadow-[0_4px_16px_-4px_rgba(13,115,119,0.4)] hover:bg-rahvana-primary-dark"
              : "border-brand/35 bg-brand/5 text-brand-text hover:border-brand/35 hover:bg-brand/5 hover:text-brand-text"
          }`}
        >
          <BookOpen
            className={`mr-2 h-4 w-4 ${mode === "prep" ? "text-white" : "text-brand-text"}`}
          />
          Prep Mode
        </Button>

        {/* Rapid Fire */}
        <Button
          onClick={onRapid}
          variant={mode === "rapid" ? "default" : "outline"}
          className={`w-full transition-all duration-200 md:w-auto ${
            mode === "rapid"
              ? "bg-[#6b5b7b] shadow-[0_4px_16px_-4px_rgba(107,91,123,0.4)] hover:bg-[#5a4a6a]"
              : "border-[#cdadcc] bg-[#cdadcc]/10 text-[#6b5b7b] dark:text-[#c4b5d4] hover:border-[#cdadcc] hover:bg-[#cdadcc]/10 hover:text-[#6b5b7b] hover:dark:text-[#c4b5d4]"
          }`}
        >
          <Zap className={`mr-2 h-4 w-4 ${mode === "rapid" ? "text-white" : "text-[#cdadcc]"}`} />
          Rapid Fire Mode
        </Button>

        {/* Mock Interview */}
        <Button
          onClick={onMock}
          variant={mode === "mock" ? "default" : "outline"}
          className={`w-full transition-all duration-200 md:w-auto ${
            mode === "mock"
              ? "bg-[#db8090] shadow-[0_4px_16px_-4px_rgba(219,128,144,0.45)] hover:bg-[#c96f80]"
              : "border-[#db8090]/40 bg-[#db8090]/6 text-[#db8090] hover:border-[#db8090]/40 hover:bg-[#db8090]/6 hover:text-[#db8090]"
          }`}
        >
          <Mic className={`mr-2 h-4 w-4 ${mode === "mock" ? "text-white" : "text-[#db8090]"}`} />
          Mock Interview Mode
        </Button>
      </div>
    </>
  );
}
