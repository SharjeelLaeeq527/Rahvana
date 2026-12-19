"use client";

import Link from "next/link";
import { ArrowRight, CreditCard, Eye, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

interface JourneyAccessModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  journeyTitle?: string;
  viewJourneyHref?: string;
  onViewJourney?: () => void;
  plansHref?: string;
}

export function JourneyAccessModal({
  open,
  onOpenChange,
  journeyTitle,
  viewJourneyHref,
  onViewJourney,
  plansHref = "/pricing",
}: JourneyAccessModalProps) {
  const handleClose = () => onOpenChange(false);

  const handleViewJourneyClick = () => {
    handleClose();
    onViewJourney?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[92%] max-w-md rounded-2xl border border-[var(--rv-line)] bg-surface-raised p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <DialogTitle className="text-xl font-bold tracking-tight text-[var(--rv-navy)]">
              {journeyTitle ? `Continue to ${journeyTitle}` : "Choose how to continue"}
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm leading-relaxed text-[var(--rv-soft)]">
              You can preview this journey roadmap for free. To start, save progress, and unlock
              resources, choose a plan first.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="shrink-0 rounded-full p-1.5 text-[var(--rv-muted)] transition-colors hover:bg-[var(--rv-sky)] hover:text-[var(--rv-navy)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {viewJourneyHref ? (
            <Link
              href={viewJourneyHref}
              onClick={handleClose}
              className="inline-flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--rv-line)] bg-surface-raised px-4 py-3.5 text-sm font-semibold text-[var(--rv-navy)] transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rv-sky)]"
            >
              <span className="flex items-center gap-2.5">
                <Eye className="h-4 w-4 text-brand-text" />
                <span>View Journey (Free)</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[var(--rv-muted)]" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleViewJourneyClick}
              className="inline-flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--rv-line)] bg-surface-raised px-4 py-3.5 text-sm font-semibold text-[var(--rv-navy)] transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rv-sky)]"
            >
              <span className="flex items-center gap-2.5">
                <Eye className="h-4 w-4 text-brand-text" />
                <span>View Journey (Free)</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[var(--rv-muted)]" />
            </button>
          )}

          <Link
            href={plansHref}
            onClick={handleClose}
            className="inline-flex w-full items-center justify-between gap-3 rounded-xl bg-[var(--rahvana-primary)] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rahvana-primary-dark)]"
          >
            <span className="flex items-center gap-2.5">
              <CreditCard className="h-4 w-4" />
              <span>See Plans &amp; Buy</span>
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
