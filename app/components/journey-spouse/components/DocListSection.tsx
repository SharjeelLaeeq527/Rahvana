"use client";

import React, { useState } from "react";
import { Eye, MoreVertical, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getStepIcon } from "../StepIcon";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import { DocumentPreviewModal } from "@/app/components/document-vault/DocumentPreviewModal";
import { mapDocumentNameToId } from "@/lib/document-vault/journey-mapping";

interface UploadedDoc {
  id: string;
  documentDefId: string;
  [key: string]: any;
}

interface DocItem {
  id: string;
  icon?: string;
  title: string;
  sub?: string;
  tags?: any[];
  [key: string]: any;
}

interface DocGroup {
  id: string;
  label: string;
  badge: string;
  items: DocItem[];
}

interface DocListSectionProps {
  groups: DocGroup[];
  docsStatus: Record<string, string>;
  uploadedDocuments: UploadedDoc[];
  isDeletingIds: string[];
  isReloadingDocs: boolean;
  getVaultId: (item: DocItem) => string;
  /** Optional custom vault-document finder (for dynamic-category matching) */
  findVaultDoc?: (item: DocItem, docs: UploadedDoc[]) => UploadedDoc | undefined;
  onItemClick: (item: DocItem) => void;
  onPreview: (uploadedDocId: string) => void;
  onDelete: (id: string, name: string) => void;
  progressLabel?: string;
  showTags?: boolean;
}

