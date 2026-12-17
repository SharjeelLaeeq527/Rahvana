"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck,
  Info,
  ShieldAlert,
  Upload,
  X,
  Download,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { GroupedDocuments, DocumentChecklistItem } from "@/lib/journey/document-checklist/types";
import { getStepIcon } from "../StepIcon";
import { DocumentUploadModal } from "../../document-vault/DocumentUploadModal";
import type { DocumentDefinition, DocumentRole, ProcessStage } from "@/lib/document-vault/types";
import { ExpandableTooltip } from "../../shared/ExpandableTooltip";
import { exportChecklistToPdf } from "@/lib/journey/document-checklist/exportChecklistPDF";

interface DocumentChecklistToolProps {
  journeyId: string;
  journeyType: string;
}

/**
 * Upload metadata per checklist row. Case labels must match the `document_key`
 * values from DocumentChecklistEngine.getDocumentDefinitions, or the row falls
 * through to the default tagging.
 */
const getDocumentRoles = (documentKey: string): DocumentRole[] => {
  switch (documentKey) {
    case "passport-beneficiary":
    case "birth-cert-beneficiary":
    case "police-certificate-pakistan":
    case "ds-260":
    case "interview-letter":
    case "passport-photos":
    case "polio-vaccine-cert":
    case "medical-exam-ds2019":
    case "child-marital-status-attestation":
    case "nadra-crc":
      return ["BENEFICIARY"];

    case "birth-cert-petitioner":
    case "i-864-affidavit":
    case "i-864ez-affidavit":
    case "tax-returns-petitioner":
    case "w2-forms":
    case "citizenship-proof-petitioner":
      return ["PETITIONER"];

    case "marriage-cert":
    case "nikah-nama":
    case "family-registration-cert":
    case "child-parents-marriage-cert":
    case "child-father-relationship-evidence":
    case "child-stepparent-marriage-cert":
    case "child-prior-marriage-terminations":
    case "parent-prior-marriage-terminations":
    case "step-relationship-continuing-evidence":
    case "child-adoption-decree":
    case "child-custody-residence-evidence":
    case "child-custody-order-consent":
      return ["BENEFICIARY", "PETITIONER"];

    default:
      return ["BENEFICIARY"];
  }
};

const getDocumentStages = (documentKey: string): ProcessStage[] => {
  switch (documentKey) {
    case "passport-beneficiary":
    case "birth-cert-beneficiary":
    case "birth-cert-petitioner":
    case "police-certificate-pakistan":
    case "i-864-affidavit":
    case "i-864ez-affidavit":
    case "tax-returns-petitioner":
    case "w2-forms":
    case "citizenship-proof-petitioner":
    case "marriage-cert":
    case "nikah-nama":
    case "nadra-crc":
    case "family-registration-cert":
    case "child-parents-marriage-cert":
    case "child-father-relationship-evidence":
    case "child-stepparent-marriage-cert":
    case "child-prior-marriage-terminations":
    case "parent-prior-marriage-terminations":
    case "child-marital-status-attestation":
    case "step-relationship-continuing-evidence":
    case "child-adoption-decree":
    case "child-custody-residence-evidence":
    case "child-custody-order-consent":
      return ["NVC", "INTERVIEW"];

    case "ds-260":
      return ["DS260_SUBMISSION", "INTERVIEW"];

    case "interview-letter":
    case "passport-photos":
    case "polio-vaccine-cert":
    case "medical-exam-ds2019":
      return ["INTERVIEW"];

    default:
      return ["INTERVIEW"];
  }
};

const getUploadDocumentDefinition = (item: DocumentChecklistItem): DocumentDefinition => {
  return {
    id: item.document_key,
    key: item.document_key,
    name: item.title,
    description: item.subtitle || item.title,

    category: "MISC",

    roles: getDocumentRoles(item.document_key),
    stages: getDocumentStages(item.document_key),

    required: item.is_required,
    multipleFilesAllowed: false,

    validityType: item.is_expirable ? "policy_variable" : "none",
  };
};

type SectionKey = "post_appointment" | "needs_attention" | "ceac_required";

