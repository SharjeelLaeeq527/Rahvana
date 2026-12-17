"use client";

import React, { useRef, useState } from "react";
import { X, Info, RefreshCw, Upload, Lock, Eye } from "lucide-react";
import { useDocumentVaultStore } from "@/lib/document-vault/store";
import { useToast } from "@/app/components/shared/ToastProvider";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { useLanguage } from "@/app/context/LanguageContext";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { DocumentPreviewModal } from "@/app/components/document-vault/DocumentPreviewModal";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import type { DocumentDefinition } from "@/lib/document-vault/types";
import { E, msg } from "@/lib/errors";
import { ZoomableGuideImage } from "@/app/components/shared/ZoomableGuideImage";

interface ApprovalNoticeToolProps {
  tool?: any;
  state: any;
  actions: any;
  approvalState: {
    isApprovalModalOpen: boolean;
    setIsApprovalModalOpen: (open: boolean) => void;
    isApprovalGuideOpen: boolean;
    setIsApprovalGuideOpen: (open: boolean) => void;
    approvalGuideStep: number;
    setApprovalGuideStep: (step: number | ((prev: number) => number)) => void;
    approvalDetails: any;
    setApprovalDetails: (details: any) => void;
    isApprovalSaved: boolean;
    setIsApprovalSaved: (saved: boolean) => void;
  };
  guard?: () => boolean;
  onBack?: () => void;
  onSelectChapter?: (chapterIdx: number) => void;
  onSelectStep?: (chapterIdx: number, stepIdx: number) => void;
}

const getPillStyle = (pill: string): React.CSSProperties => {
  const p = pill.toLowerCase();
  // Amber: dates, contacts, alerts
  if (p.includes("date") || p.includes("contact") || p.includes("alert") || p.includes("expire")) {
    return { backgroundColor: "var(--rv-amber-bg)", borderColor: "color-mix(in srgb, var(--rv-amber) 35%, transparent)", color: "var(--rv-amber)" };
  }
  // Purple: documents, receipts, numbers, IDs
  if (
    p.includes("receipt") ||
    p.includes("number") ||
    p.includes("document") ||
    p.includes("notice") ||
    p.includes("id")
  ) {
    return { backgroundColor: "var(--rv-purple-bg)", borderColor: "color-mix(in srgb, var(--rv-purple) 35%, transparent)", color: "var(--rv-purple)" };
  }
  // Green: approval, saved, safe, petitioner, USCIS
  if (
    p.includes("save") ||
    p.includes("original") ||
    p.includes("digital") ||
    p.includes("safe") ||
    p.includes("approved") ||
    p.includes("approval") ||
    p.includes("petitioner") ||
    p.includes("uscis")
  ) {
    return { backgroundColor: "var(--rv-green-bg)", borderColor: "color-mix(in srgb, var(--rv-green) 35%, transparent)", color: "var(--rv-green)" };
  }
  // Blue: prep, financial, mail, online, account, portal
  if (
    p.includes("prep") ||
    p.includes("financial") ||
    p.includes("mail") ||
    p.includes("online") ||
    p.includes("account") ||
    p.includes("portal")
  ) {
    return { backgroundColor: "var(--rv-sky)", borderColor: "var(--rv-line)", color: "var(--rv-navy)" };
  }
  return { backgroundColor: "var(--muted)", borderColor: "var(--rv-line)", color: "var(--rv-navy)" }; // Default
};

