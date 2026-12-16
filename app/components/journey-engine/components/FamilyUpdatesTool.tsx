"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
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
  { value: "Spouse", label: "Husband or wife" },
  { value: "Child", label: "Unmarried child" },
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

/** Reasons offered when someone leaves the case; they depend on who the person is. */
export const REMOVAL_REASONS: Record<"Spouse" | "Child", string[]> = {
  Spouse: ["No longer immigrating", "Divorced or separated", "Passed away", "Added by mistake"],
  Child: [
    "Married (no longer eligible)",
    "Aged out (CSPA does not protect them)",
    "No longer immigrating",
    "Passed away",
    "Added by mistake",
  ],
};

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

function formatDob(dob?: string): string | null {
  if (!dob) return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dob;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** A real calendar date (YYYY-MM-DD), not in the future. */
function isValidPastDob(dob: string, todayMax: string): boolean {
  return calculateUtcAge(dob) !== null && dob <= todayMax;
}

/**
 * Shows "Born <date>" with an Edit link, or an "Add date of birth" link when none is
 * saved. Age-based tasks (police certificate from 16) need every person's date of birth.
 */
function DobEditor({
  dob,
  personName,
  disabled,
  todayMax,
  suffix,
  onSave,
}: {
  dob?: string;
  personName: string;
  disabled: boolean;
  todayMax: string;
  suffix?: string;
  onSave: (dob: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(dob || "");
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const trimmed = value.trim();
    if (!isValidPastDob(trimmed, todayMax)) {
      setError("Enter a valid date of birth that is not in the future.");
      return;
    }
    setError(null);
    if (await onSave(trimmed)) setEditing(false);
  };

  if (!editing) {
    return (
      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-subtle">
        {dob ? (
          <span>
            Born {formatDob(dob)}
            {suffix || ""}
          </span>
        ) : (
          <span>No date of birth saved. Age-based tasks need it.</span>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            setValue(dob || "");
            setError(null);
            setEditing(true);
          }}
          className="font-semibold text-brand-text underline-offset-2 hover:underline disabled:opacity-60"
        >
          {dob ? "Edit" : "Add date of birth"}
        </button>
      </div>
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-2">
      <input
        type="date"
        value={value}
        max={todayMax}
        disabled={disabled}
        aria-label={`${personName}'s date of birth`}
        onChange={(e) => setValue(e.target.value)}
        className="rounded-[8px] border border-line bg-surface px-2 py-1 text-[12.5px] text-strong"
      />
      <button
        type="button"
        disabled={disabled || !value}
        onClick={() => void save()}
        className="rounded-[8px] bg-primary px-3 py-1 text-[12px] font-semibold text-primary-foreground disabled:opacity-60"
      >
        Save
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setEditing(false)}
        className="text-[12px] font-semibold text-subtle hover:underline"
      >
        Cancel
      </button>
      {error && <span className="w-full text-[12px] text-danger">{error}</span>}
    </div>
  );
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
  const [newArrest, setNewArrest] = useState(false);
  const [contactConfirmed, setContactConfirmed] = useState<boolean>(
    Boolean(savedCheckpoint?.contactConfirmed)
  );
  const [contactSavedAt, setContactSavedAt] = useState<string | null>(
    typeof savedCheckpoint?.updatedAt === "string" ? (savedCheckpoint.updatedAt as string) : null
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  /** What is saving right now: "add", "contact", or a person id. */
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  /** Person whose "Remove" question is open, and the reason picked so far. */
  const [removing, setRemoving] = useState<{ id: string; reason: string | null } | null>(null);

  const visibleDerivatives = derivatives.filter((d) => d.status !== "removed");
  const removedDerivatives = derivatives.filter((d) => d.status === "removed");
  const comingNow = visibleDerivatives.filter((d) => d.status !== "joining_later").length + 1;
  const joiningLater = visibleDerivatives.filter((d) => d.status === "joining_later").length;
  const flags = deriveDerivativeCaseFlags(derivatives);
  const todayMax = new Date().toISOString().split("T")[0];
  const busy = savingKey !== null;
  // No minimum child DOB: under CSPA (INA 203(h)) a child who is 21+ by actual age can still
  // qualify if their CSPA age is under 21. validateAndNormalizeDerivatives returns a
  // non-blocking warning for 21+ children; the Child Age Watch (CSPA) step does the math.

  const principalName =
    candidateCtx?.activeCandidate?.fullName ||
    candidateCtx?.activeCandidate?.label ||
    "Your sibling";

  /**
   * Validates and saves the whole list straight away (every change saves on its own).
   * Returns true when saved.
   */
  const persist = async (next: JourneyApplicant[], key: string, note: string): Promise<boolean> => {
    if (guard && !guard()) return false;
    setErrorMsg(null);
    setSavedNote(null);
    const check = validateAndNormalizeDerivatives(toDerivativeInputs(next));
    if (!check.valid) {
      setErrorMsg(check.errors[0] || "Please check the family member details.");
      return false;
    }
    setSavingKey(key);
    try {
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
        ...(savedViaServerRoute ? {} : { f4Derivatives: finalDerivatives }),
        f4FamilyUpdates: {
          contactConfirmed,
          updatedAt: new Date().toISOString(),
          derivativeCount: finalFlags?.derivative_count ?? check.flags.derivative_count,
        },
      });
      // Per-person steps (DS-260, civil documents, ...) recount who they are for
      if (savedViaServerRoute && actions.refreshProgress) {
        await actions.refreshProgress();
      }

      setDerivatives(finalDerivatives);
      setWarnings(finalWarnings);
      setSavedNote(note);
      return true;
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? `Not saved: ${err.message}`
          : "Not saved. Check your connection and try again."
      );
      return false;
    } finally {
      setSavingKey(null);
    }
  };

  const handleAddDerivative = async () => {
    setErrorMsg(null);
    const name = newName.trim();
    if (!name) {
      setErrorMsg("Enter the person's full name.");
      return;
    }
    if (newRelation === "Child") {
      const trimmedDob = newDob.trim();
      if (!trimmedDob) {
        setErrorMsg("A date of birth is needed for a child (it decides age-based tasks).");
        return;
      }
      const childAge = calculateUtcAge(trimmedDob);
      if (childAge === null || trimmedDob > todayMax) {
        setErrorMsg("Enter a valid date of birth that is not in the future.");
        return;
      }
    }

    const added: JourneyApplicant = {
      id: "",
      relation: newRelation,
      fullName: name,
      dateOfBirth: newDob || undefined,
      status: newStatus,
      removed: false,
      ...(newArrest ? { hasArrestRecord: true } : {}),
    } as JourneyApplicant;
    const ok = await persist([...derivatives, added], "add", `${name} added and saved.`);
    if (ok) {
      setNewName("");
      setNewDob("");
      setNewStatus("active");
      setNewArrest(false);
    }
  };

  const handleSetArrest = (person: JourneyApplicant, arrested: boolean) => {
    void persist(
      derivatives.map((d) =>
        d.id === person.id ? { ...d, hasArrestRecord: arrested ? true : undefined } : d
      ),
      person.id,
      arrested
        ? `Saved. ${person.fullName} now needs a police certificate at any age.`
        : `Saved. ${person.fullName} is no longer marked as ever arrested.`
    );
  };

  const handleSetComing = (person: JourneyApplicant, status: "active" | "joining_later") => {
    if (person.status === status) return;
    void persist(
      derivatives.map((d) => (d.id === person.id ? { ...d, status } : d)),
      person.id,
      status === "joining_later"
        ? `${person.fullName} is joining later. Steps done per person no longer count them.`
        : `${person.fullName} is coming now. Steps done per person now include them.`
    );
  };

  const handleSetDob = (person: JourneyApplicant, dob: string): Promise<boolean> =>
    persist(
      derivatives.map((d) => (d.id === person.id ? { ...d, dateOfBirth: dob } : d)),
      person.id,
      `Saved ${person.fullName}'s date of birth.`
    );

  /**
   * The sibling's own date of birth lives on the candidate profile. Without it the police
   * certificate step cannot tell whether they are 16 or older.
   */
  const principalDob = candidateCtx?.activeCandidate?.dateOfBirth;
  const handleSetPrincipalDob = async (dob: string): Promise<boolean> => {
    const candidateId = candidateCtx?.activeCandidate?.id;
    if (!candidateId || !candidateCtx?.updateCandidate) {
      setErrorMsg("Could not find your sibling's profile. Refresh the page and try again.");
      return false;
    }
    if (guard && !guard()) return false;
    setErrorMsg(null);
    setSavedNote(null);
    setSavingKey("principal");
    try {
      const ok = await candidateCtx.updateCandidate(candidateId, { dateOfBirth: dob });
      if (!ok) {
        setErrorMsg("Not saved. Check your connection and try again.");
        return false;
      }
      // Age-based steps (police certificate) recount who they are for
      if (actions.refreshProgress) await actions.refreshProgress();
      setSavedNote(`Saved ${principalName}'s date of birth.`);
      return true;
    } finally {
      setSavingKey(null);
    }
  };

  const handleConfirmRemove = async (person: JourneyApplicant) => {
    if (!removing?.reason) return;
    const ok = await persist(
      derivatives.map((d) =>
        d.id === person.id
          ? { ...d, status: "removed" as const, removed: true, statusReason: removing.reason! }
          : d
      ),
      person.id,
      `${person.fullName} removed from this case. You can restore them below.`
    );
    if (ok) setRemoving(null);
  };

  const handleRestore = (person: JourneyApplicant) => {
    void persist(
      derivatives.map((d) =>
        d.id === person.id ? { ...d, status: "active" as const, removed: false } : d
      ),
      person.id,
      `${person.fullName} restored to this case.`
    );
  };

  const handleContactChange = async (checked: boolean) => {
    if (guard && !guard()) return;
    const previous = contactConfirmed;
    setContactConfirmed(checked);
    setErrorMsg(null);
    setSavingKey("contact");
    try {
      const updatedAt = new Date().toISOString();
      await actions.updateMetadata({
        f4FamilyUpdates: {
          ...(savedCheckpoint || {}),
          contactConfirmed: checked,
          updatedAt,
          derivativeCount: flags.derivative_count,
        },
      });
      setContactSavedAt(updatedAt);
    } catch (err) {
      setContactConfirmed(previous);
      setErrorMsg(
        err instanceof Error && err.message ? `Not saved: ${err.message}` : "Not saved. Try again."
      );
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="mt-4 flex flex-col gap-5">
      {/* Dark Chapter-2 Header Summary */}
      <div className="relative overflow-hidden rounded-[16px] border border-[var(--rv-ch2)]/40 bg-[var(--rv-ch2-module-bg)] p-6 shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--rv-ch2)] via-[#d99bc4] to-transparent opacity-80" />
        <div className="mb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
          {tool?.eyebrow || "F-4 Family"}
        </div>
        <div className="mb-2 flex items-center gap-2 text-[20px] font-bold text-white/95">
          <Users size={18} className="shrink-0 text-[#e4a6cf]" />
          <span>People on {principalName}&apos;s F-4 Case</span>
        </div>
        <p className="mb-4 text-[13px] leading-[1.6] text-white/70">
          Your sibling&apos;s husband or wife and unmarried children (under 21, or under 21 by CSPA
          age) can immigrate on this petition. Every step that is done once per person uses this
          list. Changes save straight away.
        </p>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="min-w-0 rounded-[12px] border border-white/10 bg-white/[0.05] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold tracking-wide break-words text-white/50 uppercase sm:tracking-wider">
              Coming now
            </div>
            <div className="mt-1 text-[14px] font-bold text-white">
              {comingNow} {comingNow === 1 ? "person" : "people"}
            </div>
          </div>
          <div className="min-w-0 rounded-[12px] border border-white/10 bg-white/[0.05] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold tracking-wide break-words text-white/50 uppercase sm:tracking-wider">
              Joining later
            </div>
            <div className="mt-1 text-[14px] font-bold text-white">
              {joiningLater} {joiningLater === 1 ? "person" : "people"}
            </div>
          </div>
          <div className="min-w-0 rounded-[12px] border border-white/10 bg-white/[0.05] p-2.5 sm:p-3">
            <div className="text-[10px] font-bold tracking-wide break-words text-white/50 uppercase sm:tracking-wider">
              Removed
            </div>
            <div className="mt-1 text-[14px] font-bold text-white">
              {removedDerivatives.length} {removedDerivatives.length === 1 ? "person" : "people"}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[16px] border-[1.5px] border-border bg-card p-5 shadow-[0_4px_24px_rgba(12,27,51,0.06)] sm:p-6">
        {/* Family list */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-muted/50 p-3.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-foreground">{principalName}</span>
                <span className="rounded-full bg-[#e8f1fb] dark:bg-blue-950/40 px-2 py-0.5 text-[11px] font-semibold text-[#2d4a6e] dark:text-blue-200">
                  Sibling, main applicant
                </span>
                {savingKey === "principal" && (
                  <Loader2 size={14} className="animate-spin text-subtle" aria-label="Saving" />
                )}
              </div>
              <DobEditor
                dob={principalDob}
                personName={principalName}
                disabled={busy}
                todayMax={todayMax}
                onSave={handleSetPrincipalDob}
              />
            </div>
            <span className="text-[12px] font-semibold text-muted-foreground">Always coming now</span>
          </div>

          {visibleDerivatives.length === 0 && (
            <div className="rounded-[10px] border border-dashed border-border bg-muted/40 p-4 text-center text-[13px] text-muted-foreground">
              No husband, wife or children added. If your sibling is immigrating alone, there is
              nothing to add.
            </div>
          )}

          {visibleDerivatives.map((person) => {
            const age = calculateUtcAge(person.dateOfBirth);
            const isLater = person.status === "joining_later";
            const rel = person.relation === "Spouse" ? "Spouse" : "Child";
            const isRemoving = removing?.id === person.id;
            const rowBusy = savingKey === person.id;
            return (
              <div
                key={person.id}
                className="rounded-[12px] border border-border bg-muted/40 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold text-foreground">
                        {person.fullName}
                      </span>
                      <span className="rounded-full bg-[#e8f1fb] dark:bg-blue-950/40 px-2 py-0.5 text-[11px] font-semibold text-[#2d4a6e] dark:text-blue-200">
                        {rel}
                        {rel === "Child" && age !== null ? `, ${age}` : ""}
                      </span>
                      {rowBusy && (
                        <Loader2 size={14} className="animate-spin text-muted-foreground" aria-label="Saving" />
                      )}
                    </div>
                    <DobEditor
                      dob={person.dateOfBirth}
                      personName={person.fullName}
                      disabled={busy}
                      todayMax={todayMax}
                      suffix={
                        rel === "Child" && age !== null && age >= 18
                          ? " - check them in Child Age Watch"
                          : ""
                      }
                      onSave={(dob) => handleSetDob(person, dob)}
                    />
                    <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[12px] text-[#3a4f63]">
                      <input
                        type="checkbox"
                        checked={!!person.hasArrestRecord}
                        disabled={busy}
                        onChange={(e) => handleSetArrest(person, e.target.checked)}
                        className="h-4 w-4 accent-[#520a50] dark:accent-[#d99dcf]"
                      />
                      <span>Has ever been arrested (police certificate needed at any age)</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label={`Is ${person.fullName} coming now or joining later?`}
                      className="inline-flex overflow-hidden rounded-[8px] border border-border bg-card text-[12px] font-semibold"
                    >
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={!isLater}
                        onClick={() => handleSetComing(person, "active")}
                        className={`px-2.5 py-1.5 transition-colors disabled:opacity-60 ${
                          !isLater
                            ? "bg-[#e8f5ef] text-[#15744f] dark:bg-emerald-950/45 dark:text-emerald-300"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        Coming now
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-pressed={isLater}
                        onClick={() => handleSetComing(person, "joining_later")}
                        className={`border-l border-border px-2.5 py-1.5 transition-colors disabled:opacity-60 ${
                          isLater
                            ? "bg-[#fef8e8] text-[#8a6200] dark:bg-amber-950/45 dark:text-amber-300"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        Joining later
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setRemoving(isRemoving ? null : { id: person.id, reason: null })}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-red-200 dark:border-red-800/50 bg-card px-2.5 py-1.5 text-[12px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-60"
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                {isRemoving && (
                  <div className="mt-3 rounded-[10px] border border-red-200 dark:border-red-800/50 bg-card p-3">
                    <div className="mb-2 text-[13px] font-bold text-foreground">
                      Why is {person.fullName} leaving this case?
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {REMOVAL_REASONS[rel].map((reason) => (
                        <label
                          key={reason}
                          className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted-foreground"
                        >
                          <input
                            type="radio"
                            name={`remove-reason-${person.id}`}
                            checked={removing?.reason === reason}
                            onChange={() => setRemoving({ id: person.id, reason })}
                            className="h-4 w-4 accent-red-600"
                          />
                          {reason}
                        </label>
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRemoving(null)}
                        className="rounded-[8px] border border-border bg-card px-3 py-1.5 text-[12px] font-semibold text-muted-foreground hover:bg-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!removing?.reason || busy}
                        onClick={() => handleConfirmRemove(person)}
                        className="rounded-[8px] bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Remove {person.fullName}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Removed people (history kept) */}
        {removedDerivatives.length > 0 && (
          <div className="mt-4 rounded-[10px] border border-border bg-muted p-3">
            <div className="mb-1.5 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
              Removed from this case
            </div>
            <div className="flex flex-col gap-1.5">
              {removedDerivatives.map((person) => (
                <div
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted-foreground"
                >
                  <span>
                    {person.fullName} ({person.relation}) - {person.statusReason || "Removed"}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRestore(person)}
                    className="font-semibold text-[#2f6fd4] dark:text-blue-400 hover:underline disabled:opacity-60"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Add a family member */}
        <div className="mt-5 rounded-[12px] border border-border p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[#d0e4f7] bg-[#e8f1fb] dark:border-blue-800/50 dark:bg-blue-950/40">
              <UserCheck size={17} className="text-[#2f6fd4] dark:text-blue-400" />
            </div>
            <h3 className="text-[14px] font-bold text-foreground">Add husband, wife or child</h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="f4-new-relation"
                className="text-[11px] leading-4 font-bold tracking-wider text-muted-foreground uppercase"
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
                  if (nextRelation === "Child" && newDob && newDob > todayMax) {
                    setNewDob("");
                  }
                }}
                options={RELATION_OPTIONS}
                maxLabelWidth="max-w-full"
                triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13px] font-medium text-foreground shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
              />
            </div>

            <div className="flex flex-col gap-1 sm:col-span-2">
              <FieldLabel
                htmlFor="f4-new-name"
                title="Full Name"
                className="text-[11px] leading-4 font-bold tracking-wider text-muted-foreground uppercase"
              />
              <input
                id="f4-new-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Sara Ahmed"
                className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#3b7dd8]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <FieldLabel
                htmlFor="f4-new-dob"
                title="Date of Birth"
                required={newRelation === "Child"}
                className="text-[11px] leading-4 font-bold tracking-wider text-muted-foreground uppercase"
              />
              <input
                id="f4-new-dob"
                type="date"
                value={newDob}
                required={newRelation === "Child"}
                max={todayMax}
                onChange={(e) => setNewDob(e.target.value)}
                className="min-h-[42px] rounded-[10px] border-[1.5px] border-border bg-background px-3 py-2 text-[13px] text-foreground outline-none focus:border-[#3b7dd8]"
              />
              {newRelation === "Child" && (
                <span
                  title="Under 21, or 21 and over if CSPA may protect them. Check the Child Age Watch (CSPA) step."
                  className="truncate text-[11px] text-muted-foreground"
                >
                  Under 21, or 21+ if CSPA may apply
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted-foreground">
              <input
                type="checkbox"
                checked={newStatus === "joining_later"}
                onChange={(e) => setNewStatus(e.target.checked ? "joining_later" : "active")}
                className="h-4 w-4 accent-[#520a50] dark:accent-[#d99dcf]"
              />
              <span>Joining later (will not travel with your sibling at first)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted-foreground">
              <input
                type="checkbox"
                checked={newArrest}
                onChange={(e) => setNewArrest(e.target.checked)}
                className="h-4 w-4 accent-[#520a50] dark:accent-[#d99dcf]"
              />
              <span>Has ever been arrested</span>
            </label>

            <button
              type="button"
              onClick={handleAddDerivative}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--rv-ch2,#520a50)] px-3.5 py-2 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {savingKey === "add" ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              <span>{savingKey === "add" ? "Saving..." : "Add and save"}</span>
            </button>
          </div>
          <p className="mt-2 text-[11.5px] text-muted-foreground">
            Adds them to DS-260, Civil Documents and the passport checks.
          </p>
        </div>

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 dark:border-red-800/50 dark:bg-red-950/35 p-3 text-[12.5px] text-red-700 dark:text-red-300">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5 rounded-[10px] border border-[#f0d98a] bg-[#fef8e8] dark:border-amber-700/50 dark:bg-amber-950/35 p-3 text-[12.5px] text-[#8a6200] dark:text-amber-200">
            {warnings.map((w, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#b45309] dark:text-amber-300" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {savedNote && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] bg-[#e8f5ef] dark:border-emerald-800/50 dark:bg-emerald-950/35 px-3.5 py-2.5 text-[13px] font-medium text-[#15744f] dark:text-emerald-300">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{savedNote}</span>
          </div>
        )}

        {/* Contact details (saves on its own) */}
        <label className="mt-5 flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-border bg-muted/40 p-3">
          <input
            type="checkbox"
            checked={contactConfirmed}
            disabled={savingKey === "contact"}
            onChange={(e) => handleContactChange(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#520a50] dark:accent-[#d99dcf]"
          />
          <span className="text-[13px] leading-[1.45] text-foreground">
            Petitioner and beneficiary email and mailing addresses are current with USCIS and NVC,
            so the Welcome Letter will not be missed.
            {contactConfirmed && contactSavedAt && (
              <span className="ml-1 text-[12px] text-[#15744f] dark:text-emerald-400">
                Saved {formatDob(contactSavedAt.slice(0, 10))}
              </span>
            )}
          </span>
        </label>

        <div className="mt-3">
          <a
            href="https://travel.state.gov/content/travel/en/us-visas/immigrate/national-visa-center/nvc-contact-information.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2f6fd4] dark:text-blue-400 hover:underline"
          >
            <span>Open NVC Public Inquiry Form</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Life Events Reference Cards */}
      {tool?.life_events && tool.life_events.length > 0 && (
        <div className="rounded-[16px] border-[1.5px] border-border bg-card p-5">
          <div className="mb-3 text-[12px] font-bold tracking-wider text-muted-foreground uppercase">
            Life Events to Report During the Wait
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tool.life_events.map((evt, idx) => (
              <div
                key={idx}
                className={`rounded-[10px] border p-3.5 ${
                  evt.severity === "warning"
                    ? "border-[#f0d98a] bg-[#fef8e8] dark:border-amber-700/50 dark:bg-amber-950/35"
                    : "border-border bg-muted/40"
                }`}
              >
                <div className="mb-1 text-[13px] font-bold text-foreground">{evt.title}</div>
                <p className="text-[12.5px] leading-[1.45] text-muted-foreground">{evt.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
