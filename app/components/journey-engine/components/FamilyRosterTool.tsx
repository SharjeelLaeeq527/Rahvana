"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useCandidate } from "@/app/context/CandidateContext";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { useLanguage } from "@/app/context/LanguageContext";
import { useToast } from "@/app/components/shared/ToastProvider";
import type { JourneyApplicant } from "@/types/applicant";

interface FamilyRosterToolProps {
  /** Called after a successful roster change (refresh wizard flags/progress). */
  onRosterSaved?: () => void;
  /** Step entitlement guard; returns false (and shows the upgrade modal) when locked. */
  guard?: () => boolean;
}

type Draft = {
  derivativeId?: string;
  relation: "Spouse" | "Child";
  fullName: string;
  dateOfBirth: string;
  isMarried: boolean;
  hasArrestRecord: boolean;
  status: "active" | "joining_later";
};

const EMPTY: Draft = {
  relation: "Child",
  fullName: "",
  dateOfBirth: "",
  isMarried: false,
  hasArrestRecord: false,
  status: "active",
};

/**
 * F-4 "Who is coming with you?" roster editor. Writes ONLY through
 * POST /api/candidate/derivatives (never the debounced profile saver), then refreshes
 * the profile (roster) and the wizard (projected flags + reopened parents).
 */
export function FamilyRosterTool({ onRosterSaved, guard }: FamilyRosterToolProps) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const { activeCandidate, activeApplicants } = useCandidate();
  const { refreshProfile } = useUserProfile();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const derivatives = activeApplicants.filter((a) => a.relation !== "Principal");

  async function send(payload: Record<string, unknown>): Promise<boolean> {
    setBusy(true);
    try {
      const res = await fetch("/api/candidate/derivatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidateId: activeCandidate.id, ...payload }),
      });
      const json = await res.json().catch(() => null);
      // The roster may have changed even when the projection sync failed
      await refreshProfile();
      if (!res.ok) {
        showToast(
          json?.projectionSyncFailed
            ? t("journeyApplicants.roster.syncFailed")
            : json?.error || "Something went wrong. Please try again.",
          "error"
        );
        return false;
      }
      onRosterSaved?.();
      showToast(t("journeyApplicants.roster.saved"), "success");
      return true;
    } catch {
      showToast("Something went wrong. Please try again.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!draft || (guard && !guard())) return;
    const ok = await send({
      action: "upsert",
      derivativeId: draft.derivativeId,
      derivative: {
        relation: draft.relation,
        fullName: draft.fullName,
        dateOfBirth: draft.dateOfBirth || undefined,
        isMarried: draft.relation === "Child" ? draft.isMarried : undefined,
        hasArrestRecord: draft.hasArrestRecord || undefined,
        status: draft.status,
        formsFilledBy: "principal",
      },
    });
    if (ok) setDraft(null);
  }

  async function remove(person: JourneyApplicant) {
    if (guard && !guard()) return;
    const reason = window.prompt(t("journeyApplicants.roster.removeReason"));
    if (!reason || !reason.trim()) return;
    await send({ action: "remove", derivativeId: person.id, reason: reason.trim() });
  }

  return (
    <div className="mx-auto w-full max-w-[680px] rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
      <h3 className="text-[16px] font-extrabold text-slate-900">
        {t("journeyApplicants.roster.title")}
      </h3>
      <p className="mt-1 text-[13px] text-slate-600">{t("journeyApplicants.roster.subtitle")}</p>

      <ul className="mt-4 flex flex-col gap-2">
        {derivatives.length === 0 && (
          <li className="text-[13px] text-slate-500">{t("journeyApplicants.roster.empty")}</li>
        )}
        {derivatives.map((person) => (
          <li
            key={person.id}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-bold text-slate-800">{person.fullName}</p>
              <p className="text-[12px] text-slate-500">
                {t(`journeyApplicants.relation.${person.relation}`)}
                {person.status === "joining_later" && (
                  <>
                    {" | "}
                    {t("journeyApplicants.statusJoiningLater")}
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label={t("journeyApplicants.roster.edit")}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              disabled={busy}
              onClick={() =>
                setDraft({
                  derivativeId: person.id,
                  relation: person.relation === "Spouse" ? "Spouse" : "Child",
                  fullName: person.fullName,
                  dateOfBirth: person.dateOfBirth || "",
                  isMarried: !!person.isMarried,
                  hasArrestRecord: !!person.hasArrestRecord,
                  status: person.status === "joining_later" ? "joining_later" : "active",
                })
              }
            >
              <Pencil size={16} />
            </button>
            <button
              type="button"
              aria-label={t("journeyApplicants.roster.remove")}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
              disabled={busy}
              onClick={() => remove(person)}
            >
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>

      {draft ? (
        <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 p-3">
          <label className="grid gap-1 text-[12px] font-bold text-slate-600">
            {t("journeyApplicants.roster.relationLabel")}
            <select
              className="min-h-11 rounded-lg border border-slate-300 px-2 text-[14px]"
              value={draft.relation}
              onChange={(e) => setDraft({ ...draft, relation: e.target.value as Draft["relation"] })}
            >
              <option value="Spouse">{t("journeyApplicants.relation.Spouse")}</option>
              <option value="Child">{t("journeyApplicants.relation.Child")}</option>
            </select>
          </label>
          <label className="grid gap-1 text-[12px] font-bold text-slate-600">
            {t("journeyApplicants.roster.fullName")}
            <input
              className="min-h-11 rounded-lg border border-slate-300 px-3 text-[14px]"
              value={draft.fullName}
              onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-[12px] font-bold text-slate-600">
            {t("journeyApplicants.roster.dateOfBirth")}
            <input
              type="date"
              className="min-h-11 rounded-lg border border-slate-300 px-3 text-[14px]"
              value={draft.dateOfBirth}
              onChange={(e) => setDraft({ ...draft, dateOfBirth: e.target.value })}
            />
          </label>
          {draft.relation === "Child" && (
            <label className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-slate-700">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={draft.isMarried}
                onChange={(e) => setDraft({ ...draft, isMarried: e.target.checked })}
              />
              {t("journeyApplicants.roster.isMarried")}
            </label>
          )}
          <label className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-slate-700">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={draft.hasArrestRecord}
              onChange={(e) => setDraft({ ...draft, hasArrestRecord: e.target.checked })}
            />
            {t("journeyApplicants.roster.hasArrestRecord")}
          </label>
          <label className="grid gap-1 text-[12px] font-bold text-slate-600">
            {t("journeyApplicants.roster.statusLabel")}
            <select
              className="min-h-11 rounded-lg border border-slate-300 px-2 text-[14px]"
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft["status"] })}
            >
              <option value="active">{t("journeyApplicants.statusTodo")}</option>
              <option value="joining_later">{t("journeyApplicants.statusJoiningLater")}</option>
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              className="bg-primary min-h-11 flex-1 rounded-xl px-4 font-bold text-white disabled:opacity-60"
              disabled={busy || !draft.fullName.trim()}
              onClick={save}
            >
              {t("journeyApplicants.roster.save")}
            </button>
            <button
              type="button"
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-4 font-bold text-slate-700"
              disabled={busy}
              onClick={() => setDraft(null)}
            >
              {t("journeyApplicants.roster.cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 font-bold text-slate-700 hover:bg-slate-50"
          disabled={busy}
          onClick={() => {
            if (guard && !guard()) return;
            setDraft({ ...EMPTY });
          }}
        >
          <Plus size={16} /> {t("journeyApplicants.roster.add")}
        </button>
      )}
    </div>
  );
}
