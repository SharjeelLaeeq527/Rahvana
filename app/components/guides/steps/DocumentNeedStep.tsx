import { useState } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  Edit3,
  RefreshCw,
  User,
  Users,
  AlertCircle,
  FilePlus2,
  FileEdit,
  Smartphone,
  Building2,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Baby,
  Smile,
  GraduationCap,
  Briefcase,
  Hospital,
  Home,
  Globe,
  Heart,
} from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import { SafeHtml } from "../../shared/SafeHTML";

const ICONS: Record<string, React.ElementType> = {
  new_certificate: FileText,
  correction_needed: Edit3,
  replacement: RefreshCw,
  new_passport: FileText,
  renewal: Edit3,
  lost_damaged: RefreshCw,
  adult: Users,
  special: User,
  new: FilePlus2,
  correction: FileEdit,
  online: Smartphone,
  inperson: Building2,
  "0-3": Baby,
  "3-10": Smile,
  "10-18": GraduationCap,
  "18+": Briefcase,
  hospital: Hospital,
  home: Home,
  overseas: Globe,
  adoption: Heart,
};

const GRADIENT_STYLES: Record<
  string,
  { bg: string; border: string; iconBg: string; iconColor?: string }
> = {
  green: {
    bg: "bg-linear-to-br from-success-soft to-brand-soft",
    border: "border-primary/30",
    iconBg: "bg-brand-soft",
    iconColor: "text-brand-text",
  },
  orange: {
    bg: "bg-warning-soft",
    border: "border-warning/30",
    iconBg: "bg-warning-soft",
    iconColor: "text-warning",
  },
  blue: {
    bg: "bg-info-soft",
    border: "border-info/30",
    iconBg: "bg-info-soft",
    iconColor: "text-info",
  },
  purple: {
    bg: "bg-[var(--rv-purple-bg)]",
    border: "border-[var(--rv-purple)]/30",
    iconBg: "bg-[var(--rv-purple-bg)]",
    iconColor: "text-[var(--rv-purple)]",
  },
  rose: {
    bg: "bg-[var(--rv-rose-bg)]",
    border: "border-[var(--rv-rose)]/30",
    iconBg: "bg-[var(--rv-rose-bg)]",
    iconColor: "text-[var(--rv-rose)]",
  },
};

export interface DocumentNeedOption {
  id: string;
  title: string;
  description: string;
  color: string;
  icon?: string;
  iconColor?: string;
  badge?: string;
  features?: string[];
}

export interface DocumentNeedQuestion {
  id: string;
  title: string;
  description?: string;
  options: DocumentNeedOption[];
  note?: string;
}

export interface DocumentNeedData {
  title?: string;
  description?: string;
  options?: DocumentNeedOption[];
  questions?: DocumentNeedQuestion[];
}

export interface DocumentNeedStepProps {
  selected: string | Record<string, string> | null;
  onSelect: (id: string, questionId?: string) => void;
  data?: DocumentNeedData;
  onNext?: () => void;
}

