"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Field as FormField } from "@/lib/formConfig/types";
import { Check, AlertTriangle, User, UserCheck, Info, AlertCircle } from "lucide-react";
import { ExpandableTooltip } from "@/app/components/shared/ExpandableTooltip";
import { CustomDropdown, type DropdownOption } from "@/app/components/shared/CustomDropdown";
import { US_STATES } from "@/lib/formConfig/constants";
import { UrduKeyboard } from "@/app/components/shared/UrduKeyboard";
import { isFieldCritical, getFieldCandidateScope } from "@/lib/formConfig/candidateScope";
import { getDateBounds, getFieldRule, sanitizeFieldInput, validateFieldValue } from "@/lib/forms/fieldValidation";

/* ==================== Input Components ==================== */

interface ThemedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  theme?: "teal" | "cerulean";
}

const SafeInput = (props: ThemedInputProps) => {
  const { value, className, theme = "teal", ...rest } = props;
  const isCerulean = theme === "cerulean";
  return (
    <input
      {...rest}
      value={value ?? ""}
      className={`w-full px-4 py-3 rounded-lg bg-surface-raised text-strong placeholder:text-faint outline-none transition-all duration-150 ${
        isCerulean
          ? "border-2 border-sky-400 focus:border-sky-600 focus:ring-4 focus:ring-info/20 text-strong font-normal"
          : "border border-rahvana-primary/20 focus:border-rahvana-primary dark:focus:border-brand focus:ring-3 focus:ring-rahvana-primary/20"
      } ${className || ""}`}
    />
  );
};

const DateInput = (props: ThemedInputProps) => {
  const { value, className, theme = "teal", ...rest } = props;
  const isCerulean = theme === "cerulean";
  return (
    <input
      {...rest}
      type="date"
      value={value ?? ""}
      className={`w-full px-4 py-3 rounded-lg bg-surface-raised text-strong outline-none transition-all duration-150 ${
        isCerulean
          ? "border-2 border-sky-400 focus:border-sky-600 focus:ring-4 focus:ring-info/20 text-strong font-normal"
          : "border border-rahvana-primary/20 focus:border-rahvana-primary dark:focus:border-brand focus:ring-3 focus:ring-rahvana-primary/20"
      } ${className || ""}`}
    />
  );
};

interface ThemedTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  theme?: "teal" | "cerulean";
}

const Textarea = (props: ThemedTextareaProps) => {
  const { theme = "teal", className, ...rest } = props;
  const isCerulean = theme === "cerulean";
  return (
    <textarea
      {...rest}
      className={`w-full px-4 py-3 rounded-lg bg-surface-raised text-strong placeholder:text-faint outline-none transition-all duration-150 resize-none ${
        isCerulean
          ? "border-2 border-sky-400 focus:border-sky-600 focus:ring-4 focus:ring-info/20 text-strong font-normal"
          : "border border-rahvana-primary/20 focus:border-rahvana-primary dark:focus:border-brand focus:ring-3 focus:ring-rahvana-primary/20"
      } ${className || ""}`}
    />
  );
};

type RadioOption = { label: string; value: string; pdfKey?: string };

interface RadioGroupProps {
  name: string;
  options: RadioOption[];
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  theme?: "teal" | "cerulean";
}

