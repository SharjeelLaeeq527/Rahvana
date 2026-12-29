/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { sevisFeeWindow, F1_SEVIS_FEE_WARN_DAYS } from "@/lib/journey/f1/sevisFeeWindow";

/**
 * Reusable guide blocks for facts that come from official sources.
 *
 * Every fact carries an internal review status:
 *   - "verified": read directly from an official page; `source_url` and `last_verified_at` are set.
 *   - "draft":    not yet checked against an official source. Shown as Draft, never as confirmed.
 *
 * Rendered by GuideStepRenderer when the guide_data contains fact_cards, location_cards or
 * official_references. Nothing here fetches data; the JSON is the only input.
 */

export type GuideFactStatus = "verified" | "draft";

export interface GuideFactCard {
  id: string;
  label: string;
  value: string;
  note?: string;
  status: GuideFactStatus;
  source_url?: string | null;
  source_label?: string;
  last_verified_at?: string | null;
}

export interface GuideLocationCard {
  id: string;
  name: string;
  summary?: string;
  status: GuideFactStatus;
  points: string[];
  source_url?: string | null;
  last_verified_at?: string | null;
}

export interface GuideOfficialReference {
  label: string;
  url: string;
  status: GuideFactStatus;
  last_verified_at?: string | null;
  note?: string;
}

const STATUS_PILL: Record<GuideFactStatus, { text: string; className: string }> = {
  verified: { text: "Verified", className: "bg-success-soft text-success" },
  draft: { text: "Draft", className: "bg-warning-soft text-warning" },
};

