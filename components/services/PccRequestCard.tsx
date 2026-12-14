"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * My-Resources-style request card for a PCC (Sindh) filing.
 * Extracted from app/(main)/services/page.tsx so the exact same card can be
 * shown in My Resources and inside journey-embedded service views.
 */

export interface PccRequestRow {
  id: string;
  request_id?: string;
  full_name?: string;
  status?: string;
  district?: string;
  purpose?: string;
  province?: string;
  admin_notes?: string;
  created_at?: string;
  received_at?: string;
  source?: string;
  journey_slug?: string;
  applicant_id?: string; // F-4: identifies which applicant submitted this request
}

/** Collapsible admin message block (same pattern as the services page). */
export function CollapsibleAdminNotes({ notes }: { notes: string }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-primary/30">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between bg-brand-soft/70 px-3 py-2 text-xs font-bold text-brand-text transition-colors hover:bg-brand-soft focus:outline-none"
      >
        <span>Admin Message</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="border-t border-primary/30 bg-surface-raised px-3 py-2.5 text-xs leading-relaxed text-default">
          {notes}
        </div>
      )}
    </div>
  );
}

export function PccRequestCard({ req }: { req: PccRequestRow }) {
  return (
    <div className="rounded-xl border border-line bg-surface-sunken/50 p-4 transition hover:bg-surface-sunken">
      <div className="mb-2 flex items-start justify-between">
        <div>
          <span className="rounded bg-brand-soft px-2 py-0.5 font-mono text-xs font-bold text-brand-text">
            {req.request_id}
          </span>
          <h4 className="mt-1 font-semibold text-strong">{req.full_name}</h4>
          {/* F-4: Show applicant ID if present */}
          {req.applicant_id && (
            <p className="mt-1 text-xs text-subtle">
              <span className="font-medium">Applicant ID:</span> {req.applicant_id}
            </p>
          )}
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
            req.status === "completed"
              ? "bg-success-soft text-success"
              : req.status === "in_progress"
                ? "bg-info-soft text-info"
                : req.status === "action_required"
                  ? "bg-danger-soft text-danger"
                  : "bg-warning-soft text-warning"
          }`}
        >
          {req.status?.replace("_", " ") || "Pending"}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-2 text-xs text-subtle">
        <div>
          <span className="font-medium">District:</span> {req.district}
        </div>
        <div>
          <span className="font-medium">Purpose:</span> {req.purpose}
        </div>
        {req.created_at && (
          <div className="col-span-2 mt-1">
            <span className="font-medium">Filed On:</span>{" "}
            {new Date(req.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </div>
        )}
      </div>
      {req.admin_notes && <CollapsibleAdminNotes notes={req.admin_notes} />}
    </div>
  );
}

export default PccRequestCard;