type ModalType = "section" | "upload" | null;

type SectionConfig = {
  key: SectionKey;
  title: string;
  description: string;
  tooltipTitle: string;
  tooltipMessage: string;
  icon: React.ReactNode;
  tone: "default" | "attention" | "success";
};

const SECTION_CONFIGS: SectionConfig[] = [
  {
    key: "post_appointment",
    title: "Documents to Prepare After Receiving Interview Letter",
    description: "Prepare the documents you will need to take with you to your visa interview.",
    tooltipTitle: "When to prepare these documents",
    tooltipMessage:
      "These documents should be prepared after you receive your NVC interview appointment letter. Bring them with you to your visa interview. You do not need to upload them to CEAC.",
    icon: <CalendarDays size={19} strokeWidth={2} />,
    tone: "default",
  },
  {
    key: "needs_attention",
    title: "Documents Needing Attention",
    description: "Review expired or soon-to-expire documents before your interview.",
    tooltipTitle: "Why these documents need attention",
    tooltipMessage:
      "These documents are expired, expiring soon, or otherwise require action. Review each item and replace or update it before your interview.",
    icon: <AlertTriangle size={19} strokeWidth={2} />,
    tone: "attention",
  },
  {
    key: "ceac_required",
    title: "CEAC Document Checklist",
    description: "Core civil and financial sponsorship documentation submitted in CEAC.",
    tooltipTitle: "Before you upload",
    tooltipMessage:
      "Uploading a document to Rahvana does not automatically confirm CEAC submission. Review each required document and make sure it is current and submitted in CEAC portal.",
    icon: <FileCheck size={19} strokeWidth={2} />,
    tone: "success",
  },
];