function StatusPill({ status }: { status: GuideFactStatus }) {
  const pill = STATUS_PILL[status] ?? STATUS_PILL.draft;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider ${pill.className}`}
    >
      {pill.text}
    </span>
  );
}

function VerificationLine({
  status,
  lastVerifiedAt,
  sourceUrl,
  sourceLabel,
}: {
  status: GuideFactStatus;
  lastVerifiedAt?: string | null;
  sourceUrl?: string | null;
  sourceLabel?: string;
}) {
  const verifiedText =
    status === "verified" && lastVerifiedAt
      ? `Checked against the official source on ${lastVerifiedAt}`
      : "Not yet checked against an official source. Confirm before you act on it.";
  return (
    <div className="mt-2 space-y-1 text-[11.5px] leading-[1.5] text-muted-foreground">
      <p>{verifiedText}</p>
      {sourceUrl && (
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline"
        >
          {sourceLabel || "Official source"}
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

/** Shown once per guide when any of its facts is still a draft. */
export function DraftFactsNotice({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <div className="mb-4 rounded-xl border border-warning bg-warning-soft p-3 text-[12.5px] leading-[1.6] text-warning">
      <strong className="font-semibold">Draft information.</strong> {count} item
      {count === 1 ? "" : "s"} on this page {count === 1 ? "is" : "are"} marked Draft. They are
      not yet checked against official sources. Confirm them with the official Mission website
      before you act on them.
    </div>
  );
}

/** Fee and fact cards, e.g. the visa application fee or the validity of a receipt. */
export function FactCards({ facts }: { facts: GuideFactCard[] }) {
  if (!facts || facts.length === 0) return null;
  return (
    <section className="mb-5 grid gap-3 sm:grid-cols-2" aria-label="Key facts">
      {facts.map((fact) => (
        <article key={fact.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[13px] font-semibold text-foreground">{fact.label}</h3>
            <StatusPill status={fact.status} />
          </div>
          <p className="mt-1 text-[18px] font-bold text-foreground">{fact.value}</p>
          {fact.note && (
            <p className="mt-1 text-[12.5px] leading-[1.6] text-muted-foreground">{fact.note}</p>
          )}
          <VerificationLine
            status={fact.status}
            lastVerifiedAt={fact.last_verified_at}
            sourceUrl={fact.source_url}
            sourceLabel={fact.source_label}
          />
        </article>
      ))}
    </section>
  );
}

/** Location-specific instruction cards, e.g. one per interview post. */
export function LocationCards({ locations }: { locations: GuideLocationCard[] }) {
  if (!locations || locations.length === 0) return null;
  return (
    <section className="mb-5 space-y-3" aria-label="Interview locations">
      {locations.map((loc) => (
        <article key={loc.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-[14px] font-semibold text-foreground">{loc.name}</h3>
            <StatusPill status={loc.status} />
          </div>
          {loc.summary && (
            <p className="mt-1 text-[12.5px] leading-[1.6] text-muted-foreground">{loc.summary}</p>
          )}
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-[1.6] text-foreground">
            {loc.points.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
          <VerificationLine
            status={loc.status}
            lastVerifiedAt={loc.last_verified_at}
            sourceUrl={loc.source_url}
            sourceLabel="Official post information"
          />
        </article>
      ))}
    </section>
  );
}

/** Official references with the date each one was checked. */
export function OfficialReferences({ references }: { references: GuideOfficialReference[] }) {
  if (!references || references.length === 0) return null;
  return (
    <section className="mb-5 rounded-xl border border-border bg-card p-4" aria-label="Official references">
      <h3 className="mb-2 text-[13px] font-semibold text-foreground">Official references</h3>
      <ul className="space-y-3">
        {references.map((ref) => (
          <li key={ref.url} className="text-[13px] leading-[1.6]">
            <div className="flex items-start justify-between gap-3">
              <a
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline"
              >
                {ref.label}
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <StatusPill status={ref.status} />
            </div>
            <p className="text-[11.5px] text-muted-foreground">
              {ref.status === "verified" && ref.last_verified_at
                ? `Last verified ${ref.last_verified_at}`
                : "Not yet verified"}
              {ref.note ? `. ${ref.note}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Counts draft items across the blocks of one guide, for DraftFactsNotice. */
export function countDraftItems(guideData: any): number {
  if (!guideData) return 0;
  const facts: Array<{ status?: string }> = [
    ...(guideData.fact_cards ?? []),
    ...(guideData.location_cards ?? []),
    ...(guideData.official_references ?? []),
  ];
  return facts.filter((f) => f.status === "draft").length;
}

/**
 * SEVIS fee window warning. Shown only when the applicant has recorded a SEVIS fee payment
 * date (`paidOn`, YYYY-MM-DD). Nothing is shown while no date is recorded.
 * The 365-day window comes from the F-1 implementation plan and is not yet verified, so the
 * notice says so.
 */
export function SevisFeeWindowNotice({ paidOn, today }: { paidOn: unknown; today?: Date }) {
  if (typeof paidOn !== "string" || !paidOn) return null;
  const win = sevisFeeWindow(paidOn, today ?? new Date());
  if (win.status === "not_paid" || win.daysLeft === null) return null;

  const tone =
    win.status === "expired"
      ? "border-danger bg-danger-soft text-danger"
      : win.status === "expiring"
        ? "border-warning bg-warning-soft text-warning"
        : "border-line bg-surface text-default";
  const message =
    win.status === "expired"
      ? `Your SEVIS fee window ended on ${win.expiresOn}. Talk to your DSO before you book or travel.`
      : win.status === "expiring"
        ? `Your SEVIS fee window ends on ${win.expiresOn}, in ${win.daysLeft} days. Book and attend your interview before then.`
        : `Your SEVIS fee window ends on ${win.expiresOn}.`;

  return (
    <div role="status" className={`mb-4 rounded-xl border p-3 text-[12.5px] leading-[1.6] ${tone}`}>
      <strong className="font-semibold">SEVIS fee window.</strong> {message} The 365-day window is
      from the F-1 plan and is not yet verified against the official rule. Warning starts{" "}
      {F1_SEVIS_FEE_WARN_DAYS} days before expiry.
    </div>
  );
}
