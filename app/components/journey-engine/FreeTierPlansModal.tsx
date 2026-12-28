"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useJourneyEnvironment } from "@/lib/hooks/useJourneyEnvironment";
import { getJourneyUpgradeHref } from "@/lib/pricing/journeyUpgradeHref";

interface FreeTierPlansModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  journeyName?: string;
}

const HIGHLIGHTS = [
  "Step-by-step filing guides & personalized document checklists",
  "Secure Document Vault & live Case Strength health tracking",
  "Smart deadline alerts & USCIS case status monitoring guidance",
];

/**
 * Periodic decision-helper modal shown to free-tier users exploring a journey,
 * inviting them to view journey plans without interrupting their preview.
 */
export function FreeTierPlansModal({ open, onOpenChange, journeyName }: FreeTierPlansModalProps) {
  const { journeyCategory } = useJourneyEnvironment();
  const plansHref = getJourneyUpgradeHref(journeyCategory);

  const handleClose = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-border bg-card w-[92%] max-w-md rounded-2xl border p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-foreground text-lg font-bold tracking-tight">
                Interested in {journeyName ? `the ${journeyName}` : "this journey"}?
              </DialogTitle>
              <DialogDescription className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
                You&apos;re currently on the Free preview. Compare journey plans to unlock full
                guidance and tools that help you move forward with confidence.
              </DialogDescription>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="text-muted-foreground hover:bg-muted hover:text-foreground shrink-0 rounded-full p-1.5 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="border-border/80 bg-muted/40 mt-4 space-y-2 rounded-xl border p-3.5">
          {HIGHLIGHTS.map((item) => (
            <li
              key={item}
              className="text-foreground flex items-start gap-2.5 text-xs leading-relaxed"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col gap-2.5">
          <Link
            href={plansHref}
            onClick={handleClose}
            className="inline-flex w-full items-center justify-between gap-3 rounded-xl bg-[var(--rahvana-primary,#0d7a7e)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:opacity-95"
          >
            <span>Click here to see the journey plans</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>

          <button
            type="button"
            onClick={handleClose}
            className="border-border text-muted-foreground hover:bg-muted hover:text-foreground w-full cursor-pointer rounded-xl border bg-transparent px-4 py-2.5 text-xs font-semibold transition-colors"
          >
            Continue Free Preview
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
