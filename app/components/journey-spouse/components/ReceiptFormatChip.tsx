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
          "mt-1 inline-flex items-start gap-2 rounded-md border border-border bg-muted px-2.5 py-1.5 text-[12px] leading-snug text-muted-foreground " +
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

  let statusClass = "border-destructive/30 bg-destructive/10 text-destructive";
  let Icon = AlertCircle;
  let text = result.message ?? "Invalid format";

  if (result.valid && result.service_center) {
    statusClass =
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    Icon = CheckCircle2;
    text = `Format OK · ${result.service_center}`;
  } else if (result.valid && !result.service_center) {
    statusClass = "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300";
    Icon = AlertTriangle;
    text = result.message ?? "Format OK, but service center prefix is unrecognized.";
  }

  return (
    <div
      className={
        `mt-1 inline-flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-[12px] leading-snug ${statusClass} ` +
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