export const ApprovalNoticeTool: React.FC<ApprovalNoticeToolProps> = ({
  state,
  actions,
  approvalState,
  guard,
  onBack,
  onSelectChapter,
  onSelectStep,
  tool,
}) => {
  const data = tool || {};
  const { showToast } = useToast();
  const { t, isUrdu } = useLanguage();
  const {
    isApprovalModalOpen,
    setIsApprovalModalOpen,
    isApprovalGuideOpen,
    setIsApprovalGuideOpen,
    approvalGuideStep,
    setApprovalGuideStep,
    approvalDetails,
    setApprovalDetails,
    isApprovalSaved,
    setIsApprovalSaved,
  } = approvalState;

  const { openUploadModal, uploadedDocuments } = useDocumentVaultStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const plan = useJourneyPlan(state);

  // Basic tier cannot upload — manual entry only
  const isBasic = plan.tier === "basic";

  React.useEffect(() => {
    if (isApprovalGuideOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isApprovalGuideOpen]);

  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);

  const approvalDoc = (uploadedDocuments || []).find(
    (d) => d.documentDefId === "i797-approval-notice"
  );

  // Preview of the uploaded I-797 — reuses the shared DocumentPreviewModal (same
  // component the Document Vault and every step doc-list use). Resolve the catalog
  // definition for the display title; synthesize a minimal one if it's ever absent.
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const approvalDocDef: DocumentDefinition =
    ALL_DOCUMENTS.find((d) => d.id === "i797-approval-notice") ||
    ({
      id: "i797-approval-notice",
      name: "Notice of Approval (I-797)",
      description: "",
    } as DocumentDefinition);

  const [receiptError, setReceiptError] = useState("");
  const currentGuideStep = data.guideSteps[approvalGuideStep];
  const currentGuideStepBody =
    "body" in currentGuideStep
      ? ((currentGuideStep as { body?: string }).body ?? undefined)
      : undefined;

  const validateReceiptNumber = (value: string) => {
    const regex = /^[A-Z]{3}[0-9]{10}$/;
    return regex.test(value);
  };

  const saveDetails = () => {
    if (!approvalDetails.approvalDate || !approvalDetails.receiptNumber) {
      showToast(msg(E.TOOL_APPROVAL_FIELDS_REQUIRED), "error");
      return;
    }

    if (!validateReceiptNumber(approvalDetails.receiptNumber)) {
      setReceiptError(msg(E.TOOL_APPROVAL_RECEIPT_FORMAT_FAILED));
      showToast(msg(E.TOOL_APPROVAL_RECEIPT_FORMAT_FAILED), "error");
      return;
    }

    setReceiptError("");
    setIsApprovalSaved(true);
    actions.updateMetadata({
      approvalDetails,
      approvalSaved: "true",
    });
    setIsApprovalModalOpen(false);
    showToast("Approval notice details saved!", "success");
  };

  const handleReceivedBtn = () => {
    const el = document.getElementById("save-panel");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /** Upload button click — locked for Basic */
  const handleUploadClick = () => {
    if (isBasic) {
      setUpgradeModalFeature("approval_notice_upload");
      return;
    }
    if (guard && !guard()) return;
    openUploadModal("i797-approval-notice");
  };
  const UploadButton = ({
    replace = false,
    fullWidth = false,
  }: {
    replace?: boolean;
    fullWidth?: boolean;
  }) => (
    <div className={`relative w-full`}>
      <button
        onClick={handleUploadClick}
        className={`inline-flex min-h-[48px] w-full items-center justify-center gap-[8px] rounded-[10px] border-[1.5px] p-[14px_16px] text-[14.5px] font-semibold tracking-tight transition-all hover:-translate-y-[1px] sm:p-[12px_14px] ${
          fullWidth
            ? "border-[var(--rv-ch1)] bg-[var(--rv-ch1)] text-white shadow-[0_6px_20px_rgba(130,132,191,0.3)] hover:bg-[var(--rv-ch1-dark)]"
            : approvalDoc && !isBasic
              ? "border-[#a8d9be] dark:border-emerald-700/60 bg-[var(--rv-green-bg)] text-[var(--rv-green)] hover:border-[var(--rv-green)]"
              : isBasic
                ? "border-[rgba(130,132,191,0.4)] bg-[var(--rv-rose-bg)] text-[var(--rv-ch1)]"
                : "border-[var(--rv-line)] bg-card text-[var(--rv-navy)] hover:border-[var(--rv-blue)] hover:text-[var(--rv-blue)]"
        }`}
      >
        {isBasic ? (
          <Lock size={14} className="stroke-[2.5px]" />
        ) : approvalDoc ? (
          <RefreshCw size={15} className="stroke-[2.5px]" />
        ) : (
          <Upload size={15} className="stroke-[2.5px]" />
        )}
        {isBasic
          ? replace
            ? "Replace Approval Notice"
            : "Upload Approval Notice"
          : approvalDoc
            ? "Replace Approval Notice"
            : "Upload Approval Notice"}
        {isBasic && (
          <span
            className="ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold"
            style={{
              background: "rgba(130,132,191,0.15)",
              color: "var(--rv-ch1)",
            }}
          >
            Premium
          </span>
        )}
      </button>
    </div>
  );
  /** Preview the uploaded approval notice — only shown once a doc exists. */
  const PreviewButton = () =>
    approvalDoc ? (
      <button
        onClick={() => {
          if (guard && !guard()) return;
          setIsPreviewOpen(true);
        }}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-[8px] rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-card p-[14px_16px] text-[14.5px] font-semibold tracking-tight text-[var(--rv-navy)] transition-all hover:-translate-y-[1px] hover:border-[var(--rv-blue)] hover:text-[var(--rv-blue)] sm:w-auto sm:p-[12px_14px]"
      >
        <Eye size={15} className="stroke-[2.5px]" />
        Preview
      </button>
    ) : null;
  const UploadLockedNote = () => (
    <div
      className="mt-2 flex items-start gap-2 rounded-xl p-3"
      style={{
        background: "var(--rv-rose-bg)",
        border: "1px solid rgba(130,132,191,0.3)",
      }}
    >
      <span
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#c5b9ff] bg-[#f0ebff] dark:border-purple-700/50 dark:bg-purple-950/50 shadow-sm"
        aria-hidden="true"
      >
        <span className="plan-icon plan-icon--premium scale-110" aria-hidden="true" />
      </span>
      <p className="text-[12px] leading-[1.6] text-[#5a3040] dark:text-rose-200">
        Uploading your approval notice automatically saves it to the document vault and extracts key
        information, approval date, receipt number, and more. This feature is available on{" "}
        <strong>Premium and above</strong>.{" "}
        <button
          onClick={() => setUpgradeModalFeature("approval_notice_upload")}
          className="font-bold underline"
          style={{ color: "var(--rv-ch1)" }}
        >
          Upgrade to unlock
        </button>
      </p>
    </div>
  );

  return (
    <div
      className={`animate-in fade-in slide-in-from-bottom-2 flex min-h-screen w-full flex-col gap-6 text-[var(--rv-ink)] duration-360 sm:gap-8`}
    >
      {/* LAUNCH MODULE */}
      <section
        className="relative overflow-hidden rounded-[16px] border shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]"
        style={{
          backgroundColor: "var(--rv-ch1-module-bg)",
          borderColor: "var(--rv-ch1)",
        }}
      >
        <div
          className="absolute top-0 right-0 left-0 h-[2px] opacity-80"
          style={{
            background: "linear-gradient(90deg, var(--rv-ch1) 0%, var(--rv-ch1-module-bg) 100%)",
          }}
        />
        <div className="p-[20px_16px_22px] sm:p-[30px_24px_28px]">
          {/* ── Header row with icon, eyebrow next to it, and badge on the right ── */}
          <div className="mb-[20px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-[12px] sm:gap-[16px]">
              {/* Icon */}
              <div
                className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] border sm:h-[48px] sm:w-[48px]"
                style={{
                  backgroundColor: "var(--rv-ch1)",
                  borderColor: "var(--rv-ch1)",
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  className="stroke-linecap-round stroke-linejoin-round h-[20px] w-[20px] fill-none stroke-white/80 stroke-[1.75px] sm:h-[22px] sm:w-[22px]"
                >
                  <path d="M9 12l2 2 4-4" />
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              {/* Eyebrow */}
              <div
                className="text-left text-[10px] leading-[1.4] font-bold tracking-[0.12em] uppercase sm:text-[10.5px]"
                style={{ color: "var(--rv-ch1)" }}
              >
                {String(data.launchModule.eyebrow)
                  .split(/[·•\-–—|]/)
                  .map((part, idx, arr) => (
                    <span key={idx}>
                      {part.trim()}
                      {idx < arr.length - 1 && <br />}
                    </span>
                  ))}
              </div>
            </div>
            {/* Badge */}
            <div
              className="shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] whitespace-nowrap uppercase sm:px-3 sm:py-2 sm:text-[11px]"
              style={{
                backgroundColor: "rgba(130,132,191,0.12)",
                borderColor: "rgba(130,132,191,0.28)",
                color: "var(--rv-ch1)",
              }}
            >
              {data.launchModule.badge}
            </div>
          </div>

          {/* ── Heading / Copy starting on the line below ── */}
          <div className="mb-[18px]">
            <h2 className="mb-[10px] text-[clamp(19px,4vw,27px)] leading-[1.2] font-bold text-white/95">
              {data.launchModule.heading}
            </h2>
            <p className="max-w-[520px] text-[13px] leading-[1.7] text-white/60 sm:text-[13.5px]">
              {data.launchModule.copy}
            </p>
          </div>
          <div className="my-[18px] h-[1px] bg-white/10 sm:my-[16px]" />
          <div className="mb-[16px] grid grid-cols-2 gap-[10px] md:grid-cols-4">
            {data.metrics.map((m, i) => (
              <div
                key={i}
                className="rounded-[12px] border p-[13px_14px]"
                style={{
                  backgroundColor: "var(--rv-ch1-feature-bg)",
                  borderColor: "rgba(130,132,191,0.22)",
                }}
              >
                <div className="mb-[6px] text-[10px] font-bold tracking-[0.08em] text-white/40 uppercase">
                  {m.label}
                </div>
                <div className="text-[14px] leading-[1.35] font-semibold text-white/95">
                  {m.value}
                </div>
                <div className="mt-[4px] text-[11px] leading-[1.4] text-white/60">{m.sub}</div>
              </div>
            ))}
            ==
          </div>
          <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
            <button
              onClick={handleReceivedBtn}
              className="flex min-h-[48px] items-center justify-center gap-[10px] rounded-[12px] bg-[var(--rv-ch1)] p-[14px_16px] text-[14px] font-semibold shadow-[0_4px_20px_rgba(47,111,212,0.35)] transition-all hover:-translate-y-[1px] hover:bg-[var(--rv-ch1-dark)] hover:text-[#fff] sm:p-[13px_18px]"
            >
              <svg
                viewBox="0 0 24 24"
                className="stroke-linecap-round stroke-linejoin-round h-[15px] w-[15px] fill-none stroke-white stroke-[2px]"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              I received my approval notice
            </button>
            <button
              onClick={() => {
                if (guard && !guard()) return;
                setApprovalGuideStep(0);
                setIsApprovalGuideOpen(true);
              }}
              className="flex min-h-[48px] items-center justify-center gap-[10px] rounded-[12px] border border-white/10 bg-white/5 p-[14px_16px] text-[14px] font-semibold text-white/95 transition-all hover:-translate-y-[1px] hover:bg-white/10 sm:p-[13px_18px]"
            >
              <svg
                viewBox="0 0 24 24"
                className="stroke-linecap-round stroke-linejoin-round h-[15px] w-[15px] fill-none stroke-white stroke-[2px]"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M9.09 9a3 3 0 0 1 5.82 1c0 2-3 3-3 3" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              What does this notice mean?
            </button>
          </div>
        </div>
      </section>

      {/* SAVE PANEL */}
      <section
        id="save-panel"
        className="rounded-[16px] border-[1.5px] border-border bg-card p-[20px_16px_22px] shadow-[0_8px_24px_rgba(12,27,51,0.07)] sm:p-[22px]"
      >
        <div className="mb-[14px] flex items-start justify-between gap-[10px]">
          <h3 className="min-w-0 flex-1 text-[19px] leading-[1.2] font-bold text-foreground sm:text-[23px]">
            {data.savePanel.title}
          </h3>
          <div className="mt-[2px] shrink-0 rounded-full border border-[#d0e4f7] bg-[#e8f1fb] dark:border-blue-700/50 dark:bg-blue-950/40 p-[6px_10px] text-[10px] font-bold tracking-[0.08em] whitespace-nowrap text-[#2d4a6e] dark:text-blue-200 uppercase sm:p-[7px_11px] sm:text-[11px]">
            {data.savePanel.tag}
          </div>
        </div>
        <p className="mb-[14px] max-w-[560px] text-[13px] leading-[1.68] text-muted-foreground sm:text-[14px]">
          {data.savePanel.copy}
        </p>
        <div className="mb-[16px] flex items-center gap-1.5 text-[10px] font-semibold text-foreground">
          <Lock className="text-primary h-3.5 w-3.5 shrink-0" />
          <span className={isUrdu ? "font-urdu-body" : ""}>
            {t("documentVaultPage.components.uploadModal.securityNotice")}
          </span>
        </div>
        <div className="flex flex-col gap-[16px] rounded-[14px] border-[1.5px] border-dashed border-border bg-muted/40 p-[18px]">
          <div>
            {isApprovalSaved ? (
              <>
                <div className="mb-[8px] text-[16px] font-bold text-foreground">
                  {data.savePanel.uploadHead}
                </div>
                <p className="mb-[14px] text-[13px] leading-[1.65] text-muted-foreground">
                  {data.savePanel.uploadCopy}
                </p>
                <div className="flex w-full flex-col gap-[10px] sm:flex-row">
                  <UploadButton replace />
                  <PreviewButton />
                </div>
                {isBasic && <UploadLockedNote />}
                <div className="animate-in zoom-in-95 mt-4 rounded-[14px] border-[1.5px] border-[#a8d9be] bg-[#e8f5ef] dark:border-emerald-800/50 dark:bg-emerald-950/35 p-[16px_18px] duration-200">
                  <div className="mb-[10px] text-[11px] font-bold tracking-[0.08em] text-[#15744f] dark:text-emerald-300 uppercase">
                    {data.savePanel.savedState.title}
                  </div>
                  <div className="flex justify-between gap-[12px] border-b border-[#a8d9be] dark:border-emerald-800/40 py-[7px]">
                    <span className="text-[12px] text-[#3a4f63] dark:text-muted-foreground">File</span>
                    <span
                      className="max-w-[200px] truncate text-[12px] font-bold text-[#1c2b3a] dark:text-foreground"
                      title={
                        approvalDoc?.originalFilename || (isBasic ? "Upload locked" : "Not saved")
                      }
                    >
                      {approvalDoc?.originalFilename || (isBasic ? "" : "Not saved")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-[12px] border-b border-[#a8d9be] dark:border-emerald-800/40 py-[7px]">
                    <span className="text-[12px] text-[#3a4f63] dark:text-muted-foreground">Approval date</span>
                    <span className="text-[12px] font-bold text-[#1c2b3a] dark:text-foreground">
                      {approvalDetails.approvalDate || "Not entered"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-[12px] py-[7px]">
                    <span className="text-[12px] text-[#3a4f63] dark:text-muted-foreground">Receipt number</span>
                    <span className="text-[12px] font-bold text-[#1c2b3a] dark:text-foreground">
                      {approvalDetails.receiptNumber || "Not entered"}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      if (guard && !guard()) return;
                      setIsApprovalModalOpen(true);
                    }}
                    className="mt-3 flex min-h-[30px] items-center gap-1 text-[11px] font-bold text-[#2f6fd4] dark:text-blue-400 hover:underline"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="stroke-linecap-round stroke-linejoin-round h-[12px] w-[12px] fill-none stroke-current stroke-[2px]"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    Edit recorded details
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mb-3 grid w-full grid-cols-1 gap-[10px] sm:grid-cols-2">
                  <UploadButton fullWidth />
                  <button
                    onClick={() => {
                      if (guard && !guard()) return;
                      setIsApprovalModalOpen(true);
                    }}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-[8px] rounded-[10px] border-[1.5px] border-[var(--rv-ch1)] bg-card p-[14px_16px] text-[14.5px] font-semibold tracking-tight text-[var(--rv-ch1)] shadow-md transition-all hover:-translate-y-[1px] hover:bg-[var(--rv-ch1)]/5 sm:p-[12px_14px]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="stroke-linecap-round stroke-linejoin-round h-[15px] w-[15px] fill-none stroke-current stroke-[2px]"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    Enter Notice Details Manually
                  </button>
                  <PreviewButton />
                </div>
                {isBasic && <UploadLockedNote />}
              </>
            )}
          </div>
          <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
            {data.savePanel.safeItems.map((item, i) => {
              const words = item.title.split(" ");
              const mid = Math.ceil(words.length / 2);
              const line1 = words.slice(0, mid).join(" ");
              const line2 = words.slice(mid).join(" ");
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (item.icon !== "book") return;
                    if (guard && !guard()) return;
                    onSelectChapter?.(1);
                  }}
                  className={`rounded-[16px] border-[1.5px] border-border bg-card p-[18px] text-left ${
                    item.icon === "book"
                      ? "cursor-pointer transition-all hover:-translate-y-[1px] hover:border-primary"
                      : "cursor-default"
                  }`}
                >
                  <div className="mb-[12px] flex items-center gap-[12px] md:mb-0 md:block md:gap-0">
                    <div
                      className={`mb-0 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] md:mb-[12px] ${
                        item.icon === "check"
                          ? "border border-[#a8d9be] bg-[#e8f5ef] text-[#15744f] dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : item.icon === "file"
                            ? "border border-[#c9bef2] bg-[#f3f0fb] text-[#4a2d8a] dark:border-purple-700/50 dark:bg-purple-950/40 dark:text-purple-300"
                            : "border border-[#f0d98a] bg-[#fef8e8] text-[#8a6200] dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-300"
                      }`}
                    >
                      {item.icon === "check" && (
                        <svg
                          viewBox="0 0 24 24"
                          className="h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                      {item.icon === "file" && (
                        <svg
                          viewBox="0 0 24 24"
                          className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                        >
                          <path d="M8 17h8" />
                          <path d="M8 13h8" />
                          <path d="M8 9h5" />
                          <path d="M4 4h16v16H4z" />
                        </svg>
                      )}
                      {item.icon === "calendar" && (
                        <svg
                          viewBox="0 0 24 24"
                          className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                        >
                          <path d="M3 6h18" />
                          <path d="M7 3v6" />
                          <path d="M17 3v6" />
                          <rect x="3" y="4" width="18" height="17" rx="2" />
                        </svg>
                      )}
                    </div>
                    {/* Mobile Title: Beside icon, split into 2 lines */}
                    <div className="text-[15px] leading-[1.25] font-semibold text-foreground md:hidden">
                      <div>{line1}</div>
                      <div>{line2}</div>
                    </div>
                    {/* Desktop Title: Original layout below icon, font-bold */}
                    <div className="mb-[6px] hidden text-[15px] font-bold text-foreground md:block">
                      {item.title}
                    </div>
                  </div>
                  <div className="text-[13px] leading-[1.6] text-muted-foreground">{item.copy}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* TIMELINE PHASE
      <section className="bg-[#fafcff] border-[1.5px] border-[#d0e4f7] rounded-[16px] p-[22px_4px] sm:p-[22px] shadow-[0_8px_24px_rgba(12,27,51,0.07)]">
        <div className="flex justify-between gap-[16px] items-start mb-[16px]">
          <div>
            <h3 className="text-[24px] text-[#0c1b33] leading-[1.2]">{data.timeline.title}</h3>
            <p className="text-[14px] leading-[1.68] text-[#3a4f63] max-w-[560px]">
              {data.timeline.copy}
            </p>
          </div>
          <div className="text-[11px] font-bold tracking-[0.08em] uppercase p-[7px_11px] rounded-full bg-[#f3f0fb] border border-[#c9bef2] text-[#4a2d8a] whitespace-nowrap">
            {data.timeline.tag}
          </div>
        </div>
        <div className="flex flex-col gap-[12px]">
          {data.timeline.items.map((item, i) => (
            <div
              key={i}
              className="grid grid-cols-[auto_1fr] gap-[12px] items-start p-[14px_16px] border-[1.5px] border-[#d0e4f7] rounded-[14px] bg-white"
            >
              <div className="w-[12px] h-[12px] rounded-full bg-[#2f6fd4] mt-[5px] shadow-[0_0_0_5px_rgba(47,111,212,0.12)] shrink-0" />
              <div>
                <div className="text-[14px] font-bold text-[#0c1b33] mb-[4px]">{item.title}</div>
                <div className="text-[13px] text-[#3a4f63] leading-[1.65]">{item.copy}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-[14px] flex gap-[10px] align-start p-[14px_16px] rounded-[12px] bg-[#fef8e8] border border-[#f0d98a] text-[13px] text-[#8a6200] leading-[1.6]">
          <svg
            viewBox="0 0 24 24"
            className="w-[16px] h-[16px] stroke-current fill-none stroke-[2px] shrink-0 mt-[1px]"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <span>{data.timeline.infoStrip}</span>
        </div>
      </section> */}

      {/* PREP SECTION */}
      <section className="rounded-[16px] border-[1.5px] border-border bg-card p-[20px_16px_22px] shadow-sm sm:p-[22px]">
        <div className="mb-[10px] flex items-start justify-between gap-[10px]">
          <h3 className="min-w-0 flex-1 text-[19px] leading-[1.2] font-bold text-foreground sm:text-[23px]">
            {data.prepCards.title}
          </h3>
          <div className="mt-[2px] shrink-0 rounded-full border border-[#e2e0f2] bg-muted p-[6px_10px] text-[10px] font-bold tracking-[0.08em] whitespace-nowrap text-[#4e518c] dark:border-purple-700/40 dark:text-[#a5a7e6] uppercase sm:p-[7px_11px] sm:text-[11px]">
            {data.prepCards.tag}
          </div>
        </div>
        <p className="mb-4 max-w-140 text-[13px] leading-[1.68] text-muted-foreground sm:text-[14px]">
          {data.prepCards.copy}
        </p>

        <div className="grid grid-cols-1 gap-[14px] md:grid-cols-3">
          {data.prepCards.cards.map((card, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (guard && !guard()) return;
                if (card.icon === "book") {
                  onSelectChapter?.(1);
                }
                if (card.icon === "dollar") {
                  onSelectStep?.(1, 4);
                }
              }}
              className={`rounded-[16px] border-[1.5px] border-border p-[18px] text-left ${
                card.type === "green"
                  ? "bg-[#e8f5ef] dark:bg-emerald-950/35"
                  : card.type === "purple"
                    ? "bg-[#f3f0fb] dark:bg-purple-950/35"
                    : "bg-[#fef8e8] dark:bg-amber-950/35"
              } ${
                card.icon === "book" || card.icon === "dollar"
                  ? "cursor-pointer transition-all hover:-translate-y-[1px] hover:border-primary"
                  : "cursor-default"
              }`}
            >
              <div
                className={`mb-[12px] flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border bg-card shadow-xs ${
                  card.type === "green"
                    ? "border-[#a8d9be] text-[#15744f] dark:border-emerald-700/50 dark:text-emerald-300"
                    : card.type === "purple"
                      ? "border-[#c9bef2] text-[#4a2d8a] dark:border-purple-700/50 dark:text-purple-300"
                      : "border-[#f0d98a] text-[#8a6200] dark:border-amber-700/50 dark:text-amber-300"
                }`}
              >
                {card.icon === "book" && (
                  <svg
                    viewBox="0 0 24 24"
                    className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                  >
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                )}
                {card.icon === "dollar" && (
                  <svg
                    viewBox="0 0 24 24"
                    className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                  >
                    <path d="M12 1v22" />
                    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7H14.5a3.5 3.5 0 0 1 0 7H6" />
                  </svg>
                )}
                {card.icon === "mail" && (
                  <svg
                    viewBox="0 0 24 24"
                    className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                )}
                {card.icon === "file" && (
                  <svg
                    viewBox="0 0 24 24"
                    className="stroke-linecap-round stroke-linejoin-round h-[18px] w-[18px] fill-none stroke-current stroke-[1.8px]"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="16" y1="13" x2="8" y2="13" />
                    <line x1="16" y1="17" x2="8" y2="17" />
                    <polyline points="10 9 9 9 8 9" />
                  </svg>
                )}
              </div>
              <div className="mb-[6px] text-[15px] font-bold text-foreground">{card.title}</div>
              <div className="text-[13px] leading-[1.6] text-muted-foreground">{card.copy}</div>
            </button>
          ))}
        </div>
      </section>

      {/* MODAL: ENTER NOTICE DETAILS */}
      <Dialog open={isApprovalModalOpen} onOpenChange={setIsApprovalModalOpen}>
        <DialogContent className="w-[calc(100%-24px)] max-w-[560px] border-none bg-transparent p-0 shadow-none sm:w-[calc(100%-40px)]">
          <div className="animate-in zoom-in-95 max-h-[88vh] overflow-auto rounded-[18px] border border-border bg-card shadow-[0_24px_80px_rgba(12,27,51,0.24),0_4px_20px_rgba(12,27,51,0.14)] duration-200">
            <div className="flex items-start justify-between gap-[16px] p-[24px_24px_0]">
              <div>
                <h2 className="text-[24px] text-foreground">{data.modal.title}</h2>
                <div className="mt-[4px] text-[13px] leading-[1.6] text-muted-foreground">
                  {data.modal.sub}
                </div>
              </div>
              <button
                onClick={() => setIsApprovalModalOpen(false)}
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-muted/80"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </div>

            <div className="p-[20px_24px_24px]">
              <div className="mb-[14px] flex flex-col gap-[6px]">
                <label
                  className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                  htmlFor="approvalDate"
                >
                  Approval date
                </label>
                <input
                  id="approvalDate"
                  type="date"
                  value={approvalDetails.approvalDate}
                  max={new Date().toISOString().split("T")[0]}
                  onChange={(e) =>
                    setApprovalDetails({
                      ...approvalDetails,
                      approvalDate: e.target.value,
                    })
                  }
                  className="rounded-[10px] border-[1.5px] border-border bg-background p-[11px_13px] text-[14px] text-foreground transition-all outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(47,111,212,0.12)]"
                />
              </div>

              <div className="mb-[14px] flex flex-col gap-[6px]">
                <label
                  className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                  htmlFor="receiptNumber"
                >
                  Receipt number
                </label>
                <input
                  id="receiptNumber"
                  type="text"
                  value={approvalDetails.receiptNumber}
                  maxLength={13}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
                    setApprovalDetails({
                      ...approvalDetails,
                      receiptNumber: val,
                    });
                    if (receiptError) setReceiptError("");
                  }}
                  placeholder="IOE1234567890"
                  className={`rounded-[10px] border-[1.5px] bg-background p-[11px_13px] text-[14px] text-foreground transition-all outline-none focus:shadow-[0_0_0_3px_rgba(47,111,212,0.12)] ${
                    receiptError
                      ? "border-red-500 focus:border-red-500"
                      : "border-border focus:border-primary"
                  }`}
                />
                {receiptError && (
                  <div className="animate-in fade-in slide-in-from-top-1 mt-1 text-[11px] font-medium text-red-600">
                    {receiptError}
                  </div>
                )}
              </div>

              <div className="mb-[14px] flex flex-col gap-[6px]">
                <label
                  className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                  htmlFor="priorityDate"
                >
                  Priority date (optional)
                </label>
                <input
                  id="priorityDate"
                  type="date"
                  value={approvalDetails.priorityDate}
                  max={new Date().toISOString().split("T")[0]}
                  onChange={(e) =>
                    setApprovalDetails({
                      ...approvalDetails,
                      priorityDate: e.target.value,
                    })
                  }
                  className="rounded-[10px] border-[1.5px] border-border bg-background p-[11px_13px] text-[14px] text-foreground transition-all outline-none focus:border-primary focus:shadow-[0_0_0_3px_rgba(47,111,212,0.12)]"
                />
              </div>

              <div className="mb-4 text-[12px] leading-[1.5] text-muted-foreground">
                {data.modal.helper}
              </div>

              <div className="mt-[8px] flex gap-[10px]">
                <button
                  onClick={() => setIsApprovalModalOpen(false)}
                  className="min-h-[48px] flex-1 rounded-[11px] border-[1.5px] border-border bg-muted p-[14px_16px] text-[14px] font-bold text-foreground transition-all hover:border-primary hover:text-primary sm:p-[13px_16px]"
                >
                  Cancel
                </button>
                <button
                  onClick={saveDetails}
                  className="bg-primary hover:bg-primary/90 min-h-[48px] flex-1 rounded-[11px] border-none p-[14px_16px] text-[14px] font-bold text-white shadow-[0_4px_20px_rgba(47,111,212,0.25)] transition-all sm:p-[13px_16px]"
                >
                  Save details
                </button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* OVERLAY: GUIDE TUTORIAL */}
      {isApprovalGuideOpen && (
        <div className="animate-in slide-in-from-bottom-[18px] fixed inset-0 z-500 flex flex-col overflow-hidden bg-background font-sans text-foreground duration-[0.28s] ease-in-out">
          {/* ── Progress bar header ── */}
          <div className="flex shrink-0 items-center gap-4 border-b border-border bg-card px-5 py-4 sm:px-8 sm:py-5">
            <button
              onClick={() => setIsApprovalGuideOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted"
            >
              <X size={16} strokeWidth={2} className="text-muted-foreground" />
            </button>
            <div className="h-[6px] flex-1 overflow-hidden rounded-full bg-border">
              <div
                className="from-primary to-primary/70 h-full rounded-full bg-gradient-to-r transition-all duration-450 ease-in-out"
                style={{
                  width: `${((approvalGuideStep + 1) / data.guideSteps.length) * 100}%`,
                }}
              />
            </div>
            <div className="shrink-0 text-[13px] font-semibold whitespace-nowrap text-muted-foreground">
              {approvalGuideStep + 1} / {data.guideSteps.length}
            </div>
          </div>

          {/* ── Scrollable content + nav ── */}
          <div
            className="flex flex-1 flex-col items-center overflow-y-auto px-5 py-7 sm:px-8 sm:py-10 md:px-10 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            <div className="flex w-full max-w-full flex-col sm:max-w-[600px] md:max-w-[650px]">
              <div className="text-primary mb-3 text-[11px] font-semibold tracking-widest uppercase">
                {currentGuideStep.label}
              </div>
              <h2 className="mb-2 text-[clamp(18px,3.2vw,26px)] leading-tight font-bold text-foreground">
                {currentGuideStep.title}
              </h2>
              <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground sm:mb-[18px] sm:text-[14px]">
                {currentGuideStep.copy}
              </p>

              <div
                className={
                  approvalGuideStep === 1
                    ? "mb-4 overflow-hidden rounded-[10px] border-[1.5px] border-border bg-card shadow-[0_2px_12px_rgba(12,27,51,0.06)] sm:mb-[18px]"
                    : "mb-4 rounded-[10px] border-[1.5px] border-border bg-card p-[14px] shadow-[0_2px_12px_rgba(12,27,51,0.06)] sm:mb-[18px] sm:p-[18px]"
                }
              >
                {approvalGuideStep === 1 && (
                  <div className="flex min-w-0 items-center gap-1.5 border-b border-border bg-muted p-[8px_10px] sm:p-[10px_14px]">
                    <div className="h-[9px] w-[9px] rounded-full bg-[#f87171]" />
                    <div className="h-[9px] w-[9px] rounded-full bg-[#fbbf24]" />
                    <div className="h-[9px] w-[9px] rounded-full bg-[#34d399]" />
                    <div className="ml-auto min-w-0 truncate text-[9px] font-semibold tracking-[0.07em] text-muted-foreground uppercase sm:text-[10px]">
                      Rahvana/visa-category/ir1-journey
                    </div>
                  </div>
                )}
                <div className={approvalGuideStep === 1 ? "p-[14px] sm:p-[18px]" : ""}>
                  <div className="mb-1 text-[10px] font-bold text-[#2f6fd4] dark:text-blue-400 uppercase">
                    USCIS approval milestone
                  </div>
                  <div className="mb-2 text-[14px] font-bold text-foreground sm:text-[15px]">
                    {currentGuideStep.head}
                  </div>
                  {currentGuideStep.media ? (
                    currentGuideStep.media.frame === false ? (
                      <div
                        className="relative mb-[14px] w-full overflow-hidden rounded-[12px] border border-border"
                        style={{ aspectRatio: "4/3" }}
                      >
                        <ZoomableGuideImage
                          src={currentGuideStep.media.src}
                          alt={currentGuideStep.media.alt || currentGuideStep.head}
                          isStandardImg
                        />
                      </div>
                    ) : (
                      <div className="mb-[14px] overflow-hidden rounded-[12px] border border-border bg-card">
                        {currentGuideStep.media.type === "video" ? (
                          <video
                            autoPlay
                            loop
                            muted
                            playsInline
                            preload="metadata"
                            className="block w-full bg-black"
                          >
                            <source src={currentGuideStep.media.src} type="video/mp4" />
                          </video>
                        ) : (
                          <div
                            className="relative w-full overflow-hidden"
                            style={{ aspectRatio: "4/3" }}
                          >
                            <ZoomableGuideImage
                              src={currentGuideStep.media.src}
                              alt={currentGuideStep.media.alt || currentGuideStep.head}
                              isStandardImg
                            />
                          </div>
                        )}
                      </div>
                    )
                  ) : currentGuideStepBody ? (
                    <div className="mb-2 text-[12px] text-muted-foreground sm:text-[13px]">
                      {currentGuideStepBody}
                    </div>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-[8px]">
                    {currentGuideStep.pills.map((p, i) => (
                      <span
                        key={i}
                        className="inline-block rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wide whitespace-nowrap uppercase sm:text-[11px]"
                        style={getPillStyle(p)}
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {currentGuideStep.note && (
                <div className="mb-5 rounded-[10px] border border-[#f0d98a] bg-[#fef8e8] dark:border-amber-700/50 dark:bg-amber-950/35 px-3 py-2 text-[12px] leading-relaxed text-[#8a6200] dark:text-amber-300 sm:mb-[24px] sm:px-[14px] sm:py-[11px] sm:text-[13px]">
                  {currentGuideStep.note}
                </div>
              )}

              <div className="mt-4 mb-2 flex flex-row gap-3">
                {approvalGuideStep > 0 && (
                  <button
                    onClick={() => setApprovalGuideStep((prev) => prev - 1)}
                    className="min-h-[48px] shrink-0 cursor-pointer rounded-[10px] border-[1.5px] border-border bg-transparent px-6 py-3.5 font-sans text-[14px] font-medium text-muted-foreground transition-all hover:border-foreground hover:text-foreground"
                  >
                    ← Back
                  </button>
                )}
                <button
                  onClick={() => {
                    if (approvalGuideStep < data.guideSteps.length - 1) {
                      setApprovalGuideStep((prev) => prev + 1);
                    } else {
                      setIsApprovalGuideOpen(false);
                    }
                  }}
                  className={`min-h-[48px] flex-1 cursor-pointer rounded-[10px] border-none py-3.5 text-center font-sans text-[14px] font-semibold text-white transition-all hover:-translate-y-px ${
                    approvalGuideStep === data.guideSteps.length - 1
                      ? "bg-[#15744f] hover:bg-[#0e5c3c]"
                      : "bg-primary hover:bg-primary/80"
                  }`}
                >
                  {approvalGuideStep === data.guideSteps.length - 1
                    ? "Done, return to step"
                    : "Next →"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview uploaded approval notice (shared component) */}
      {isPreviewOpen && approvalDoc && (
        <DocumentPreviewModal
          open={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          documentDef={approvalDocDef}
          uploadedDoc={approvalDoc}
        />
      )}

      {/* Upgrade modal */}
      {upgradeModalFeature && (
        <UpgradeModal
          feature={upgradeModalFeature!}
          currentTier={plan.tier}
          onClose={() => setUpgradeModalFeature(null)}
        />
      )}
    </div>
  );
};
