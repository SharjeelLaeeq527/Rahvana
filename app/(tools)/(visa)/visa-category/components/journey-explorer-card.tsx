"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Hourglass, CheckCircle2, Radio } from "lucide-react";
import type { ExplorerJourneyCard as ExplorerJourneyCardType } from "../data/journeys";
import { getJourneyHrefByType } from "@/lib/constants/routes";
import { JourneyAccessModal, useIsJourneyPurchased } from "@/app/components/shared/JourneyAccessModal";

export function ExplorerJourneyCard({
  card,
  onSelect,
  showStartJourney = false,
  isExecutiveMaxed = false,
  executiveNotice,
  isSelected = false,
  topRightSlot,
  className = "",
}: {
  card: ExplorerJourneyCardType;
  onSelect?: () => void;
  showStartJourney?: boolean;
  isExecutiveMaxed?: boolean;
  executiveNotice?: React.ReactNode;
  isSelected?: boolean;
  topRightSlot?: React.ReactNode;
  className?: string;
}) {
  const isLive = card.status === "Live" && card.href;
  const [showAccessModal, setShowAccessModal] = useState(false);
  const isPurchased = useIsJourneyPurchased(card.code);
  const directJourneyHref = getJourneyHrefByType(card.code) || "/visa-category/ir1-journey";

  if (card.code === "K-1") {
    return <ComingSoonJourneyCard />;
  }

  return (
    <motion.article
      whileHover={isSelected ? undefined : { y: -5 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`group flex h-full flex-col overflow-hidden rounded-[1.35rem] border bg-surface-raised transition-all duration-200 ${
        isSelected
          ? "border-transparent shadow-[0_12px_36px_rgba(13,122,92,0.18)] ring-2 ring-primary ring-offset-2 ring-offset-surface"
          : "border-[var(--rv-line)] shadow-[0_20px_46px_-34px_rgba(12,27,51,0.48)]"
      } ${className}`}
    >
      <div className="relative h-80 overflow-hidden rounded-t-[1.35rem] isolate">
        <div
          className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
          style={{ backgroundImage: `url(${card.image})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[rgba(12,27,51,0.86)] via-[rgba(12,27,51,0.28)] to-transparent" />
        <div className="absolute top-4 left-4 flex items-center gap-2">
          {/* <span className="rounded-full bg-surface-raised/90 px-3 py-1 text-[11px] font-bold tracking-[0.16em] text-[var(--rahvana-primary-dark)] uppercase backdrop-blur">
            {card.category}
          </span> */}
          <span
            title={card.status}
            aria-label={card.status}
            className={`flex h-7 w-7 items-center justify-center rounded-full shadow-xs backdrop-blur ${
              isLive
                ? "bg-[var(--rahvana-secondary)]/90 text-[var(--rv-navy)]"
                : "bg-surface-raised/80 text-[var(--rv-muted)]"
            }`}
          >
            {isLive ? <Radio className="h-3.5 w-3.5" /> : <Hourglass className="h-3.5 w-3.5" />}
          </span>
        </div>
        {topRightSlot && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
            {topRightSlot}
          </div>
        )}
        <div className="absolute right-4 bottom-4 left-4 text-white">
          <p className="text-sm font-semibold tracking-[0.18em] text-white/70 uppercase">
            {card.code}
          </p>
          <h3 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">{card.title}</h3>
        </div>
      </div>

      <div className="mt-auto p-5">
        {executiveNotice ? (
          executiveNotice
        ) : isExecutiveMaxed ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" />
              <span className="leading-snug text-[13px]">
                Your <strong>{card.title}</strong> journey is on <strong>Executive</strong>, our
                highest plan. You have everything this journey offers.
              </span>
            </div>
            {/* Nothing left to buy, but the plans can still be looked at. */}
            <div className="flex flex-col gap-3 sm:flex-row">
                {onSelect && (
                  <button
                    type="button"
                    onClick={onSelect}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--rv-line)] bg-surface-raised px-5 py-3 text-xs font-semibold text-[var(--rv-navy)] transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rv-sky)]"
                  >
                    See what&apos;s included
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
            </div>
          </div>
        ) : isLive && card.href ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            {/* Learn More */}
            <Link
              href={card.href}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--rahvana-primary)] px-5 py-3 text-xs font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rahvana-primary-dark)]"
            >
              Explore Journey
              <ArrowRight className="h-4 w-4" />
            </Link>

            {/* Open Journey / Go to Journey — Explore page only */}
            {showStartJourney &&
              (isPurchased ? (
                <Link
                  href={directJourneyHref}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-primary bg-surface-raised px-5 py-3 text-xs font-semibold text-brand-text transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rahvana-primary-pale)]"
                >
                  Go to Journey
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAccessModal(true)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary bg-surface-raised px-5 py-3 text-xs font-semibold text-brand-text transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rahvana-primary-pale)]"
                >
                  Open Journey
                  <ArrowRight className="h-4 w-4" />
                </button>
              ))}

            {/* See Journey Plans */}
            {onSelect && (
              <button
                type="button"
                onClick={onSelect}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--rv-line)] bg-surface-raised px-5 py-3 text-xs font-semibold text-[var(--rv-navy)] transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--rv-sky)]"
              >
                See Journey Plans
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex w-full cursor-not-allowed items-center justify-center rounded-full bg-[var(--rv-sky)] px-5 py-3 text-sm font-semibold text-[var(--rv-muted)]"
          >
            Coming soon
          </button>
        )}
      </div>

      {showStartJourney && !isPurchased && (
        <JourneyAccessModal
          open={showAccessModal}
          onOpenChange={setShowAccessModal}
          journeyTitle={`${card.title} (${card.code})`}
          viewJourneyHref={directJourneyHref}
          plansHref={`/pricing?visa=${encodeURIComponent(card.code)}`}
        />
      )}
    </motion.article>
  );
}

function ComingSoonJourneyCard() {
  return (
    <motion.article
      whileHover={{ y: -5 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="guide-grid-bg relative flex h-full min-h-[341px] flex-col overflow-hidden rounded-[1.35rem] border border-[var(--rv-line)] bg-surface-raised p-6 text-center shadow-[0_20px_46px_-34px_rgba(12,27,51,0.48)]"
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--surface-raised)_88%,transparent),color-mix(in_srgb,var(--rv-sky)_72%,transparent))]" />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center">
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--rahvana-primary-pale)] text-brand-text"
        >
          <Hourglass className="h-7 w-7" />
        </motion.div>

        <p className="mt-6 text-xs font-bold tracking-[0.22em] text-brand-text uppercase">
          COMING SOON
        </p>

        <h3 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-subtle">
          More Journeys Coming Soon
        </h3>

        <p className="mt-3 max-w-xs text-sm leading-7 text-faint">
          More immigration pathways are on the way. Stay tuned.
        </p>
      </div>
    </motion.article>
  );
}
