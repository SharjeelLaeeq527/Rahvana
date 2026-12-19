"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { ShieldCheck, X, User } from "lucide-react";
import { Loader } from "@/components/ui/spinner";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { useCandidate } from "@/app/context/CandidateContext";

interface PortalCredential {
  id: string;
  portal_type: string;
  username: string;
  password: string | null;
  nvc_case_number?: string | null;
  nvc_invoice_id?: string | null;
  security_questions: { id: string; question: string; answer: string | null }[];
}

interface CeacCredsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: any) => Promise<void>;
  initialData: PortalCredential | null;
  isSubmitting: boolean;
}

export const CeacCredsModal: React.FC<CeacCredsModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  isSubmitting,
}) => {
  const [caseNumber, setCaseNumber] = useState(initialData?.nvc_case_number || "");
  const [invoiceId, setInvoiceId] = useState(initialData?.nvc_invoice_id || "");
  const [email, setEmail] = useState(initialData?.username || "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }
  const activeCandidate = candidateCtx?.activeCandidate;

  useEffect(() => {
    if (isOpen) {
      setCaseNumber(initialData?.nvc_case_number || "");
      setInvoiceId(initialData?.nvc_invoice_id || "");
      setEmail(initialData?.username || "");
      setErrors({});
    }
  }, [isOpen, initialData]);

  const handleSave = async () => {
    const newErrors: Record<string, string> = {};
    const cleanCase = caseNumber.trim().toUpperCase();
    const cleanInvoice = invoiceId.trim().toUpperCase();

    if (!cleanCase) {
      newErrors.caseNumber = "Case Number is required.";
    } else if (!/^[A-Z]{3}[0-9]{10}$/.test(cleanCase)) {
      newErrors.caseNumber =
        "Must be exactly 3 letters followed by 10 digits (e.g. ISL2024123456).";
    }

    if (!cleanInvoice) {
      newErrors.invoiceId = "Invoice ID is required.";
    } else if (!/^[A-Z0-9]{8,15}$/.test(cleanInvoice)) {
      newErrors.invoiceId = "Must be 8-15 alphanumeric characters.";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    await onSave({
      portalType: "NVC",
      nvcCaseNumber: cleanCase,
      nvcInvoiceId: cleanInvoice,
      username: email.trim(),
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="animate-in fade-in fixed inset-0 z-300 flex items-center justify-center p-5 font-sans duration-200">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />

      <div className="animate-in zoom-in-95 slide-in-from-bottom-3 relative max-h-[88vh] w-full max-w-[460px] overflow-y-auto rounded-[16px] border border-border bg-card shadow-[0_24px_80px_rgba(12,27,51,0.32),0_4px_20px_rgba(12,27,51,0.16)] duration-240">
        <div className="flex items-start justify-between p-6 pb-4">
          <div>
            <h2 className="text-[22px] leading-tight font-black text-foreground">
              CEAC Access Details
            </h2>
            <p className="mt-1 text-[13px] text-muted-foreground">
              {activeCandidate
                ? `Active Candidate: ${activeCandidate.fullName || activeCandidate.label} (${activeCandidate.relation})`
                : "Stored in your Rahvana Portal Wallet"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none bg-muted text-foreground/80 transition-all hover:bg-muted/80"
          >
            <X size={14} strokeWidth={2} />
          </button>
        </div>

        <div className="px-6 pb-6">
          <div className="mb-5 h-px bg-border" />

          <div className="mb-5 flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                NVC Case Number
              </label>
              <input
                type="text"
                value={caseNumber}
                onChange={(e) => {
                  setCaseNumber(e.target.value.toUpperCase());
                  if (errors.caseNumber) setErrors({ ...errors, caseNumber: "" });
                }}
                placeholder="e.g. ISL2026XXXXXX"
                className={`rounded-[10px] border-[1.5px] bg-background p-[11px_14px] text-[14px] text-foreground transition-all outline-none ${errors.caseNumber ? "border-destructive bg-destructive/10" : "border-border focus:border-primary focus:shadow-[0_0_0_3px_rgba(59,125,216,0.12)]"} `}
              />
              {errors.caseNumber && (
                <p className="mt-0.5 text-xs font-medium text-destructive">{errors.caseNumber}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Invoice ID Number
              </label>
              <input
                type="text"
                value={invoiceId}
                onChange={(e) => {
                  setInvoiceId(e.target.value.toUpperCase());
                  if (errors.invoiceId) setErrors({ ...errors, invoiceId: "" });
                }}
                placeholder="Enter your Invoice ID"
                className={`rounded-[10px] border-[1.5px] bg-background p-[11px_14px] text-[14px] text-foreground transition-all outline-none ${errors.invoiceId ? "border-destructive bg-destructive/10" : "border-border focus:border-primary focus:shadow-[0_0_0_3px_rgba(59,125,216,0.12)]"} `}
              />
              {errors.invoiceId && (
                <p className="mt-0.5 text-xs font-medium text-destructive">{errors.invoiceId}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                Notification Email{" "}
                <span className="text-[11px] font-normal tracking-normal text-muted-foreground lowercase">
                  (optional)
                </span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="rounded-[10px] border-[1.5px] border-border bg-background p-[11px_14px] text-[14px] text-foreground transition-all outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(59,125,216,0.12)]"
              />
            </div>
          </div>

          <div className="mb-5 flex items-start gap-2.5 rounded-[10px] border border-blue-200 bg-blue-50 p-3 text-left dark:border-blue-800/50 dark:bg-blue-950/30">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-blue-700 dark:text-blue-400" strokeWidth={2} />
            <p className="font-sans text-[12px] leading-relaxed text-blue-900 dark:text-blue-200">
              <strong>Candidate Case Credentials:</strong> {activeCandidate ? `Saved specifically for ${activeCandidate.fullName || activeCandidate.label} (${activeCandidate.relation}).` : "Saved per candidate profile."} Portal credentials and case numbers are isolated per candidate.
            </p>
          </div>

          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className="bg-primary hover:bg-primary/90 w-full rounded-[10px] border-none p-[14px_24px] text-[15px] font-semibold text-white transition-all hover:-translate-y-px active:translate-y-0 disabled:pointer-events-none disabled:opacity-50"
          >
            {isSubmitting ? "Saving..." : "Save Details"}
          </button>
        </div>
      </div>
    </div>
  );
};

export interface SubprofileApplicant {
  id: string;
  name: string;
  relationship?: string;
  isPrincipal?: boolean;
}

interface NvcFeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: any;
  onSave: (newData: any) => void | Promise<void>;
  applicants?: SubprofileApplicant[];
}

export const NvcFeeModal: React.FC<NvcFeeModalProps> = ({
  isOpen,
  onClose,
  data,
  onSave,
  applicants = [],
}) => {
  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }

  const effectiveApplicants: SubprofileApplicant[] = useMemo(() => {
    if (applicants && applicants.length > 0) return applicants;
    // Without an explicit list, show only this journey's own candidate (the journey page keeps
    // the active candidate in sync with it). Listing every candidate on the account mixed in
    // other cases: another sibling (F-4), the other parent (IR-5), or the IR-1 spouse. The
    // people on this case (spouse / children of an F-4 sibling) come from the Chapter 2 family
    // roster once it exists. Note: the IV fee is still stored once per journey, not per person.
    const own = candidateCtx?.activeCandidate;
    if (own) {
      return [
        {
          id: own.id,
          name: own.fullName || own.label,
          relationship: own.relation,
          isPrincipal: true,
        },
      ];
    }
    return [];
  }, [applicants, candidateCtx?.activeCandidate]);

  const [localData, setLocalData] = useState(data);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedApplicantId, setSelectedApplicantId] = useState<string>(
    effectiveApplicants[0]?.id || "principal"
  );
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;
    setIsSaving(false);

    const normalizeFee = (v: unknown) =>
      v === "Not Started" ? "Not paid" : v === "Pending" ? "In process" : String(v || "");
    const rawIvByApplicant =
      data?.ivByApplicant && typeof data.ivByApplicant === "object"
        ? (data.ivByApplicant as Record<string, string>)
        : {};
    const normalizedIvByApplicant: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawIvByApplicant)) {
      normalizedIvByApplicant[k] = normalizeFee(v);
    }
    const rawDateByApplicant =
      data?.dateByApplicant && typeof data.dateByApplicant === "object"
        ? (data.dateByApplicant as Record<string, string>)
        : {};
    const rawNoteByApplicant =
      data?.noteByApplicant && typeof data.noteByApplicant === "object"
        ? (data.noteByApplicant as Record<string, string>)
        : {};
    setLocalData({
      ...data,
      aos: normalizeFee(data?.aos),
      iv: normalizeFee(data?.iv),
      ivByApplicant: normalizedIvByApplicant,
      dateByApplicant: { ...rawDateByApplicant },
      noteByApplicant: { ...rawNoteByApplicant },
    });
    if (effectiveApplicants.length > 0) {
      setSelectedApplicantId(effectiveApplicants[0].id);
    }
  }, [isOpen, data, effectiveApplicants]);

  if (!isOpen) return null;

  const currentApplicant = effectiveApplicants.find((a) => a.id === selectedApplicantId);
  const isMultiApplicant = effectiveApplicants.length > 1 && Boolean(currentApplicant);
  const hasPerApplicantEntries =
    Object.keys(localData?.ivByApplicant || {}).length > 0 ||
    Object.keys(localData?.dateByApplicant || {}).length > 0 ||
    Object.keys(localData?.noteByApplicant || {}).length > 0;

  const currentApplicantIv = isMultiApplicant && currentApplicant
    ? localData?.ivByApplicant?.[currentApplicant.id] ??
      (currentApplicant.isPrincipal && !hasPerApplicantEntries ? localData.iv || "" : "")
    : localData.iv || "";

  const currentApplicantDate = isMultiApplicant && currentApplicant
    ? localData?.dateByApplicant?.[currentApplicant.id] ??
      (currentApplicant.isPrincipal && !hasPerApplicantEntries ? localData.date || "" : "")
    : localData.date || "";

  const currentApplicantNote = isMultiApplicant && currentApplicant
    ? localData?.noteByApplicant?.[currentApplicant.id] ??
      (currentApplicant.isPrincipal && !hasPerApplicantEntries ? localData.note || "" : "")
    : localData.note || "";

  const handleSaveClick = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await onSave(localData);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-300 flex items-center justify-center p-5">
      <div
        className="animate-in fade-in absolute inset-0 bg-black/50 backdrop-blur-xs duration-200"
        onClick={onClose}
      />
      <div className="animate-in zoom-in-95 slide-in-from-bottom-3 relative w-full max-w-[460px] overflow-hidden rounded-[16px] border border-border bg-card shadow-[0_24px_80px_rgba(12,27,51,0.32),0_4px_20px_rgba(12,27,51,0.16)] duration-240 ease-out">
        <div className="max-h-[88vh] overflow-y-auto">
          <div className="mb-[18px] flex items-start justify-between p-[24px_24px_0]">
            <div>
              <h3 className="text-[22px] leading-tight font-black text-foreground">
                NVC Fee Payment Status
              </h3>
              <p className="mt-1 text-[13px] text-muted-foreground">
                Track Household AOS &amp; Individual IV Visa Fees
              </p>
            </div>
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground/80 transition-colors hover:bg-muted/80"
            >
              <X size={14} strokeWidth={2} />
            </button>
          </div>

          <div className="p-[0_24px_24px]">
            <div className="mb-[20px] h-px bg-border" />

            {/* Subprofile selector if multiple applicants exist */}
            {effectiveApplicants.length > 1 && (
              <div className="mb-5 flex flex-col gap-1.5">
                <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                  Select Applicant (Subprofile)
                </label>
                <div className="flex flex-wrap gap-2">
                  {effectiveApplicants.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setSelectedApplicantId(app.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        selectedApplicantId === app.id
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "border border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {app.name} {app.isPrincipal ? "(Principal)" : `(${app.relationship || "Derivative"})`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-[14px]">
              <div className="flex flex-col gap-[5px]">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                    Affidavit of Support Fee ($120)
                  </label>
                  <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    Household (Shared)
                  </span>
                </div>
                <CustomDropdown
                  value={localData.aos}
                  onChange={(value) => setLocalData({ ...localData, aos: value })}
                  options={[
                    { value: "", label: "Select status..." },
                    { value: "Not paid", label: "Not paid" },
                    { value: "In process", label: "In process" },
                    { value: "Paid", label: "Paid" },
                  ]}
                  placeholder="Select status..."
                  className="w-full [&_button]:w-full [&_button]:min-w-0"
                />
              </div>

              <div className="flex flex-col gap-[5px]">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                    Immigrant Visa Fee ($325)
                  </label>
                  <span className="rounded bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:text-blue-400">
                    {currentApplicant ? `${currentApplicant.name}` : "Per Applicant"}
                  </span>
                </div>
                <CustomDropdown
                  value={currentApplicantIv}
                  onChange={(value) => {
                    if (effectiveApplicants.length > 1 && currentApplicant) {
                      const nextMap = {
                        ...(localData.ivByApplicant || {}),
                        [currentApplicant.id]: value,
                      };
                      const allPaid = effectiveApplicants.every(
                        (a) => (nextMap[a.id] || localData.iv) === "Paid"
                      );
                      setLocalData({
                        ...localData,
                        ivByApplicant: nextMap,
                        iv: allPaid ? "Paid" : value,
                      });
                    } else {
                      setLocalData({ ...localData, iv: value });
                    }
                  }}
                  options={[
                    { value: "", label: "Select status..." },
                    { value: "Not paid", label: "Not paid" },
                    { value: "In process", label: "In process" },
                    { value: "Paid", label: "Paid" },
                  ]}
                  placeholder="Select status..."
                  className="w-full [&_button]:w-full [&_button]:min-w-0"
                />
              </div>

              <div className="flex flex-col gap-[5px]">
                <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                  Date Payment Submitted
                </label>
                <input
                  type="date"
                  value={currentApplicantDate}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (isMultiApplicant && currentApplicant) {
                      setLocalData({
                        ...localData,
                        dateByApplicant: {
                          ...(localData.dateByApplicant || {}),
                          [currentApplicant.id]: value,
                        },
                        ...(currentApplicant.isPrincipal ? { date: value } : {}),
                      });
                    } else {
                      setLocalData({ ...localData, date: value });
                    }
                  }}
                  max={new Date().toISOString().split("T")[0]}
                  className="rounded-[10px] border-[1.5px] border-border bg-background p-[11px_14px] text-[14px] text-foreground transition-all outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
              </div>

              <div className="flex flex-col gap-[5px] pb-6">
                <label className="text-[12px] font-semibold tracking-[0.04em] text-muted-foreground uppercase">
                  Payment Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid via credit card"
                  value={currentApplicantNote}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (isMultiApplicant && currentApplicant) {
                      setLocalData({
                        ...localData,
                        noteByApplicant: {
                          ...(localData.noteByApplicant || {}),
                          [currentApplicant.id]: value,
                        },
                        ...(currentApplicant.isPrincipal ? { note: value } : {}),
                      });
                    } else {
                      setLocalData({ ...localData, note: value });
                    }
                  }}
                  className="rounded-[10px] border-[1.5px] border-border bg-background p-[11px_14px] text-[14px] text-foreground transition-all outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveClick}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-[10px] bg-teal-600 p-[14px_24px] text-[15px] font-semibold text-white shadow-[0_4px_20px_rgba(47,111,212,0.35)] transition-all hover:-translate-y-px hover:bg-teal-700 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-75 disabled:hover:translate-y-0"
            >
              {isSaving ? (
                <>
                  <Loader
                    size="sm"
                    className="[&_div>div]:border-white/30 [&_div>div]:border-t-white [&_div>div]:border-b-white"
                  />
                  <span>Saving...</span>
                </>
              ) : (
                "Save Payment Status"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ApUpdateModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSave: (entry: any) => void;
  ceacOptions: { label: string; value: string }[];
}> = ({ isOpen, onClose, onSave, ceacOptions }) => {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [ceac, setCeac] = useState("");
  const [note, setNote] = useState("");

  if (!isOpen) return null;

  return (
    <div className="animate-in fade-in fixed inset-0 z-300 flex items-center justify-center bg-black/40 p-5 backdrop-blur-xs duration-200">
      <div className="animate-in slide-in-from-bottom-4 w-full max-w-[440px] rounded-[16px] border border-border bg-card shadow-[0_24px_80px_rgba(12,27,51,0.32),0_4px_20px_rgba(12,27,51,0.16)] duration-300">
        <div className="mb-4 flex items-start justify-between p-6 pb-0">
          <h2 className="text-[20px] text-foreground">Log a Case Update</h2>
          <button
            onClick={onClose}
            className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-muted transition-all hover:bg-muted/80"
          >
            <X size={13} className="text-foreground/80" />
          </button>
        </div>

        <div className="p-6 pt-0">
          <div className="mb-4 h-px bg-border" />
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Update Date
              </label>
              <input
                type="date"
                value={date}
                max={new Date().toISOString().split("T")[0]}
                onChange={(e) => setDate(e.target.value)}
                className="focus:border-primary rounded-lg border-[1.5px] border-border bg-background text-foreground p-2.5 text-[14px] transition-all outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                CEAC Status Observed
              </label>
              <CustomDropdown
                value={ceac}
                onChange={setCeac}
                options={[{ value: "", label: "Select..." }, ...ceacOptions]}
                placeholder="Select..."
                className="w-full [&_button]:w-full [&_button]:min-w-0"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                Notes
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. CEAC still shows AP..."
                className="focus:border-primary min-h-[70px] rounded-lg border-[1.5px] border-border bg-background text-foreground p-2.5 text-[14px] transition-all outline-none"
              />
            </div>

            <button
              onClick={() => {
                onSave({ date, ceac, note, id: Date.now().toString() });
                onClose();
              }}
              className="bg-primary hover:bg-primary/90 w-full rounded-lg p-3.5 font-bold text-white transition-all"
            >
              Save Update
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