const DocumentNeedStep = ({ selected, onSelect, data, onNext }: DocumentNeedStepProps) => {
  const { t, tRaw } = useLanguage();
  const [internalStep, setInternalStep] = useState(1);

  const title = data?.title || t("wizard.documentNeed.title") || "Application Setup";
  const description = data?.description || t("wizard.documentNeed.description") || "";
  const options = data?.options || [];
  const questions = data?.questions || [];

  // Multiple Questions Mode
  if (questions.length > 0) {
    const handleOptionSelect = (qIndex: number, qId: string, optId: string) => {
      onSelect(optId, qId);
    };

    const handleBack = () => {
      if (internalStep > 1) {
        setInternalStep(internalStep - 1);
      }
    };

    return (
      <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 pb-2">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-strong mb-3 tracking-tight font-urdu-body">
            {title}
          </h2>
          {description && (
            <p className="text-subtle text-lg max-w-xl font-urdu-body">{description}</p>
          )}
        </div>

        <div className="space-y-8 relative before:absolute before:inset-0 before:ml-[23px] md:before:ml-[27px] before:-translate-x-px md:before:translate-x-0 before:h-full before:w-0.5 before:bg-linear-to-b before:from-transparent">
          {questions.map((q, index) => {
            const stepNumber = index + 1;
            const isActive = internalStep === stepNumber;
            const isCompleted = internalStep > stepNumber;

            return (
              <div
                key={q.id}
                className={`relative transition-all duration-500 ${
                  isActive
                    ? "opacity-100 translate-y-0"
                    : "opacity-0 translate-y-4 pointer-events-none hidden"
                }`}
              >
                <h3 className="text-xl font-bold text-strong mb-4 font-urdu-body">{q.title}</h3>
                {q.description && (
                  <p className="text-sm text-subtle mb-4 font-urdu-body">{q.description}</p>
                )}

                <div
                  className={`grid gap-4 ${
                    q.options.length === 2 || q.options.length === 4
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                  }`}
                >
                  {q.options.map((option) => {
                    const Icon = ICONS[option.icon || option.id] || FileText;

                    const isOptSelected =
                      typeof selected === "object" && selected !== null
                        ? selected[q.id] === option.id
                        : false;

                    const bgClass = option.color?.includes("from-")
                      ? `bg-linear-to-br ${option.color}`
                      : GRADIENT_STYLES[option.color]?.bg || "bg-surface-sunken";

                    // Support specialized layouts from Step1 Application Methods if features array exists
                    if (option.features && option.features.length > 0) {
                      return (
                        <button
                          key={option.id}
                          onClick={() => handleOptionSelect(index, q.id, option.id)}
                          className={`group relative w-full text-left rounded-xl border-2 transition-all duration-300 overflow-hidden ${
                            isOptSelected
                              ? "border-primary shadow-md ring-2 ring-primary/10 scale-[1.02]"
                              : "border-line hover:border-line-strong shadow-sm hover:shadow-md"
                          }`}
                        >
                          {option.badge && (
                            <div className="absolute top-3 right-3 bg-white/20 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-bold text-white z-10 border border-white/30">
                              {option.badge}
                            </div>
                          )}

                          <div className={`p-5 h-full ${bgClass} text-white relative z-0`}>
                            <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>
                            <div className="flex items-center justify-between mb-4 w-full">
                              <Icon className="w-8 h-8 text-white/90 shrink-0" />
                              {isOptSelected && (
                                <CheckCircle2 className="w-6 h-6 text-white shrink-0" />
                              )}
                            </div>
                            <h3 className="text-lg font-bold mb-1 tracking-tight w-full wrap-break-words font-urdu-body">
                              {option.title}
                            </h3>
                            <p className="text-white/80 leading-snug text-xs mb-4 w-full wrap-break-words font-urdu-body">
                              {option.description}
                            </p>
                            <ul className="space-y-1">
                              {option.features.map((feature, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-center gap-2 text-xs text-white/90 font-medium font-urdu-body"
                                >
                                  <div className="w-1 h-1 rounded-full bg-surface-raised/80"></div>
                                  {feature}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </button>
                      );
                    }

                    // Standard Step1 layout for multi-question UI
                    const iconColor =
                      option.iconColor ||
                      GRADIENT_STYLES[option.color]?.iconColor ||
                      "text-primary";

                    return (
                      <button
                        key={option.id}
                        onClick={() => handleOptionSelect(index, q.id, option.id)}
                        className={`group flex flex-col w-full items-start text-left p-4 rounded-xl border-2 transition-all duration-200 ${bgClass} ${
                          isOptSelected
                            ? "border-primary shadow-md ring-2 ring-primary/20 scale-[1.02]"
                            : "border-transparent opacity-90 hover:opacity-100 hover:shadow-md"
                        }`}
                      >
                        <div className="w-10 h-10 shrink-0 rounded-lg bg-surface-raised/60 flex items-center justify-center shadow-sm backdrop-blur-sm mb-3">
                          <Icon className={`w-5 h-5 ${iconColor}`} />
                        </div>
                        <div className="w-full min-w-0">
                          <h4 className="font-bold text-strong leading-tight mb-1 wrap-break-words font-urdu-body">
                            {option.title}
                          </h4>
                          <p className="text-subtle leading-relaxed text-xs font-medium wrap-break-words font-urdu-body">
                            {option.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {q.note && internalStep === stepNumber && (
                  <div className="mt-4 p-3 bg-surface-sunken rounded-lg border border-line flex gap-3 text-subtle text-xs shadow-sm">
                    <AlertCircle className="w-4 h-4 text-faint shrink-0" />
                    <SafeHtml as="p" className="font-urdu-body" html={q.note} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {questions.length > 1 && (
          <div className="mt-10 flex justify-between items-center">
            <button
              onClick={handleBack}
              className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-line-strong bg-surface-raised text-default font-semibold text-sm cursor-pointer transition-colors ${
                internalStep <= 1 ? "invisible" : ""
              }`}
              disabled={internalStep <= 1}
            >
              <ArrowLeft className="w-4 h-4" />
              {t("wizard.common.back")}
            </button>

            {(() => {
              const currentQ = questions[internalStep - 1];
              const isAnswered =
                typeof selected === "object" && selected !== null && !!selected[currentQ.id];

              return (
                <button
                  onClick={() => {
                    if (internalStep < questions.length) {
                      setInternalStep(internalStep + 1);
                    } else if (onNext) {
                      onNext();
                    }
                  }}
                  disabled={!isAnswered}
                  className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors ${
                    isAnswered
                      ? "bg-linear-to-br from-rahvana-primary to-rahvana-primary-light text-white shadow-md hover:scale-[1.03] cursor-pointer"
                      : "bg-line text-faint cursor-not-allowed"
                  }`}
                >
                  {t("wizard.common.continue")} <ArrowRight className="w-4 h-4" />
                </button>
              );
            })()}
          </div>
        )}
      </div>
    );
  }

  // Legacy Single Question Mode
  return (
    <div>
      <h2
        className="text-[1.75rem] font-extrabold text-strong
                     mb-1 font-['Plus_Jakarta_Sans','Inter',system-ui,sans-serif] font-urdu-body"
      >
        {title}
      </h2>

      <p
        className="text-[0.95rem] text-subtle
                    mb-5 leading-normal font-urdu-body"
      >
        {description}
      </p>

      <div
        className={`grid gap-4 ${
          options.length === 4
            ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
            : options.length % 3 === 0
              ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
              : "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
        }`}
      >
        {options.map((option, i) => {
          const Icon = ICONS[option.icon || option.id] || FileText;
          const styles = GRADIENT_STYLES[option.color] || GRADIENT_STYLES.green;
          const isSelected = selected === option.id;
          const isThreeCols = options.length % 3 === 0;

          const activeBorder = "border-primary";
          const activeBg = "bg-linear-to-br from-brand-soft to-primary/15";
          const activeShadow = "ring-3 ring-primary/15";

          return (
            <motion.button
              key={option.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              whileHover={{
                y: -4,
                boxShadow: "0 12px 32px -8px hsla(0,0%,0%,0.12)",
              }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelect(option.id)}
              className={`
                p-5 ${isThreeCols ? "md:p-4" : ""} rounded-2xl text-left flex flex-col gap-2
                border-2 transition-all duration-200
                ${
                  isSelected
                    ? `${activeBorder} ${activeBg} ${activeShadow}`
                    : `${styles.border} ${styles.bg} shadow-[0_2px_8px_hsla(0,0%,0%,0.04)]`
                }
              `}
            >
              {/* Icon and Title Row */}
              <div className={`flex items-center ${isThreeCols ? "gap-3 md:gap-2" : "gap-3"}`}>
                <div
                  className={`rounded-[10px] flex items-center justify-center flex-shrink-0
                    ${isThreeCols ? "w-10 h-10 md:w-8 md:h-8" : "w-10 h-10"}
                    ${isSelected ? "bg-brand-soft" : styles.iconBg}`}
                >
                  <Icon
                    className={`
                      ${isThreeCols ? "w-5 h-5 md:w-4 md:h-4" : "w-5 h-5"}
                      ${isSelected ? "text-brand-text" : "text-default"}`}
                  />
                </div>
                <h3
                  className={`font-bold text-strong
                              font-['Plus_Jakarta_Sans','Inter',system-ui,sans-serif] font-urdu-body
                              ${isThreeCols ? "text-[0.95rem] md:text-sm" : "text-[0.95rem]"}`}
                >
                  {option.title}
                </h3>
              </div>

              {/* Description */}
              <p
                className="text-[0.8rem]
                             text-subtle
                             leading-[1.3] font-urdu-body"
              >
                {option.description}
              </p>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};

export default DocumentNeedStep;