const TAG_MAP: Record<string, { label: string; cls: string }> = {
  bene: {
    label: "Beneficiary",
    cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  pet: {
    label: "Petitioner",
    cls: "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]",
  },
  both: { label: "Both", cls: "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)] border-[var(--rv-ch1-chip-border)]" },
  govt: {
    label: "Govt Record",
    cls: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/30",
  },
  "3p": {
    label: "Third Party",
    cls: "bg-muted/60 text-muted-foreground border-border",
  },
};

function findRelatedDocs(
  item: DocItem,
  getVaultId: (item: DocItem) => string,
  uploadedDocuments: UploadedDoc[]
): UploadedDoc[] {
  const vaultId = getVaultId(item);
  if (!vaultId) return [];

  const docDef = ALL_DOCUMENTS.find((d) => d.id === vaultId);
  if (!docDef) {
    const filtered = uploadedDocuments.filter((d) => d.documentDefId === vaultId);
    const seen = new Set<string>();
    return filtered.filter((d) => {
      const key = d.storagePath || d.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  let filtered: UploadedDoc[] = [];
  if (docDef.isDynamicCategory) {
    const parentCategory = (docDef as any).category as string;
    const suggestionsIds = (docDef.suggestions || []).map((opt) => mapDocumentNameToId(opt));

    filtered = uploadedDocuments.filter((d) => {
      if (d.documentDefId === vaultId) return true;
      if (suggestionsIds.includes(d.documentDefId)) return true;
      if (parentCategory && d.documentDefId.startsWith(`dynamic-${parentCategory}-`)) return true;
      return false;
    });
  } else {
    filtered = uploadedDocuments.filter((d) => d.documentDefId === vaultId);
  }

  const seen = new Set<string>();
  return filtered.filter((d) => {
    const key = d.storagePath || d.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function DocListSection({
  groups,
  docsStatus,
  uploadedDocuments,
  isDeletingIds,
  isReloadingDocs,
  getVaultId,
  findVaultDoc,
  onItemClick,
  onPreview,
  onDelete,
  progressLabel = "reviewed",
  showTags = false,
}: DocListSectionProps) {
  const totalItems = groups.reduce((acc, g) => acc + g.items.length, 0);
  const reviewedCount = Object.values(docsStatus).filter((s) => s === "reviewed").length;

  const [previewState, setPreviewState] = useState<{
    isOpen: boolean;
    uploadedDoc: any | null;
    docDef: any | null;
    allUploadedDocs?: any[];
  }>({
    isOpen: false,
    uploadedDoc: null,
    docDef: null,
    allUploadedDocs: [],
  });

  return (
    <div className="flex flex-col">
      {/* Progress bar */}
      <div className="flex items-center gap-[10px] sm:gap-[12px] mb-[20px] sm:mb-[24px]">
        <div className="flex-1 h-[5px] bg-muted rounded-[10px] overflow-hidden">
          <div
            className="h-full bg-linear-to-r from-primary to-primary/70 rounded-[10px] transition-all duration-500"
            style={{
              width: totalItems > 0 ? `${Math.round((reviewedCount / totalItems) * 100)}%` : "0%",
            }}
          />
        </div>
        <div className="text-[11px] sm:text-[12px] font-medium text-muted-foreground whitespace-nowrap shrink-0">
          {reviewedCount} of {totalItems} {progressLabel}
        </div>
      </div>

      {/* Groups */}
      <div className="flex flex-col gap-[24px] sm:gap-[32px]">
        {groups.map((group) => (
          <div key={group.id} className="flex flex-col">
            {/* Group header */}
            <div className="flex items-center gap-[6px] sm:gap-[10px] mb-[12px] sm:mb-[14px]">
              <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                {group.label}
              </span>
              <span
                className={`text-[9px] sm:text-[10px] font-semibold px-[7px] sm:px-[9px] py-[2px] sm:py-[3px] rounded-full uppercase tracking-[0.06em] border whitespace-nowrap shrink-0 ${
                  group.badge === "req" || group.badge === "Required"
                    ? "bg-destructive/10 text-destructive border-destructive/30"
                    : group.badge === "cond" ||
                        group.badge === "Required if applicable" ||
                        group.badge === "Required if Applicable"
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                      : "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]"
                }`}
              >
                {group.badge === "req"
                  ? "Required"
                  : group.badge === "cond" ||
                      group.badge === "Required if applicable" ||
                      group.badge === "Required if Applicable"
                    ? "If Applicable"
                    : group.badge}
              </span>
              <div className="flex-1 h-px bg-border min-w-[12px]" />
            </div>

            {/* Items */}
            <div className="flex flex-col gap-[9px] sm:gap-[10px]">
              {group.items.map((item) => {
                const st = docsStatus[item.id] || "not-started";
                const vaultId = getVaultId(item);
                const uploadedDoc = findVaultDoc
                  ? findVaultDoc(item, uploadedDocuments)
                  : uploadedDocuments.find((ud) => ud.documentDefId === vaultId);
                const isUploadedInVault = !!uploadedDoc;
                const isDeleting = uploadedDoc ? isDeletingIds.includes(uploadedDoc.id) : false;

                const displayStatus = isUploadedInVault
                  ? "Uploaded"
                  : isReloadingDocs
                    ? "Checking..."
                    : st === "reviewed"
                      ? "✓ Reviewed"
                      : st === "in-progress"
                        ? "In progress"
                        : "Open guide";

                const statusClasses = isUploadedInVault
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 font-bold shadow-sm"
                  : isReloadingDocs
                    ? "bg-muted/30 text-muted-foreground border-muted-foreground/20 animate-pulse"
                    : st === "reviewed"
                      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                      : st === "in-progress"
                        ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
                        : "bg-card text-muted-foreground border-border hover:border-primary hover:text-primary";

                const rowClasses = `bg-card border-[1.5px] rounded-[14px] sm:rounded-[16px] p-[14px] sm:p-[18px_20px] flex flex-col sm:flex-row items-start sm:items-center gap-[12px] sm:gap-[16px] cursor-pointer transition-all hover:border-primary hover:shadow-md hover:-translate-y-px active:translate-y-0 text-left w-full ${
                  st === "reviewed"
                    ? "border-emerald-500/30 bg-emerald-500/10"
                    : st === "in-progress"
                      ? "border-amber-500/30 bg-amber-500/10"
                      : "border-border"
                }`;

                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onItemClick(item)}
                    className={`bg-card border-[1.5px] rounded-[14px] sm:rounded-[16px] p-[14px] sm:p-[18px_20px] flex flex-col sm:flex-row items-stretch sm:items-center gap-[10px] sm:gap-[16px] cursor-pointer transition-all hover:border-primary hover:shadow-md hover:-translate-y-px active:translate-y-0 text-left w-full ${
                      st === "reviewed"
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : st === "in-progress"
                          ? "border-amber-500/30 bg-amber-500/10"
                          : "border-border"
                    }`}
                  >
                    {/* MOBILE ONLY (< sm): Header Row with Icon + Title + Dropdown */}
                    <div className="flex sm:hidden items-start justify-between gap-2.5 w-full">
                      <div className="flex items-start gap-2.5 flex-1 min-w-0">
                        {/* Icon */}
                        <div
                          className={`w-[36px] h-[36px] rounded-[10px] border flex items-center justify-center shrink-0 text-[16px] transition-colors ${
                            st === "reviewed"
                              ? "bg-emerald-500/10 border-emerald-500/30"
                              : "bg-[var(--rv-ch3-chip-bg)] border-[var(--rv-ch3-chip-border)]"
                          }`}
                        >
                          <div className="text-primary/70">
                            {getStepIcon(item.icon || "") || getStepIcon("file-text")}
                          </div>
                        </div>

                        {/* Title */}
                        <div className="text-[14px] font-semibold text-foreground leading-[1.3] break-words pt-1">
                          {item.title}
                        </div>
                      </div>

                      {/* Dropdown Menu on Mobile top-right */}
                      {uploadedDoc && !isDeleting && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              onClick={(e) => e.stopPropagation()}
                              className="h-8 w-8 rounded-full hover:bg-muted flex items-center justify-center transition-colors text-muted-foreground hover:text-foreground border border-transparent hover:border-muted-foreground/20 shrink-0"
                            >
                              <MoreVertical size={18} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            side="top"
                            align="end"
                            className="w-[140px] rounded-xl shadow-xl border-muted/20"
                          >
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                const defId = getVaultId(item);
                                let docDef = ALL_DOCUMENTS.find((d) => d.id === defId);
                                if (!docDef) {
                                  docDef = {
                                    id: defId || item.id,
                                    name: item.title || "Document",
                                    description: item.sub || "",
                                  } as any;
                                }
                                const related = findRelatedDocs(item, getVaultId, uploadedDocuments);
                                setPreviewState({
                                  isOpen: true,
                                  uploadedDoc,
                                  docDef,
                                  allUploadedDocs: related,
                                });
                              }}
                              className="flex items-center gap-2 cursor-pointer font-medium text-[13px] py-2.5"
                            >
                              <Eye size={16} className="text-primary" />
                              Preview
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                onDelete(uploadedDoc.id, item.title);
                              }}
                              className="flex items-center gap-2 cursor-pointer font-medium text-[13px] py-2.5 text-red-600 focus:text-red-700 focus:bg-red-50"
                            >
                              <Trash2 size={16} />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>

                    {/* DESKTOP ONLY (>= sm): Icon */}
                    <div
                      className={`hidden sm:flex w-[40px] h-[40px] rounded-[10px] border items-center justify-center shrink-0 text-[17px] transition-colors ${
                        st === "reviewed"
                          ? "bg-emerald-500/10 border-emerald-500/30"
                          : "bg-[var(--rv-ch3-chip-bg)] border-[var(--rv-ch3-chip-border)]"
                      }`}
                    >
                      <div className="text-primary/70">
                        {getStepIcon(item.icon || "") || getStepIcon("file-text")}
                      </div>
                    </div>

                    {/* Content (Middle on Desktop, Subtitle + Footer on Mobile) */}
                    <div className="flex-1 min-w-0 w-full flex flex-col">
                      {/* Title (Desktop only) */}
                      <div className="hidden sm:block text-[15px] font-semibold text-foreground mb-[4px] leading-[1.3] break-words">
                        {item.title}
                      </div>

                      {/* Subtitle (Mobile & Desktop) */}
                      {item.sub && (
                        <div className="text-[12px] sm:text-[13px] text-muted-foreground leading-[1.4] break-words">
                          {item.sub}
                        </div>
                      )}

                      {/* Footer Row on Mobile: Tags on left + Status Badge on right */}
                      <div className="flex sm:hidden items-center justify-between gap-2 mt-2 pt-1 border-t border-border/60 w-full">
                        {/* Tags */}
                        <div className="flex gap-[6px] flex-wrap flex-1 min-w-0">
                          {showTags &&
                            item.tags &&
                            item.tags.length > 0 &&
                            item.tags.map((t: any, tagIdx: number) => {
                              if (typeof t === "object" && t !== null) {
                                const label = t.label;
                                let cls = "bg-muted/50 text-muted-foreground border-border";
                                if (t.cls === "tag-pet" || t.cls === "pet") {
                                  cls = "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]";
                                } else if (t.cls === "tag-js" || t.cls === "js") {
                                  cls = "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)] border-[var(--rv-ch1-chip-border)]";
                                } else if (
                                  t.cls === "tag-hm" ||
                                  t.cls === "hm" ||
                                  t.cls === "bene" ||
                                  t.cls === "tag-res"
                                ) {
                                  cls = "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
                                } else if (
                                  t.cls === "tag-tax" ||
                                  t.cls === "tax" ||
                                  t.cls === "tag-gov"
                                ) {
                                  cls = "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/30";
                                } else if (
                                  t.cls === "tag-cur" ||
                                  t.cls === "cur" ||
                                  t.cls === "tag-id"
                                ) {
                                  cls = "bg-muted/60 text-muted-foreground border-border";
                                } else if (t.cls) {
                                  cls = t.cls;
                                }
                                return (
                                  <span
                                    key={typeof t === "string" ? t : (t.label || "") + "-" + tagIdx}
                                    className={`text-[10px] font-semibold px-[8px] py-[2px] rounded-full border tracking-[0.04em] ${cls}`}
                                  >
                                    {label}
                                  </span>
                                );
                              }
                              const tag = TAG_MAP[t];
                              if (!tag) return null;
                              return (
                                <span
                                  key={t}
                                  className={`text-[10px] font-semibold px-[8px] py-[2px] rounded-full border tracking-[0.04em] ${tag.cls}`}
                                >
                                  {tag.label}
                                </span>
                              );
                            })}
                        </div>

                        {/* Status Badge on Mobile */}
                        <div className="shrink-0">
                          {isReloadingDocs && !uploadedDoc ? (
                            <div className="flex items-center gap-1.5 px-[9px] py-[4px] text-[11px] text-muted-foreground font-medium animate-pulse">
                              <div className="h-3 w-3 rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground animate-spin" />
                              Checking...
                            </div>
                          ) : isDeleting ? (
                            <div className="flex items-center gap-1.5 px-[9px] py-[4px] text-[11px] text-red-500 font-medium animate-pulse">
                              <div className="h-3 w-3 rounded-full border-2 border-red-500/30 border-t-red-500 animate-spin" />
                              Deleting...
                            </div>
                          ) : (
                            <div
                              className={`px-[9px] py-[4px] rounded-full border text-[11px] font-medium tracking-normal transition-all ${statusClasses}`}
                            >
                              {displayStatus}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Desktop Tags */}
                      {showTags && item.tags && item.tags.length > 0 && (
                        <div className="hidden sm:flex gap-[6px] mt-[7px] flex-wrap">
                          {item.tags.map((t: any, tagIdx: number) => {
                            if (typeof t === "object" && t !== null) {
                              const label = t.label;
                              let cls = "bg-muted/50 text-muted-foreground border-border";
                              if (t.cls === "tag-pet" || t.cls === "pet") {
                                cls = "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]";
                              } else if (t.cls === "tag-js" || t.cls === "js") {
                                cls = "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)] border-[var(--rv-ch1-chip-border)]";
                              } else if (
                                t.cls === "tag-hm" ||
                                t.cls === "hm" ||
                                t.cls === "bene" ||
                                t.cls === "tag-res"
                              ) {
                                cls = "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30";
                              } else if (
                                t.cls === "tag-tax" ||
                                t.cls === "tax" ||
                                t.cls === "tag-gov"
                              ) {
                                cls = "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/30";
                              } else if (
                                t.cls === "tag-cur" ||
                                t.cls === "cur" ||
                                t.cls === "tag-id"
                              ) {
                                cls = "bg-muted/60 text-muted-foreground border-border";
                              } else if (t.cls) {
                                cls = t.cls;
                              }
                              return (
                                <span
                                  key={typeof t === "string" ? t : (t.label || "") + "-" + tagIdx}
                                  className={`text-[11px] font-semibold px-[9px] py-[3px] rounded-full border tracking-[0.04em] ${cls}`}
                                >
                                  {label}
                                </span>
                              );
                            }
                            const tag = TAG_MAP[t];
                            if (!tag) return null;
                            return (
                              <span
                                key={t}
                                className={`text-[11px] font-semibold px-[9px] py-[3px] rounded-full border tracking-[0.04em] ${tag.cls}`}
                              >
                                {tag.label}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Desktop Right (Status badge + dropdown) */}
                    <div className="hidden sm:flex shrink-0 items-center gap-2">
                      {isReloadingDocs && !uploadedDoc ? (
                        <div className="flex items-center gap-1.5 px-[11px] py-[5px] text-[12px] text-muted-foreground font-medium animate-pulse">
                          <div className="h-3 w-3 rounded-full border-2 border-muted-foreground/30 border-t-muted-foreground animate-spin" />
                          Checking...
                        </div>
                      ) : isDeleting ? (
                        <div className="flex items-center gap-1.5 px-[11px] py-[5px] text-[12px] text-red-500 font-medium animate-pulse">
                          <div className="h-3 w-3 rounded-full border-2 border-red-500/30 border-t-red-500 animate-spin" />
                          Deleting...
                        </div>
                      ) : (
                        <div
                          className={`px-[11px] py-[5px] rounded-full border text-[12px] font-medium tracking-normal transition-all ${statusClasses}`}
                        >
                          {displayStatus}
                        </div>
                      )}

                      {uploadedDoc && !isDeleting && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              onClick={(e) => e.stopPropagation()}
                              className="h-8 w-8 rounded-full hover:bg-muted flex items-center justify-center transition-colors text-muted-foreground hover:text-foreground border border-transparent hover:border-muted-foreground/20"
                            >
                              <MoreVertical size={18} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            side="top"
                            align="end"
                            className="w-[140px] rounded-xl shadow-xl border-muted/20"
                          >
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                const defId = getVaultId(item);
                                let docDef = ALL_DOCUMENTS.find((d) => d.id === defId);
                                if (!docDef) {
                                  docDef = {
                                    id: defId || item.id,
                                    name: item.title || "Document",
                                    description: item.sub || "",
                                  } as any;
                                }
                                const related = findRelatedDocs(item, getVaultId, uploadedDocuments);
                                setPreviewState({
                                  isOpen: true,
                                  uploadedDoc,
                                  docDef,
                                  allUploadedDocs: related,
                                });
                              }}
                              className="flex items-center gap-2 cursor-pointer font-medium text-[13px] py-2.5"
                            >
                              <Eye size={16} className="text-primary" />
                              Preview
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                onDelete(uploadedDoc.id, item.title);
                              }}
                              className="flex items-center gap-2 cursor-pointer font-medium text-[13px] py-2.5 text-red-600 focus:text-red-700 focus:bg-red-50"
                            >
                              <Trash2 size={16} />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {previewState.isOpen && previewState.uploadedDoc && previewState.docDef && (
        <DocumentPreviewModal
          open={previewState.isOpen}
          onClose={() => setPreviewState({ ...previewState, isOpen: false })}
          documentDef={previewState.docDef}
          uploadedDoc={previewState.uploadedDoc}
          allUploadedDocs={previewState.allUploadedDocs}
        />
      )}
    </div>
  );
}
