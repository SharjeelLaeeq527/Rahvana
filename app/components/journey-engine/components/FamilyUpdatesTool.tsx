"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { useCandidate } from "@/app/context/CandidateContext";
import {
  deriveDerivativeCaseFlags,
  validateAndNormalizeDerivatives,
  type DerivativeInput,
} from "@/lib/candidate/derivatives";
import type { JourneyApplicant, JourneyApplicantStatus } from "@/types/applicant";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { calculateUtcAge } from "@/lib/journey/applicantHelpers";
import FieldLabel from "../../shared/FieldLabel";

const RELATION_OPTIONS = [
  { value: "Spouse", label: "Spouse" },
  { value: "Child", label: "Unmarried Child" },
];

interface FamilyUpdatesToolProps {
  tool: {
    eyebrow?: string;
    life_events?: Array<{ title: string; detail: string; severity?: "info" | "warning" }>;
  };
  state: WizardState;
  actions: {
    updateMetadata: (data: Record<string, unknown>) => void | Promise<void>;
    refreshProgress?: () => Promise<void>;
  };
  guard?: () => boolean;
}

const REMOVAL_REASONS = [
  "Child married (ineligible as derivative)",
  "Aged out (not CSPA protected)",
  "No longer immigrating",
  "Deceased",
  "Added in error",
];

function toDerivativeInputs(items: ReadonlyArray<JourneyApplicant>): DerivativeInput[] {
  return items
    .filter(
      (d): d is JourneyApplicant & { relation: "Spouse" | "Child" } => d.relation !== "Principal"
    )
    .map((d) => ({
      id: d.id,
      relation: d.relation,
      fullName: d.fullName,
      dateOfBirth: d.dateOfBirth,
      formsFilledBy: d.formsFilledBy,
      status: d.status,
      isMarried: d.isMarried,
      hasArrestRecord: d.hasArrestRecord,
      notes: d.statusReason,
    }));
}

