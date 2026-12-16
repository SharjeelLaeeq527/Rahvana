// components/ReceiptFormatChip.tsx
//
// Inline validator chip for USCIS receipt numbers (I-797C format).
//
// Behavior:
//   - Empty input             → no chip
//   - Less than 13 chars      → neutral "keep typing" hint (no error)
//   - 13 chars, valid + known → green chip with service-center name
//   - 13 chars, valid format,
//     unknown prefix          → amber chip with note
//   - 13 chars, invalid       → red chip with format guidance
//
// Validation logic lives in lib/case-strength/validators.ts.

import React from "react";
import { CheckCircle2, AlertCircle, AlertTriangle, Pencil } from "lucide-react";
import { validateReceiptNumber } from "@/lib/case-strength";

interface ReceiptFormatChipProps {
  value: string;
  className?: string;
}

const FULL_LENGTH = 13;

export function ReceiptFormatChip({ value, className }: ReceiptFormatChipProps) {
  const trimmed = (value ?? "").trim();
  if (!trimmed) return null;

  // While the user is still typing — don't flash a red error mid-input.
  if (trimmed.length < FULL_LENGTH) {
    return (
      <div
        className={
          "mt-1 inline-flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-[12px] leading-snug bg-[#f8fafc] dark:bg-muted/40 border-[#e2e8f0] dark:border-border text-[#475569] dark:text-muted-foreground " +
          (className ?? "")
        }
        role="status"
        aria-live="polite"
      >
        <Pencil size={13} className="mt-[1px] shrink-0" />
        <span>
          Keep typing, {trimmed.length}/{FULL_LENGTH} characters. Format: 3 letters + 10 digits.
        </span>
      </div>
    );
  }

  // Full-length input — validate
  const result = validateReceiptNumber(trimmed);

  let toneCls = "bg-[#fef2f2] dark:bg-rose-950/35 border-[#fecaca] dark:border-rose-900/50 text-[#991b1b] dark:text-rose-200";
  let Icon = AlertCircle;
  let text = result.message ?? "Invalid format";

  if (result.valid && result.service_center) {
    toneCls = "bg-[#ecfdf5] dark:bg-emerald-950/35 border-[#a7f3d0] dark:border-emerald-800/50 text-[#065f46] dark:text-emerald-200";
    Icon = CheckCircle2;
    text = `Format OK · ${result.service_center}`;
  } else if (result.valid && !result.service_center) {
    toneCls = "bg-[#fffbeb] dark:bg-amber-950/35 border-[#fde68a] dark:border-amber-800/50 text-[#92400e] dark:text-amber-200";
    Icon = AlertTriangle;
    text = result.message ?? "Format OK, but service center prefix is unrecognized.";
  }

  return (
    <div
      className={
        `mt-1 inline-flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-[12px] leading-snug ${toneCls} ` +
        (className ?? "")
      }
      role="status"
      aria-live="polite"
    >
      <Icon size={13} className="mt-[1px] shrink-0" />
      <span>{text}</span>
    </div>
  );
}