export function DocumentChecklistTool({ journeyId, journeyType }: DocumentChecklistToolProps) {
  const [documents, setDocuments] = useState<GroupedDocuments | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);

  const [selectedSection, setSelectedSection] = useState<SectionKey | null>(null);

  const [selectedDocument, setSelectedDocument] = useState<DocumentChecklistItem | null>(null);

  const [modalType, setModalType] = useState<ModalType>(null);

  const [activeGuidanceId, setActiveGuidanceId] = useState<string | null>(null);
  const [guidancePosition, setGuidancePosition] = useState<{
    top: number;
    left: number;
  }>({
    top: 0,
    left: 0,
  });

  const guidanceTooltipRef = useRef<HTMLDivElement | null>(null);

  const handleGuidanceClick = (
    event: React.MouseEvent<HTMLButtonElement>,
    item: DocumentChecklistItem
  ) => {
    event.stopPropagation();

    // Desktop relies on hover/focus behavior.
    // Only use the fixed tooltip interaction on mobile/tablet.
    if (window.innerWidth >= 768) {
      return;
    }

    const buttonRect = event.currentTarget.getBoundingClientRect();

    const horizontalPadding = 12;
    const verticalGap = 8;

    const tooltipWidth = Math.min(280, window.innerWidth - horizontalPadding * 2);

    let left = buttonRect.left + buttonRect.width / 2 - tooltipWidth / 2;

    // Keep tooltip inside viewport horizontally
    left = Math.max(
      horizontalPadding,
      Math.min(left, window.innerWidth - tooltipWidth - horizontalPadding)
    );

    /*
     * We don't know the exact tooltip height before rendering,
     * so use a reasonable estimate and allow the tooltip itself
     * to scroll if the content is long.
     */
    const estimatedTooltipHeight = 150;

    let top = buttonRect.bottom + verticalGap;

    // If there isn't enough room below, place it above the icon.
    if (top + estimatedTooltipHeight > window.innerHeight - horizontalPadding) {
      top = buttonRect.top - estimatedTooltipHeight - verticalGap;
    }

    // Final vertical safety
    top = Math.max(
      horizontalPadding,
      Math.min(top, window.innerHeight - estimatedTooltipHeight - horizontalPadding)
    );

    setGuidancePosition({
      top,
      left,
    });

    setActiveGuidanceId((current) => (current === item.id ? null : item.id));
  };

  useEffect(() => {
    if (!activeGuidanceId) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      const target = event.target as HTMLElement | null;

      if (!target) return;

      // Don't close the tooltip when interacting with the info trigger.
      if (target.closest("[data-guidance-trigger='true']")) {
        return;
      }

      // Don't close it when interacting with the tooltip itself.
      if (guidanceTooltipRef.current && guidanceTooltipRef.current.contains(target)) {
        return;
      }

      setActiveGuidanceId(null);
    };

    const handleViewportChange = () => {
      setActiveGuidanceId(null);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    window.addEventListener("resize", handleViewportChange);
    window.addEventListener("scroll", handleViewportChange, true);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      window.removeEventListener("resize", handleViewportChange);
      window.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [activeGuidanceId]);

  const loadDocuments = async () => {
    try {
      setIsLoading(true);

      const response = await fetch(`/api/journeys/${journeyId}/document-checklist`, {
        method: "GET",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Failed to load document checklist");
      }

      const result = await response.json();

      setDocuments(result.success ? result.data : null);
    } catch (error) {
      console.error("Error loading documents:", error);
      setDocuments(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [journeyId, journeyType]);

  useEffect(() => {
    if (!modalType) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeModal();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [modalType]);

  const openSection = (sectionKey: SectionKey) => {
    setSelectedSection(sectionKey);
    setSelectedDocument(null);
    setModalType("section");
  };

  const handleUploadClick = (event: React.MouseEvent, item: DocumentChecklistItem) => {
    event.stopPropagation();

    setSelectedDocument(item);
    setModalType("upload");
  };

  const closeModal = () => {
    setModalType(null);
    setSelectedDocument(null);
    setSelectedSection(null);
  };

  const handleUploadSuccess = async () => {
    await loadDocuments();
    returnToSection();
  };

  const returnToSection = () => {
    setSelectedDocument(null);
    setModalType(selectedSection ? "section" : null);
  };

  const getExpirationLabel = (item: DocumentChecklistItem) => {
    if (!item.expiration_status || !item.expiry_date) {
      return null;
    }

    if (item.expiration_status === "expired") {
      return "Expired";
    }

    if (item.expiration_status === "expiring_soon" && item.days_until_expiry !== undefined) {
      if (item.days_until_expiry === 0) {
        return "Expires today";
      }

      if (item.days_until_expiry === 1) {
        return "Expires tomorrow";
      }

      return `${item.days_until_expiry} days left`;
    }

    return "Valid";
  };

  const renderExpirationBadge = (item: DocumentChecklistItem) => {
    if (!item.is_expirable || !item.expiry_date) {
      return null;
    }

    const expired = item.expiration_status === "expired";
    const soon = item.expiration_status === "expiring_soon";

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold ${
          expired
            ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
            : soon
              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
        }`}
      >
        {expired || soon ? <Clock size={10} /> : <CheckCircle2 size={10} />}

        {getExpirationLabel(item)}
      </span>
    );
  };

  const getSectionItems = (key: SectionKey) => documents?.[key] || [];

  const getSectionStatus = (config: SectionConfig) => {
    const items = getSectionItems(config.key);

    const uploaded = items.filter((item) => item.is_uploaded).length;

    if (config.key === "needs_attention") {
      return {
        label: `${items.length} ${
          items.length === 1 ? "Item Requiring" : "Items Requiring"
        } Action`,
        className: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
      };
    }

    if (config.key === "post_appointment") {
      return {
        label: `${items.length} ${items.length === 1 ? "item" : "items"} to prepare`,
        className: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
      };
    }

    return {
      label: `${items.length} items (${uploaded} completed, ${Math.max(
        items.length - uploaded,
        0
      )} remaining)`,
      className: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
    };
  };

  const renderSummaryCard = (config: SectionConfig) => {
    const items = getSectionItems(config.key);

    if (!items.length && config.key !== "needs_attention") {
      return null;
    }

    const status = getSectionStatus(config);
    const attention = config.tone === "attention";

    return (
      <motion.button
        type="button"
        key={config.key}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        onClick={() => openSection(config.key)}
        className="group border-border bg-card hover:border-primary/40 focus-visible:ring-primary/25 ml-0 w-full rounded-[12px] border p-4 text-left shadow-[0_6px_22px_rgba(23,45,65,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(13,115,119,0.09)] focus-visible:ring-2 focus-visible:outline-none sm:p-5 md:-ml-7"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] ${
              attention
                ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                : "bg-primary/10 text-primary"
            }`}
          >
            {config.icon}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-foreground text-[14px] leading-tight font-bold sm:text-[15px]">
                {config.title}
              </h3>

              <span
                className={`rounded-full px-2 py-1 text-[9px] leading-none font-semibold ${status.className}`}
              >
                {status.label}
              </span>
            </div>

            <p
              className={`mt-1 text-[11px] leading-[1.55] sm:text-[12px] ${
                attention ? "text-red-700 dark:text-red-300" : "text-muted-foreground"
              }`}
            >
              {config.description}
            </p>
          </div>

          <div
            className={`hidden h-9 shrink-0 items-center gap-2 rounded-[8px] px-3.5 text-[11px] font-semibold transition-colors sm:flex ${
              attention
                ? "bg-primary text-primary-foreground group-hover:bg-primary/90"
                : "bg-primary/10 text-primary group-hover:bg-primary/15"
            }`}
          >
            {attention
              ? `Review ${items.length} ${items.length === 1 ? "Item" : "Items"}`
              : "View Documents"}

            <ChevronRight size={14} />
          </div>

          <ChevronRight size={18} className="text-muted-foreground shrink-0 sm:hidden" />
        </div>
      </motion.button>
    );
  };

  const renderGuidanceTooltip = (item: DocumentChecklistItem) => {
    if (!item.notes) {
      return null;
    }

    const isActive = activeGuidanceId === item.id;

    return (
      <>
        {/* Guidance trigger + desktop tooltip */}
        <div className="group/guidance relative shrink-0">
          <button
            type="button"
            aria-label={`Guidance for ${item.title}`}
            aria-expanded={isActive}
            data-guidance-trigger="true"
            onClick={(event) => handleGuidanceClick(event, item)}
            className="text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:bg-primary/10 focus-visible:text-primary flex h-6 w-6 items-center justify-center rounded-full transition-colors focus-visible:outline-none"
          >
            <Info size={14} strokeWidth={2} />
          </button>

          {/* Desktop tooltip — original UI preserved */}
          <div className="border-border bg-popover text-popover-foreground pointer-events-none absolute top-full right-0 z-[100] mt-2 hidden max-h-[180px] w-[min(280px,calc(100vw-48px))] overflow-y-auto rounded-[10px] border p-3 opacity-0 shadow-[0_14px_35px_rgba(17,34,52,0.25)] transition-all duration-150 group-focus-within/guidance:pointer-events-auto group-focus-within/guidance:translate-y-0 group-focus-within/guidance:opacity-100 group-hover/guidance:pointer-events-auto group-hover/guidance:translate-y-0 group-hover/guidance:opacity-100 md:block">
            <div className="mb-1.5 flex items-center gap-1.5">
              <Info size={12} className="text-primary shrink-0" />

              <span className="text-foreground text-[10px] font-bold">Guidance</span>
            </div>

            <p className="text-muted-foreground text-[10px] leading-[1.55]">{item.notes}</p>

            <div className="border-border bg-popover absolute -top-1 right-2 h-2 w-2 rotate-45 border-t border-l" />
          </div>
        </div>

        {/* Mobile / tablet viewport-aware tooltip */}
        {isActive && (
          <div
            ref={guidanceTooltipRef}
            className="border-border bg-popover text-popover-foreground fixed z-[9999] max-h-[180px] w-[280px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-[10px] border p-3 shadow-[0_14px_35px_rgba(17,34,52,0.25)] md:hidden"
            style={{
              top: `${guidancePosition.top}px`,
              left: `${guidancePosition.left}px`,
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-1.5 flex items-center gap-1.5">
              <Info size={12} className="text-primary shrink-0" />

              <span className="text-foreground text-[10px] font-bold">Guidance</span>
            </div>

            <p className="text-muted-foreground text-[10px] leading-[1.55]">{item.notes}</p>
          </div>
        )}
      </>
    );
  };

  const renderDocumentCard = (item: DocumentChecklistItem) => {
    const isUploaded = item.is_uploaded;

    return (
      <motion.article
        key={item.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`flex min-h-[190px] w-full flex-col rounded-[11px] border p-3.5 shadow-[0_3px_12px_rgba(22,45,65,0.035)] transition-colors ${
          isUploaded
            ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/50 dark:bg-emerald-950/20"
            : "border-border bg-card"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-[7px] ${
              item.needs_attention
                ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                : isUploaded
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                  : "bg-primary/10 text-primary"
            }`}
          >
            {getStepIcon(item.icon || "file-text", 15)}
          </div>

          <div className="flex flex-wrap justify-end gap-1">
            {item.is_required && (
              <span className="rounded-full bg-red-50 px-2 py-1 text-[8px] font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                Required
              </span>
            )}

            {item.visibility_note && (
              <span className="rounded-full bg-amber-50 px-2 py-1 text-[8px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                Conditional
              </span>
            )}

            {renderExpirationBadge(item)}
          </div>
        </div>

        <div className="relative mt-3 flex items-start justify-between gap-2">
          <h3 className="text-foreground min-w-0 flex-1 text-[12px] leading-[1.35] font-bold">
            {item.title}
          </h3>

          {renderGuidanceTooltip(item)}
        </div>

        {item.subtitle && (
          <p className="text-muted-foreground mt-1.5 line-clamp-3 text-[10px] leading-[1.45]">
            {item.subtitle}
          </p>
        )}

        {item.visibility_note && (
          <p className="mt-1.5 text-[10px] leading-[1.45] text-amber-700 dark:text-amber-300">
            {item.visibility_note}
          </p>
        )}

        <div className="border-border mt-auto border-t pt-2.5">
          <div className="mb-2 flex items-center justify-between gap-2 text-[9px]">
            <span className="text-muted-foreground font-medium">Status</span>

            {isUploaded ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Uploaded
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Not Uploaded
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(event) => handleUploadClick(event, item)}
            className={`focus-visible:ring-primary/30 flex h-9 w-full items-center justify-center gap-2 rounded-[7px] px-3 text-[10px] font-bold transition-colors focus-visible:ring-2 focus-visible:outline-none ${
              isUploaded
                ? "bg-card border border-emerald-300 text-emerald-700 hover:border-emerald-400 hover:bg-emerald-50/60 dark:border-emerald-800/60 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
            }`}
          >
            {isUploaded ? (
              <>
                <Upload size={13} />
                Replace Document
              </>
            ) : (
              <>
                <Upload size={13} />
                Upload Document
              </>
            )}
          </button>
        </div>
      </motion.article>
    );
  };

  const renderMobileDocumentTile = (item: DocumentChecklistItem) => {
    const isUploaded = item.is_uploaded;
    const isRequired = item.is_required;
    const isExpired = item.expiration_status === "expired";
    const isExpiringSoon = item.expiration_status === "expiring_soon";

    let borderClass = "border-border bg-card";
    let iconClass = "bg-primary/10 text-primary";
    let statusClass = "text-muted-foreground";
    let statusLabel = "Optional";

    if (isExpired) {
      borderClass = "border-red-300 bg-red-50/70 dark:border-red-800/60 dark:bg-red-950/30";
      iconClass = "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300";
      statusClass = "text-red-700 dark:text-red-300";
      statusLabel = "Expired";
    } else if (isExpiringSoon) {
      borderClass = "border-amber-300 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/30";
      iconClass = "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300";
      statusClass = "text-amber-700 dark:text-amber-300";

      if (item.days_until_expiry === 0) {
        statusLabel = "Expires today";
      } else if (item.days_until_expiry === 1) {
        statusLabel = "Expires tomorrow";
      } else if (item.days_until_expiry !== undefined) {
        statusLabel = `${item.days_until_expiry} days left`;
      } else {
        statusLabel = "Expiring Soon";
      }
    } else if (isUploaded) {
      borderClass =
        "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800/60 dark:bg-emerald-950/25";
      iconClass = "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300";
      statusClass = "text-emerald-700 dark:text-emerald-300";
      statusLabel = "Uploaded";
    } else if (isRequired) {
      borderClass = "border-red-200 bg-red-50/40 dark:border-red-800/50 dark:bg-red-950/20";
      iconClass = "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300";
      statusClass = "text-red-700 dark:text-red-300";
      statusLabel = "Required";
    }

    // A conditional row is not the same as "Optional".
    if (!isUploaded && !isRequired && item.visibility_note) {
      statusClass = "text-amber-700 dark:text-amber-300";
      statusLabel = "Confirm if required";
    }

    return (
      <motion.div
        key={item.id}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.18 }}
        onClick={() => {
          setSelectedDocument(item);
          setModalType("upload");
        }}
        className={`relative flex min-h-[108px] w-full cursor-pointer flex-col items-center justify-center overflow-visible rounded-[12px] border-2 px-2 py-3 text-center shadow-[0_2px_8px_rgba(22,45,65,0.035)] transition-all active:scale-[0.98] ${borderClass}`}
      >
        {/* Info / guidance */}
        <div className="absolute top-2 right-2 z-20" onClick={(event) => event.stopPropagation()}>
          {renderGuidanceTooltip(item)}
        </div>

        {/* Document icon */}
        <div className={`flex h-9 w-9 items-center justify-center rounded-[9px] ${iconClass}`}>
          {getStepIcon(item.icon || "file-text", 17)}
        </div>

        {/* Document name */}
        <span className="text-foreground mt-2 line-clamp-2 w-full text-[10px] leading-[1.3] font-semibold">
          {item.title}
        </span>

        {/* Document status */}
        <span className={`mt-1 text-[8px] font-medium ${statusClass}`}>{statusLabel}</span>
      </motion.div>
    );
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[180px] flex-col items-center justify-center text-center">
        <div className="border-primary/30 border-t-primary h-8 w-8 animate-spin rounded-full border-2" />

        <p className="text-muted-foreground mt-3 text-[12px] font-medium">
          Preparing your document checklist…
        </p>
      </div>
    );
  }

  if (!documents) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex h-12 w-12 items-center justify-center rounded-full border">
          <AlertTriangle size={20} strokeWidth={1.9} />
        </div>

        <h3 className="text-foreground mt-4 text-[13px] font-bold">
          We couldn’t load your document checklist
        </h3>

        <p className="text-muted-foreground mt-1.5 max-w-[420px] text-[11px] leading-[1.6]">
          Something went wrong while retrieving your document information. Please try again in a
          moment.
        </p>

        <button
          type="button"
          onClick={loadDocuments}
          className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-primary/30 mt-4 inline-flex h-9 items-center justify-center gap-2 rounded-[8px] px-4 text-[10px] font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
        >
          Try Again
        </button>
      </div>
    );
  }

  const activeConfig = SECTION_CONFIGS.find((config) => config.key === selectedSection);

  const activeItems = selectedSection ? getSectionItems(selectedSection) : [];

  const handleExport = async () => {
    if (!activeConfig || !activeItems.length || isExporting) {
      return;
    }

    try {
      setIsExporting(true);

      /*
       * Allow the browser to update the button state
       * before the PDF generation starts.
       */
      await new Promise((resolve) => setTimeout(resolve, 0));

      exportChecklistToPdf({
        journeyType,
        sectionTitle: activeConfig.title,
        sectionDescription: activeConfig.description,
        documents: activeItems,
      });
    } catch (error) {
      console.error("Failed to export document checklist:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <section className="rounded-[16px] px-4 py-1 sm:px-6">
        <div className="flex flex-col gap-3">{SECTION_CONFIGS.map(renderSummaryCard)}</div>
      </section>

      <AnimatePresence>
        {modalType === "section" && activeConfig && (
          <motion.div
            className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-black/50 p-3 backdrop-blur-[2px] sm:p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeModal();
              }
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="document-section-title"
              initial={{
                opacity: 0,
                y: 22,
                scale: 0.985,
              }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
              }}
              exit={{
                opacity: 0,
                y: 12,
                scale: 0.99,
              }}
              transition={{
                duration: 0.22,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="border-border bg-card flex max-h-[calc(100vh-24px)] w-full max-w-[1180px] flex-col overflow-hidden rounded-[15px] border shadow-[0_24px_80px_rgba(17,34,52,0.24)] sm:max-h-[calc(100vh-48px)]"
            >
              <header className="border-border shrink-0 border-b px-4 pt-4 pb-2.5 sm:px-7 sm:pt-5 sm:pb-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] ${
                      activeConfig.tone === "attention"
                        ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    {activeConfig.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id="document-section-title"
                        className="text-foreground text-[16px] font-bold sm:text-[18px]"
                      >
                        {activeConfig.title}
                      </h2>

                      <span className="rounded-full bg-blue-50 px-2 py-1 text-[9px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
                        {activeItems.length} {activeItems.length === 1 ? "Document" : "Documents"}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExport}
                      disabled={isExporting || !activeItems.length}
                      aria-label="Export document checklist"
                      className="border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-primary inline-flex h-8 items-center justify-center gap-1.5 rounded-[7px] border px-3 text-[10px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isExporting ? (
                        <>
                          <span className="border-primary/30 border-t-primary h-3 w-3 animate-spin rounded-full border-2" />
                          Exporting...
                        </>
                      ) : (
                        <>
                          <Download size={13} />
                          <span className="hidden md:block">Export Checklist</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={closeModal}
                      aria-label="Close document list"
                      className="text-muted-foreground hover:bg-muted hover:text-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] transition-colors"
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>

                <div className="mt-3">
                  <ExpandableTooltip
                    icon={<Info size={12} />}
                    title={activeConfig.tooltipTitle}
                    message={activeConfig.tooltipMessage}
                    defaultOpen={true}
                  />
                </div>
              </header>

              <div className="bg-background min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-7 sm:py-7">
                {activeItems.length ? (
                  <>
                    {/* Desktop / tablet document grid */}
                    <div className="hidden sm:grid sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
                      {activeItems.map(renderDocumentCard)}
                    </div>

                    {/* Mobile compact document grid */}
                    <div className="sm:hidden">
                      <div className="grid grid-cols-3 gap-2.5">
                        {activeItems.map(renderMobileDocumentTile)}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <CheckCircle2 size={22} />
                    </div>

                    {selectedSection === "needs_attention" ? (
                      <>
                        <p className="text-foreground mt-3 text-[13px] font-bold">
                          All documents are up to date
                        </p>

                        <p className="text-muted-foreground mt-1 max-w-[360px] text-[11px] leading-[1.5]">
                          There are currently no expired or soon-to-expire documents requiring
                          action.
                        </p>
                      </>
                    ) : selectedSection === "post_appointment" ? (
                      <>
                        <p className="text-foreground mt-3 text-[13px] font-bold">
                          No documents to prepare yet
                        </p>

                        <p className="text-muted-foreground mt-1 max-w-[360px] text-[11px] leading-[1.5]">
                          Your post-appointment interview documents will appear here when
                          applicable.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-foreground mt-3 text-[13px] font-bold">
                          No CEAC documents found
                        </p>

                        <p className="text-muted-foreground mt-1 max-w-[360px] text-[11px] leading-[1.5]">
                          There are currently no CEAC documents in this checklist.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>

              <footer className="border-border bg-muted/40 flex shrink-0 flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                <div className="text-muted-foreground flex items-center gap-2 text-[9px] font-medium tracking-[0.04em]">
                  <ShieldAlert size={13} className="text-primary" />
                  256-bit encrypted document vault
                </div>

                <button
                  type="button"
                  onClick={closeModal}
                  className="border-border bg-card text-foreground hover:bg-muted h-9 rounded-[7px] border px-5 text-[10px] font-semibold transition-colors"
                >
                  Close
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {modalType === "upload" && selectedDocument && (
        <DocumentUploadModal
          open={true}
          onClose={returnToSection}
          documentDef={getUploadDocumentDefinition(selectedDocument)}
          activeJourneyId={journeyId}
          onUploadComplete={handleUploadSuccess}
        />
      )}
    </>
  );
}