const RadioGroup = ({ name, options, value, onChange, theme = "teal" }: RadioGroupProps) => {
  const isCerulean = theme === "cerulean";
  const primaryColor = isCerulean ? "#0284c7" : "var(--rahvana-primary)";
  const bgSelected = isCerulean ? "var(--info-soft)" : "var(--rahvana-primary-pale)";
  const textSelected = isCerulean ? "var(--info)" : "var(--brand-text)";
  const borderDefault = isCerulean
    ? "color-mix(in srgb, var(--info) 30%, transparent)"
    : "color-mix(in srgb, var(--rahvana-primary) 20%, transparent)";

  const cols =
    options.length >= 4
      ? "grid-cols-1 md:grid-cols-2"
      : options.length === 3
        ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
        : options.length === 2
          ? "grid-cols-1 md:grid-cols-2"
          : "grid-cols-1";

  return (
    <div className={`grid ${cols} gap-3`}>
      {options.map((opt) => {
        const selected = value === opt.value;
        return (
          <label key={opt.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={selected}
              onChange={onChange}
              className="sr-only peer"
            />
            <motion.div
              whileHover={{ borderColor: primaryColor }}
              whileTap={{ scale: 0.98 }}
              className="p-4 rounded-lg border-2 transition-all duration-150 text-left"
              style={{
                borderColor: selected ? primaryColor : borderDefault,
                backgroundColor: selected ? bgSelected : "var(--surface-raised)",
                boxShadow: selected ? "0 2px 8px rgba(2, 132, 199, 0.12)" : "0 1px 2px rgba(0,0,0,0.04)",
              }}
            >
              <div className="flex items-start gap-3">
                <div
                  className="mt-1 flex items-center justify-center w-5 h-5 rounded-full border-2 shrink-0 transition-all"
                  style={{
                    borderColor: selected ? primaryColor : "var(--line-strong)",
                    backgroundColor: selected ? primaryColor : "transparent",
                  }}
                >
                  {selected && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="w-2.5 h-2.5 rounded-full bg-surface-raised"
                    />
                  )}
                </div>
                <span
                  className="text-sm font-medium leading-snug"
                  style={{ color: selected ? textSelected : "var(--text-strong)" }}
                >
                  {opt.label}
                </span>
              </div>
            </motion.div>
          </label>
        );
      })}
    </div>
  );
};

interface CheckboxCardProps {
  name: string;
  label: string;
  checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  theme?: "teal" | "cerulean";
}