export const FamilyUpdatesTool: React.FC<FamilyUpdatesToolProps> = ({
  tool,
  state,
  actions,
  guard,
}) => {
  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }

  const md = (state?.metadata || {}) as Record<string, unknown>;
  const savedCheckpoint =
    md.f4FamilyUpdates && typeof md.f4FamilyUpdates === "object"
      ? (md.f4FamilyUpdates as Record<string, unknown>)
      : undefined;

  const initialDerivatives = useMemo<JourneyApplicant[]>(() => {
    if (candidateCtx?.activeCandidate?.derivatives?.length) {
      return candidateCtx.activeCandidate.derivatives;
    }
    if (Array.isArray(md.f4Derivatives)) {
      return md.f4Derivatives as JourneyApplicant[];
    }
    return [];
  }, [candidateCtx?.activeCandidate?.derivatives, md.f4Derivatives]);

  const [derivatives, setDerivatives] = useState<JourneyApplicant[]>(initialDerivatives);
  const [newRelation, setNewRelation] = useState<"Spouse" | "Child">("Spouse");
  const [newName, setNewName] = useState("");
  const [newDob, setNewDob] = useState("");
  const [newStatus, setNewStatus] = useState<JourneyApplicantStatus>("active");
  const [contactConfirmed, setContactConfirmed] = useState<boolean>(
    Boolean(savedCheckpoint?.contactConfirmed)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const visibleDerivatives = derivatives.filter((d) => d.status !== "removed");
  const removedDerivatives = derivatives.filter((d) => d.status === "removed");
  const flags = deriveDerivativeCaseFlags(derivatives);
  const now = new Date();
  const todayMax = now.toISOString().split("T")[0];
  // Strictly under 21 years old: earliest allowed DOB is 21 years ago + 1 UTC day.
  const childDobMin = new Date(
    Date.UTC(now.getUTCFullYear() - 21, now.getUTCMonth(), now.getUTCDate() + 1)
  )
    .toISOString()
    .split("T")[0];

  const handleAddDerivative = () => {
    setErrorMsg(null);
    setSavedBanner(false);

    if (newRelation === "Child") {
      const trimmedDob = newDob.trim();
      if (!trimmedDob) {
        setErrorMsg("Date of birth is required when adding an unmarried child.");
        return;
      }
      const childAge = calculateUtcAge(trimmedDob);
      if (childAge === null || trimmedDob > todayMax) {
        setErrorMsg("Please enter a valid date of birth that is not in the future.");
        return;
      }
      if (childAge >= 21) {
        setErrorMsg("Derivative child must be under 21 years old.");
        return;
      }
    }

    const candidateList: DerivativeInput[] = [
      ...toDerivativeInputs(derivatives),
      {
        relation: newRelation,
        fullName: newName,
        dateOfBirth: newDob || undefined,
        status: newStatus,
        maritalStatus: newRelation === "Child" ? "unmarried" : undefined,
      },
    ];

    const check = validateAndNormalizeDerivatives(candidateList);
    if (!check.valid) {
      setErrorMsg(check.errors[0] || "Could not add family member.");
      return;
    }

    setDerivatives(check.derivatives);
    setWarnings(check.warnings);
    setNewName("");
    setNewDob("");
  };

  const handleToggleJoiningLater = (id: string) => {
    setSavedBanner(false);
    setDerivatives((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, status: d.status === "joining_later" ? "active" : "joining_later" }
          : d
      )
    );
  };

  const handleSoftRemove = (id: string, reason: string) => {
    setSavedBanner(false);
    setDerivatives((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status: "removed", removed: true, statusReason: reason } : d
      )
    );
  };

  const handleRestore = (id: string) => {
    setErrorMsg(null);
    setSavedBanner(false);
    const nextList: DerivativeInput[] = toDerivativeInputs(
      derivatives.map((d) =>
        d.id === id ? { ...d, status: "active" as const, removed: false } : d
      )
    );
    const check = validateAndNormalizeDerivatives(nextList);
    if (!check.valid) {
      setErrorMsg(check.errors[0] || "Cannot restore this person.");
      return;
    }
    setDerivatives(check.derivatives);
    setWarnings(check.warnings);
  };

  const handleSaveRoster = async () => {
    if (guard && !guard()) return;
    setErrorMsg(null);
    setSaving(true);
    setSavedBanner(false);

    try {
      const normalizedInputs = toDerivativeInputs(derivatives);
      const check = validateAndNormalizeDerivatives(normalizedInputs);
      if (!check.valid) {
        setErrorMsg(check.errors[0] || "Please fix derivative entries before saving.");
        return;
      }

      let finalDerivatives = check.derivatives;
      let finalFlags = check.flags;
      let finalWarnings = check.warnings;
      let savedViaServerRoute = false;

      if (candidateCtx?.saveDerivatives && candidateCtx?.activeCandidate?.id) {
        const result = await candidateCtx.saveDerivatives(
          candidateCtx.activeCandidate.id,
          toDerivativeInputs(check.derivatives),
          state.backendId || null
        );
        finalDerivatives = result.derivatives || check.derivatives;
        finalFlags = result.flags || check.flags;
        finalWarnings = result.warnings || check.warnings;
        savedViaServerRoute = true;
      }

      await actions.updateMetadata({
        ...(savedViaServerRoute
          ? {}
          : {
              f4Derivatives: finalDerivatives,
            }),
        f4FamilyUpdates: {
          contactConfirmed,
          updatedAt: new Date().toISOString(),
          derivativeCount: finalFlags?.derivative_count ?? check.flags.derivative_count,
        },
      });
      if (savedViaServerRoute && actions.refreshProgress) {
        await actions.refreshProgress();
      }

      setDerivatives(finalDerivatives);
      setWarnings(finalWarnings);
      setSavedBanner(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save family roster.");
    } finally {
      setSaving(false);
    }
  };

  const principalName =
    candidateCtx?.activeCandidate?.fullName ||
    candidateCtx?.activeCandidate?.label ||
    "Principal Sibling";

  return (
    <div className="mt-4 flex flex-col gap-5">
      {/* Dark Chapter-2 Header Summary */}
      <div className="relative overflow-hidden rounded-[16px] border border-[var(--rv-ch2)]/40 bg-[var(--rv-ch2-module-bg)] p-6 shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--rv-ch2)] via-[#d99bc4] to-transparent opacity-80" />
        <div className="mb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
          {tool?.eyebrow || "F-4 Wait-Period Roster"}
        </div>
        <div className="mb-2 flex items-center gap-2 text-[20px] font-bold text-white/95">
          <Users size={18} className="shrink-0 text-[#e4a6cf]" />
          <span>People Covered on {principalName}&apos;s F-4 Case</span>
        </div>
        <p className="mb-4 text-[13px] leading-[1.6] text-white/70">
          Keep your sibling&apos;s spouse and unmarried children under 21 accurate during the
          multi-year priority-date wait so DS-260, NVC fees, civil documents, and CSPA checks stay
          in sync.
        </p>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Principal
            </div>
            <div className="mt-1 truncate text-[14px] font-bold text-white">{principalName}</div>
          </div>
          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Spouse
            </div>
            <div className="mt-1 text-[14px] font-bold text-white">
              {flags.has_derivative_spouse ? "Listed" : "None"}
            </div>
          </div>
          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3">
            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Derivatives
            </div>
            <div className="mt-1 text-[14px] font-bold text-white">{flags.derivative_count}</div>
          </div>
        </div>
      </div>

      {/* Add Family Member Form */}
      <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] bg-white p-5 shadow-[0_4px_24px_rgba(12,27,51,0.06)] sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[#d0e4f7] bg-[#e8f1fb]">
            <UserCheck size={17} className="text-[#2f6fd4]" />
          </div>
          <div>
            <h3 className="text-[14px] font-bold text-[#0c1b33]">Add Spouse or Unmarried Child</h3>
            <p className="text-[12px] text-[#6b8097]">
              Unlike F-1 or F-2B, an F-4 sibling may marry and include a spouse and children.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="f4-new-relation"
              className="text-[11px] leading-4 font-bold tracking-wider text-[#6b8097] uppercase"
            >
              Relation
            </label>
            <CustomDropdown
              id="f4-new-relation"
              value={newRelation}
              onChange={(val) => {
                const nextRelation = val as "Spouse" | "Child";
                setNewRelation(nextRelation);
                setErrorMsg(null);
                if (
                  nextRelation === "Child" &&
                  newDob &&
                  (newDob < childDobMin || newDob > todayMax)
                ) {
                  setNewDob("");
                }
              }}
              options={RELATION_OPTIONS}
              maxLabelWidth="max-w-full"
              triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13px] font-medium text-[#0c1b33] shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
            />
          </div>

          <div className="flex flex-col gap-1 sm:col-span-2">
            <FieldLabel
              htmlFor="f4-new-name"
              title="Full Name"
              className="text-[11px] leading-4 font-bold tracking-wider text-[#6b8097] uppercase"
            />
            <input
              id="f4-new-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Sara Ahmed"
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13px] text-[#0c1b33] outline-none focus:border-[#3b7dd8]"
            />
          </div>

          <div className="flex flex-col gap-1">
            <FieldLabel
              htmlFor="f4-new-dob"
              title="Date of Birth"
              required={newRelation === "Child"}
              className="text-[11px] leading-4 font-bold tracking-wider text-[#6b8097] uppercase"
            />
            <input
              id="f4-new-dob"
              type="date"
              value={newDob}
              required={newRelation === "Child"}
              min={newRelation === "Child" ? childDobMin : undefined}
              max={todayMax}
              onChange={(e) => setNewDob(e.target.value)}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] bg-white px-3 py-2 text-[13px] text-[#0c1b33] outline-none focus:border-[#3b7dd8]"
            />
            {newRelation === "Child" && (
              <span
                title="Must be under 21 years old"
                className="truncate text-[11px] text-[#6b8097]"
              >
                Must be under 21 years old
              </span>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#3a4f63]">
            <input
              type="checkbox"
              checked={newStatus === "joining_later"}
              onChange={(e) => setNewStatus(e.target.checked ? "joining_later" : "active")}
              className="h-4 w-4 accent-[#520a50]"
            />
            <span>Following to join later (will not travel with principal right away)</span>
          </label>

          <button
            type="button"
            onClick={handleAddDerivative}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#2f6fd4] bg-[#e8f1fb] px-3.5 py-2 text-[13px] font-bold text-[#1d4ed8] hover:bg-[#dce9f9]"
          >
            <Plus size={15} />
            <span>Add to Roster</span>
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-700">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5 rounded-[10px] border border-[#f0d98a] bg-[#fef8e8] p-3 text-[12.5px] text-[#8a6200]">
            {warnings.map((w, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#b45309]" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {/* Active / Joining Later Derivatives List */}
        <div className="mt-5 flex flex-col gap-2.5">
          {visibleDerivatives.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[#d0e4f7] bg-[#fafcff] p-4 text-center text-[13px] text-[#6b8097]">
              No derivative spouse or children listed yet. If your sibling is immigrating alone,
              confirm contact details below and save.
            </div>
          ) : (
            visibleDerivatives.map((person) => (
              <div
                key={person.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#d0e4f7] bg-[#fafcff] p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-[#0c1b33]">{person.fullName}</span>
                    <span className="rounded-full bg-[#e8f1fb] px-2 py-0.5 text-[11px] font-semibold text-[#2d4a6e]">
                      {person.relation}
                    </span>
                    {person.status === "joining_later" && (
                      <span className="rounded-full bg-[#fef8e8] px-2 py-0.5 text-[11px] font-semibold text-[#8a6200]">
                        Joining Later
                      </span>
                    )}
                  </div>
                  {person.dateOfBirth && (
                    <div className="mt-0.5 text-[12px] text-[#6b8097]">
                      DOB: {person.dateOfBirth}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleJoiningLater(person.id)}
                    className="rounded-[8px] border border-[#d0e4f7] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#3a4f63] hover:bg-[#f0f5fb]"
                  >
                    {person.status === "joining_later" ? "Mark Accompanying" : "Mark Joining Later"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSoftRemove(person.id, REMOVAL_REASONS[0])}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-red-200 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-red-600 hover:bg-red-50"
                    title="Soft remove while preserving history"
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Soft-removed history */}
        {removedDerivatives.length > 0 && (
          <div className="mt-4 rounded-[10px] border border-slate-200 bg-slate-50 p-3">
            <div className="mb-1.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Removed from Active Case (History Preserved)
            </div>
            <div className="flex flex-col gap-1.5">
              {removedDerivatives.map((person) => (
                <div
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-600"
                >
                  <span>
                    {person.fullName} ({person.relation}) - {person.statusReason || "Removed"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRestore(person.id)}
                    className="font-semibold text-[#2f6fd4] hover:underline"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Contact Confirmation + Save */}
        <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-[#d0e4f7] bg-[#f8fbff] p-3">
          <input
            type="checkbox"
            checked={contactConfirmed}
            onChange={(e) => {
              setContactConfirmed(e.target.checked);
              setSavedBanner(false);
            }}
            className="mt-0.5 h-4 w-4 accent-[#520a50]"
          />
          <span className="text-[13px] leading-[1.45] text-[#1c2b3a]">
            Petitioner and beneficiary email/mailing addresses are current with USCIS and NVC so the
            Welcome Letter will not be missed.
          </span>
        </label>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/immigrate/national-visa-center/nvc-contact-information.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2f6fd4] hover:underline"
          >
            <span>Open NVC Public Inquiry Form</span>
            <ExternalLink size={13} />
          </a>

          <button
            type="button"
            onClick={handleSaveRoster}
            disabled={saving}
            className="rounded-[10px] bg-[var(--rv-ch2,#520a50)] px-5 py-2.5 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Family Roster & Updates"}
          </button>
        </div>

        {savedBanner && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] bg-[#e8f5ef] px-3.5 py-2.5 text-[13px] font-medium text-[#15744f]">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>Family roster saved and synced to your journey.</span>
          </div>
        )}
      </div>

      {/* Life Events Reference Cards */}
      {tool?.life_events && tool.life_events.length > 0 && (
        <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] bg-[#fafcff] p-5">
          <div className="mb-3 text-[12px] font-bold tracking-wider text-[#6b8097] uppercase">
            Life Events to Report During the Wait
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tool.life_events.map((evt, idx) => (
              <div
                key={idx}
                className={`rounded-[10px] border p-3.5 ${
                  evt.severity === "warning"
                    ? "border-[#f0d98a] bg-[#fef8e8]"
                    : "border-[#d0e4f7] bg-white"
                }`}
              >
                <div className="mb-1 text-[13px] font-bold text-[#0c1b33]">{evt.title}</div>
                <p className="text-[12.5px] leading-[1.45] text-[#3a4f63]">{evt.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
