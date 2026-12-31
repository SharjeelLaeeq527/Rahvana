"use client";

import React from "react";
import { ExternalLink } from "lucide-react";
import { sevisFeeWindow, F1_SEVIS_FEE_WARN_DAYS } from "@/lib/journey/f1/sevisFeeWindow";

/**
 * Reusable guide blocks for facts that come from official sources.
 *
 * Every fact carries an internal review status:
 *   - "verified": read directly from an official page; `source_url` and `last_verified_at` are set.
 *   - "draft":    not yet checked against an official source. The block says so once; never shown as confirmed.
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

const LINK_CLASS =
  "inline-flex items-center gap-1 font-semibold text-brand-text underline-offset-2 hover:underline";

function SourceLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
      {children}
      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
    </a>
  );
}

/** One line per block instead of a pill per item. Drafts must never look confirmed. */
function DraftNote({ items }: { items: Array<{ status: GuideFactStatus }> }) {
  const drafts = items.filter((i) => i.status !== "verified").length;
  if (drafts === 0) return null;
  return (
    <p className="text-[12.5px] leading-[1.6] text-warning">
      {drafts === items.length ? "These details are" : "Items without a checked date are"} not
      confirmed yet. Check the official website before you pay or act on them.
    </p>
  );
}

const checkedOn = (item: { status: GuideFactStatus; last_verified_at?: string | null }) =>
  item.status === "verified" && item.last_verified_at
    ? `Checked on the official website on ${item.last_verified_at}`
    : null;

/** Fees and rules, collapsed so the step itself stays short. */
export function FactCards({ facts }: { facts: GuideFactCard[] }) {
  if (!facts || facts.length === 0) return null;
  return (
    <details className="mb-5 rounded-2xl border border-line bg-surface-raised">
      <summary className="cursor-pointer px-5 py-4 text-[14px] font-semibold text-strong">
        Fees and rules to check
      </summary>
      <div className="space-y-4 px-5 pb-5">
        <DraftNote items={facts} />
        {facts.map((fact) => (
          <div key={fact.id} className="border-t border-line pt-4 text-[13px] leading-[1.6]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="font-semibold text-default">{fact.label}</h3>
              <p className="font-bold text-strong">{fact.value}</p>
            </div>
            {fact.note && <p className="mt-1 text-subtle">{fact.note}</p>}
            {checkedOn(fact) && <p className="mt-1 text-[12px] text-subtle">{checkedOn(fact)}</p>}
            {fact.source_url && (
              <SourceLink href={fact.source_url}>{fact.source_label || "Official source"}</SourceLink>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}

/** Location-specific instruction cards, e.g. one per interview post. */
export function LocationCards({ locations }: { locations: GuideLocationCard[] }) {
  if (!locations || locations.length === 0) return null;
  return (
    <section className="mb-5 space-y-3" aria-label="Interview locations">
      <DraftNote items={locations} />
      {locations.map((loc) => (
        <article key={loc.id} className="rounded-2xl border border-line bg-surface-raised p-5">
          <h3 className="text-[14px] font-semibold text-strong">{loc.name}</h3>
          {loc.summary && <p className="mt-1 text-[12.5px] leading-[1.6] text-subtle">{loc.summary}</p>}
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-[1.6] text-default">
            {loc.points.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
          <div className="mt-2 text-[12px] text-subtle">
            {checkedOn(loc) && <p>{checkedOn(loc)}</p>}
            {loc.source_url && <SourceLink href={loc.source_url}>Official post information</SourceLink>}
          </div>
        </article>
      ))}
    </section>
  );
}

/** Plain list of official links. */
export function OfficialReferences({ references }: { references: GuideOfficialReference[] }) {
  if (!references || references.length === 0) return null;
  return (
    <section className="mb-5" aria-label="Official links">
      <h3 className="mb-2 text-[13px] font-semibold text-strong">Official links</h3>
      <ul className="space-y-1.5 text-[13px] leading-[1.6]">
        {references.map((ref) => (
          <li key={ref.url}>
            <SourceLink href={ref.url}>{ref.label}</SourceLink>
          </li>
        ))}
      </ul>
    </section>
  );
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