const CheckboxCard = ({ name, label, checked, onChange, theme = "teal" }: CheckboxCardProps) => {
  const isCerulean = theme === "cerulean";
  const primaryColor = isCerulean ? "#0284c7" : "var(--rahvana-primary)";
  const bgSelected = isCerulean ? "var(--info-soft)" : "var(--rahvana-primary-pale)";
  const textSelected = isCerulean ? "var(--info)" : "var(--brand-text)";
  const borderDefault = isCerulean
    ? "color-mix(in srgb, var(--info) 30%, transparent)"
    : "color-mix(in srgb, var(--rahvana-primary) 20%, transparent)";

  return (
    <label className="block cursor-pointer">
      <input type="checkbox" name={name} checked={checked} onChange={onChange} className="sr-only" />
      <motion.div
        whileHover={{ borderColor: primaryColor }}
        whileTap={{ scale: 0.98 }}
        className="p-4 rounded-lg border-2 transition-all duration-150 flex items-center gap-3"
        style={{
          borderColor: checked ? primaryColor : borderDefault,
          backgroundColor: checked ? bgSelected : "var(--surface-raised)",
          boxShadow: checked ? "0 2px 8px rgba(2, 132, 199, 0.12)" : "0 1px 2px rgba(0,0,0,0.04)",
        }}
      >
        <div
          className="flex items-center justify-center w-5 h-5 rounded-md border-2 shrink-0 transition-all"
          style={{
            borderColor: checked ? primaryColor : "var(--line-strong)",
            backgroundColor: checked ? primaryColor : "transparent",
          }}
        >
          {checked && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
        </div>
        <span className="text-sm font-medium" style={{ color: checked ? textSelected : "var(--text-strong)" }}>
          {label}
        </span>
      </motion.div>
    </label>
  );
};

/* ==================== FormStep Component ==================== */

interface FormStepProps {
  stepNumber: number;
  sectionTitle: string;
  fields: FormField[];
  allVisibleFields?: FormField[];
  formData: Record<string, string>;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  currentQuestionIndex?: number;
  navigationDirection?: "next" | "prev";
  progressiveSubQuestionIndices?: Record<string, number>;
  formCode?: string;
  activeCandidate?: any;
  journeyCategory?: string | null;
  /** Show every format error on this card, not only on fields the user has left (set when Next is blocked). */
  showErrors?: boolean;
}

export function FormStep({
  sectionTitle,
  fields,
  formData,
  onInputChange,
  currentQuestionIndex,
  navigationDirection = "next",
  progressiveSubQuestionIndices = {},
  formCode = "i130",
  activeCandidate,
  journeyCategory,
  showErrors = false,
}: FormStepProps) {
  const [isClient, setIsClient] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [activeKeyboardField, setActiveKeyboardField] = useState<string | null>(null);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 bg-line rounded w-1/3" />
        <div className="h-32 bg-line rounded-lg" />
      </div>
    );
  }

  if (!fields.length) {
    return <div className="py-12 text-center text-subtle">No questions in this section.</div>;
  }

  const activeIdx =
    typeof currentQuestionIndex === "number"
      ? Math.min(Math.max(currentQuestionIndex, 0), fields.length - 1)
      : fields.length - 1;

  const activeField = fields[activeIdx];
  const cleanSection = sectionTitle.replace(/^\d+\.\s*/, "");
  const fieldScope = getFieldCandidateScope(formCode, activeField, sectionTitle);
  const isCandidateDistinct = fieldScope === "candidate_distinct";

  // Resolve a human-readable display name — never expose raw labels like "Candidate 1".
  // Priority: activeCandidate.fullName → filled formData name field → humanized label → "Beneficiary"
  const resolveDisplayName = (candidate: any): string => {
    if (!candidate) return "Beneficiary";

    // 1. Profile already has a resolved full name
    if (candidate.fullName) {
      return candidate.fullName.split(" ")[0];
    }

    // 2. Petitioner has already typed the beneficiary's first name into the form
    const firstNameKeys = [
      "pt4_beneficiary_first",
      "beneficiary_first_name",
      "ds260_first_name",
      "applicant_first_name",
      "immigrant_first_name",
    ];
    for (const k of firstNameKeys) {
      const v = formData[k]?.trim();
      if (v) return v;
    }

    // 3. Humanize raw label: "Candidate 1" → "Beneficiary 1", remove parenthesized (Beneficiary)
    if (candidate.label) {
      return candidate.label
        .replace(/\s*\([^)]*\)/g, "")
        .replace(/candidate\s*(\d+)?/i, (_: string, n: string) => (n ? `Beneficiary ${n}` : "Beneficiary"))
        .trim();
    }

    return "Beneficiary";
  };

  // Humanize relation: "spouse" → "Spouse", ignore redundant "beneficiary" / "other"
  const resolveRelationLabel = (relation?: string): string => {
    if (!relation) return "";
    const r = relation.trim().toLowerCase();
    if (r === "beneficiary" || r === "applicant" || r === "immigrant" || r === "other") return "";
    const map: Record<string, string> = {
      spouse: "Spouse",
      wife: "Wife",
      husband: "Husband",
      child: "Child",
      son: "Son",
      daughter: "Daughter",
      mother: "Mother",
      father: "Father",
      parent: "Parent",
      brother: "Brother",
      sister: "Sister",
      sibling: "Sibling",
    };
    return map[r] || relation.charAt(0).toUpperCase() + relation.slice(1);
  };

  const candidateName = resolveDisplayName(activeCandidate);
  const candidateRelationLabel = resolveRelationLabel(activeCandidate?.relation);
  const isFirstCandidate =
    !activeCandidate ||
    activeCandidate?.id === "candidate-1" ||
    !activeCandidate?.id ||
    Boolean(activeCandidate?.label && /candidate\s*1\b|parent\s*1\b|child\s*1\b/i.test(activeCandidate.label));

  const fieldCriticalMeta = isFieldCritical(formCode, activeField, {
    fullName: candidateName,
    relation: candidateRelationLabel || activeCandidate?.relation,
    visaCategory: activeCandidate?.visaCategory,
    isFirstCandidate,
    candidateLabel: activeCandidate?.label,
    sectionTitle,
  });

  // Parse label to separate main question from bracket text (hint)
  const parseLabel = (label: string) => {
    const parts = label.split("\n");
    if (parts.length > 1) {
      return {
        main: parts[0],
        hint: parts.slice(1).join(" ").replace(/[()]/g, "").trim(),
      };
    }
    return { main: label, hint: null };
  };

  const { main: mainQuestion, hint: hintText } = parseLabel(activeField.label);

  const hasSubQuestions = !!(activeField.subQuestions && activeField.subQuestions.length > 0);
  const isInfoField = activeField.type === "hidden" && !hasSubQuestions;
  const infoLines = activeField.type === "hidden"
    ? activeField.label
        .split("\n")
        .slice(1)
        .map((line) => line.trim())
        .filter(Boolean)
    : [];

  const topHint = activeField.hint || hintText;
  const topHelp = activeField.tooltip || activeField.help;

  const renderFindExample = (field: FormField) => (
    <>
      {field.find && (
        <div className="rounded-lg border border-rahvana-primary/20 bg-rahvana-primary-pale/50 px-3 py-2.5 text-sm leading-relaxed text-brand-text">
          <span className="font-semibold">Where to find this: </span>
          {field.find}
        </div>
      )}
      {field.example && (
        <div className="rounded-lg border border-success/30 bg-success-soft px-3 py-2.5 text-sm leading-relaxed text-success">
          <span className="font-semibold">Example: </span>
          {field.example}
        </div>
      )}
    </>
  );

  const renderSubQuestions = (field: FormField) => {
    const hasSubs = field.subQuestions && field.subQuestions.length > 0;

    if (!hasSubs) {
      return renderInput(field);
    }

    const applicableSubQuestions = (field.subQuestions || []).filter(
      (subQ): subQ is FormField => !subQ.condition || subQ.condition(formData)
    );

    const progressiveIndex =
      progressiveSubQuestionIndices[field.key] ?? (field.type === "hidden" ? 0 : -1);
    const visibleSubQuestions = applicableSubQuestions.slice(0, progressiveIndex + 1);
    const shouldRenderParent = field.type !== "hidden";

    return (
      <div className="space-y-4">
        {shouldRenderParent && renderInput(field)}
        {visibleSubQuestions.map((subQ) => (
          <motion.div
            key={subQ.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-2"
          >
            <label className="text-[20px] md:text-[24px] font-semibold leading-[1.35] tracking-[-0.02em] text-strong">
              {subQ.label}
            </label>
            {subQ.hint && <p className="text-sm text-subtle">{subQ.hint}</p>}
            {(subQ.tooltip || subQ.help) && (
              <ExpandableTooltip
                icon="?"
                title="What does this mean?"
                message={(subQ.tooltip || subQ.help) as string}
                defaultOpen={false}
              />
            )}
            {renderFindExample(subQ as FormField)}
            {renderInput(subQ as FormField)}
          </motion.div>
        ))}
      </div>
    );
  };

  // Format errors (exact digit counts, phone, passport, dates). Shown once the user
  // leaves the field, or on the whole card when Next was blocked.
  const fieldError = (field: FormField) =>
    showErrors || touched.has(field.key) ? validateFieldValue(field, formData[field.key]) : null;
  const markTouched = (key: string) =>
    setTouched((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  const renderError = (field: FormField, error: string | null) =>
    error ? (
      <p
        id={`${field.key}-error`}
        role="alert"
        className="mt-2 flex items-start gap-1.5 text-sm text-danger"
      >
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
        <span>{error}</span>
      </p>
    ) : null;

  const renderInput = (field: FormField) => {
    const inputTheme = "teal";

    if (field.type === "date") {
      const error = fieldError(field);
      const dateBounds = getDateBounds(field);
      return (
        <div>
          <DateInput
            id={`field-${field.key}`}
            name={field.key}
            value={formData[field.key] ?? ""}
            min={dateBounds.min}
            max={dateBounds.max}
            onChange={onInputChange}
            onBlur={() => markTouched(field.key)}
            placeholder={field.placeholder}
            theme={inputTheme}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${field.key}-error` : undefined}
            className={error ? "!border-danger" : undefined}
          />
          {renderError(field, error)}
        </div>
      );
    }
    if (field.type === "text") {
      const rule = getFieldRule(field);
      const error = fieldError(field);
      return (
        <div>
          <SafeInput
            id={`field-${field.key}`}
            type="text"
            name={field.key}
            value={formData[field.key] ?? ""}
            onChange={(e) => {
              if (!rule) return onInputChange(e);
              const value = sanitizeFieldInput(field, e.target.value);
              onInputChange({
                target: { name: field.key, value, type: "text" },
              } as React.ChangeEvent<HTMLInputElement>);
            }}
            onBlur={() => markTouched(field.key)}
            onFocus={() => {
              if (field.keyboardType === "urdu") {
                setActiveKeyboardField(field.key);
              }
            }}
            placeholder={field.placeholder}
            maxLength={rule?.maxLength ?? field.maxLength}
            inputMode={rule?.inputMode ?? field.inputMode}
            dir={field.keyboardType === "urdu" ? "rtl" : "ltr"}
            theme={inputTheme}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${field.key}-error` : undefined}
            className={error ? "!border-danger" : undefined}
          />
          {renderError(field, error)}
        </div>
      );
    }
    if (field.type === "radio") {
      let options = (field.options as RadioOption[]) || [];

      // In journey mode for I-130 relationship, restrict options to the specific journey category
      if (formCode === "i130" && field.key === "relationship") {
        const cat = (journeyCategory || activeCandidate?.visaCategory || "").toUpperCase();
        if (cat.includes("IR-5") || cat.includes("IR5")) {
          options = options.filter((o) => o.value === "Parent");
        } else if (
          cat.includes("IR-1") ||
          cat.includes("CR-1") ||
          cat.includes("IR1") ||
          cat.includes("CR1")
        ) {
          options = options.filter((o) => o.value === "Spouse");
        } else if (cat.includes("IR-2") || cat.includes("IR2")) {
          options = options.filter((o) => o.value === "Child");
        } else if (cat.includes("F-4") || cat.includes("F4")) {
          options = options.filter((o) => o.value === "BrotherSister");
        }
      }

      return (
        <RadioGroup
          name={field.key}
          options={options}
          value={formData[field.key] ?? ""}
          onChange={onInputChange}
          theme={inputTheme}
        />
      );
    }
    if (field.type === "checkbox") {
      if (field.options) {
        const cols =
          field.options.length >= 4
            ? "grid-cols-1 md:grid-cols-2"
            : field.options.length === 3
              ? "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
              : field.options.length === 2
                ? "grid-cols-1 md:grid-cols-2"
                : "grid-cols-1";
        return (
          <div className={`grid ${cols} gap-3`}>
            {field.options.map((opt) => {
              const name = opt.pdfKey || opt.value;
              return (
                <CheckboxCard
                  key={opt.value}
                  name={name}
                  label={opt.label}
                  checked={formData[name] === "Yes"}
                  onChange={onInputChange}
                  theme={inputTheme}
                />
              );
            })}
          </div>
        );
      }
      return (
        <CheckboxCard
          name={field.key}
          label={field.label}
          checked={formData[field.key] === "Yes"}
          onChange={onInputChange}
          theme={inputTheme}
        />
      );
    }
    if (field.type === "textarea") {
      return (
        <Textarea
          name={field.key}
          value={formData[field.key] ?? ""}
          onChange={onInputChange}
          placeholder={field.placeholder}
          rows={4}
          theme={inputTheme}
        />
      );
    }
    if (field.type === "dropdown") {
      let options: DropdownOption[] = [];

      const fieldWithIsState = field as FormField & { isState?: boolean };
      if (fieldWithIsState.isState) {
        options = US_STATES as DropdownOption[];
      } else if (field.options) {
        options = field.options.map((opt) => ({
          label: opt.label,
          value: opt.value,
        }));
      }

      return (
        <CustomDropdown
          value={formData[field.key] ?? ""}
          onChange={(value: string) => {
            const event = {
              target: {
                name: field.key,
                value: value,
              },
            } as React.ChangeEvent<HTMLInputElement>;
            onInputChange(event);
          }}
          options={options}
          placeholder={field.placeholder || `Select an option`}
          className="w-full [&_button]:border-rahvana-primary/20 [&_button]:focus:border-rahvana-primary dark:[&_button]:focus:border-brand"
        />
      );
    }
    return null;
  };

  return (
    <div className="w-full">
      {/* Header Badge */}
      <div
        className="mb-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg backdrop-blur-md"
        style={{
          background: "color-mix(in srgb, var(--rahvana-primary-pale) 60%, transparent)",
          border: "1px solid rgba(13, 115, 119, 0.2)",
        }}
      >
        <p
          className="text-[10px] font-semibold uppercase tracking-[0.12em]"
          style={{ color: "var(--brand-text)" }}
        >
          {cleanSection}
        </p>
      </div>

      {/* Expandable Tooltip */}
      {topHelp && (
        <ExpandableTooltip
          icon="?"
          title="What does this mean?"
          message={topHelp}
          defaultOpen={false}
        />
      )}

      {/* Main Question Card */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeField.key}
          initial={{
            opacity: 0,
            y: navigationDirection === "next" ? 20 : -20,
          }}
          animate={{ opacity: 1, y: 0 }}
          exit={{
            opacity: 0,
            y: navigationDirection === "next" ? -20 : 20,
          }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-5"
        >
          {/* Subtle Beneficiary Indicator */}
          {isCandidateDistinct && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-rahvana-primary-pale/60 border border-rahvana-primary/20 dark:border-brand/20 text-strong">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-6 w-6 rounded-md bg-rahvana-primary text-white flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-strong">
                    {fieldCriticalMeta.isCritical && fieldCriticalMeta.title
                      ? `${fieldCriticalMeta.title} · For ${candidateName}`
                      : `For ${candidateName} (Beneficiary)`}
                  </p>
                  {fieldCriticalMeta.isCritical && fieldCriticalMeta.reason && (
                    <p className="text-[11px] text-subtle font-normal leading-relaxed">
                      {fieldCriticalMeta.reason}
                    </p>
                  )}
                </div>
              </div>
              {candidateRelationLabel && (
                <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-md bg-surface-raised text-brand-text border border-rahvana-primary/20 dark:border-brand/20">
                  {candidateRelationLabel}
                </span>
              )}
            </div>
          )}

          {/* Question Heading */}
          <div>
            <h2 className="text-[20px] md:text-[24px] font-bold leading-[1.35] tracking-[-0.02em] text-strong mb-1.5">
              {mainQuestion}
            </h2>

            {!isInfoField && topHint && (
              <p className="text-sm text-subtle">{topHint}</p>
            )}
          </div>

          {/* Guidance boxes: where to find this / example */}
          {!isInfoField && (activeField.find || activeField.example) && (
            <div className="space-y-2">{renderFindExample(activeField)}</div>
          )}

          {/* Info Lines */}
          {infoLines.length > 0 && (
            <div className="rounded-xl border border-rahvana-primary/20 bg-rahvana-primary-pale/50 p-4 sm:p-5 space-y-3">
              {infoLines.map((line, i) => {
                if (line.endsWith(":")) {
                  return (
                    <p key={i} className="text-sm sm:text-[15px] font-medium leading-relaxed text-strong">
                      {line}
                    </p>
                  );
                }
                if (/^note\b/i.test(line)) {
                  return (
                    <div key={i} className="mt-1 rounded-lg border border-brand/30 bg-brand-soft px-3 py-2.5 text-sm leading-relaxed text-strong">
                      {line}
                    </div>
                  );
                }
                return (
                  <div key={i} className="flex items-start gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rahvana-primary" />
                    <p className="text-sm sm:text-[15px] leading-relaxed text-default">{line}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Input Fields */}
          {!isInfoField && (
            <div
              className="pt-1"
            >
              {renderSubQuestions(activeField)}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Urdu Virtual Keyboard */}
      <UrduKeyboard
        isOpen={activeKeyboardField !== null}
        onClose={() => setActiveKeyboardField(null)}
        onKeyPress={(char) => {
          if (!activeKeyboardField) return;
          const currentValue = formData[activeKeyboardField] ?? "";
          const newValue = currentValue + char;
          const event = {
            target: {
              name: activeKeyboardField,
              value: newValue,
            },
          } as React.ChangeEvent<HTMLInputElement>;
          onInputChange(event);
        }}
        onBackspace={() => {
          if (!activeKeyboardField) return;
          const currentValue = formData[activeKeyboardField] ?? "";
          if (currentValue.length === 0) return;
          const newValue = currentValue.slice(0, -1);
          const event = {
            target: {
              name: activeKeyboardField,
              value: newValue,
            },
          } as React.ChangeEvent<HTMLInputElement>;
          onInputChange(event);
        }}
      />
    </div>
  );
}
