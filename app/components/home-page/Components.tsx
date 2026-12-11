import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Lock,
  Signpost,
  Sparkles,
  Compass,
  ThumbsUp,
  Lightbulb,
  Mic,
  Layers,
  Calendar,
  Brain,
  LifeBuoy,
  MessageSquare,
  Calculator,
  Clock,
  Camera,
  Files,
  PenTool,
  Wand2,
  Bell,
  User,
  Users,
  ShieldCheck,
  Scale,
  BookOpen,
} from "lucide-react";
import { getFormConfig } from "@/lib/formConfig";
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useMotionValue,
  useTransform,
  animate,
  useSpring,
} from "framer-motion";
import Image from "next/image";
import { FormStep } from "@/app/components/forms/auto-visaform-filling/FormStep";
// import { ProgressBar } from "@/app/components/forms/auto-visaform-filling/ProgressBar";
import {
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
  cloneElement,
  isValidElement,
} from "react";
import Link from "next/link";
import { PlatformChoiceModal } from "@/app/components/shared/PlatformChoiceModal";
import {
  chapters,
  caseFields,
  heroI130PreviewDisplay,
  heroI130PreviewNatural,
  milestones,
} from "@/data/home-page-data";
import ir1Data from "@/data/visa-category/ir-1.json";
import { StepQuestDemo } from "./StepQuestDemo";
import { NAV_DATA } from "@/app/components/layout/navigationData";

import { ir1journeyHref, toolsHref } from "@/lib/constants/routes";

function getToolAccentClass(icon: React.ReactNode) {
  if (!isValidElement(icon)) return "bg-slate-700";

  const className =
    typeof icon.props === "object" && icon.props && "className" in icon.props
      ? String(icon.props.className ?? "")
      : "";

  const toneMatch = className.match(/text-(violet|emerald|amber|rose|cyan)-(\d{2,3})/);

  if (!toneMatch) return "bg-slate-700";

  const toneMap = {
    violet: "bg-violet-600",
    emerald: "bg-emerald-600",
    amber: "bg-amber-600",
    rose: "bg-rose-600",
    cyan: "bg-cyan-600",
  } as const;

  return toneMap[toneMatch[1] as keyof typeof toneMap] ?? "bg-slate-700";
}

export function ProductFrame({
  children,
  view = "Dashboard",
  className = "",
  style,
}: {
  children: React.ReactNode;
  view?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`overflow-hidden rounded-[24px] border-2 border-[var(--hcl-d0e4f7)] bg-[var(--hcb-f4f7fb)] text-[var(--hcf-1c2b3a)] shadow-[0_28px_76px_rgba(22,33,38,0.16),0_8px_24px_rgba(44,58,62,0.12)] ${className}`}
      style={style}
    >
      <div className="flex h-[52px] items-center gap-3 border-b border-white/35 bg-surface-raised/45 px-5 pt-2 backdrop-blur-xl">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--hcf-6b8097)]">
          <LayoutDashboard size={14} strokeWidth={3} />
          Dashboard
          {view !== "Dashboard" && (
            <>
              <ChevronRight size={12} className="opacity-30" strokeWidth={3} />
              <span className="text-[var(--hcf-3a4f63)]">{view}</span>
            </>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="rounded-full border border-[var(--hcl-d0e4f7)] bg-surface-raised px-3 py-1 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--hcf-3a4f63)]">
            IR-1
          </span>
          <span className="hidden rounded-full border border-[var(--hcl-b5e0d0)] bg-[var(--hcb-eaf7f2)] px-3 py-1 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--hcf-1a7a5e)] sm:inline-flex">
            Saved
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}

export function StepStatusIcon({ status, index }: { status: string; index: number }) {
  if (status === "done") {
    return (
      <div className="flex size-7 items-center justify-center rounded-full border-2 border-white/45 bg-surface-raised/20 text-[11px] font-bold text-white">
        <Check size={13} strokeWidth={3} />
      </div>
    );
  }

  if (status === "locked") {
    return (
      <div className="flex size-7 items-center justify-center rounded-full border-2 border-neutral-300 bg-neutral-100 text-neutral-400">
        <Lock size={12} strokeWidth={2.5} />
      </div>
    );
  }

  return (
    <div className="flex size-7 items-center justify-center rounded-full border-2 border-current bg-surface-raised text-[11px] font-bold">
      {index + 1}
    </div>
  );
}

export function StepRow({
  step,
  chapter,
  index,
  active = false,
  isClicking = false,
}: {
  step: readonly [string, string, string, string];
  chapter: (typeof chapters)[number];
  index: number;
  active?: boolean;
  isClicking?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const [, name, description, status] = step;
  const isDone = status === "done";
  const isLocked = status === "locked";
  const isCurrent = status === "current" || active;
  return (
    <motion.div
      className={`relative flex items-center gap-3 rounded-[13px] border-[1.5px] px-4 py-3 shadow-[0_10px_28px_rgba(22,33,38,0.11),0_2px_8px_rgba(44,58,62,0.08)] ${
        isDone
          ? chapter.number === 3
            ? "border-[var(--hcl-31415f)] bg-[linear-gradient(100deg,#051738_0%,#0a234f_58%,color-mix(in srgb, var(--hcb-0b4f3a) 90%, transparent)_76%,#073827_100%)] text-white"
            : chapter.number === 2
              ? "border-[var(--hcl-8b4388)] bg-[linear-gradient(100deg,#520a50_0%,#2f062e_58%,color-mix(in srgb, var(--hcb-0b4f3a) 88%, transparent)_76%,#0b4f3a_100%)] text-white"
              : "border-[var(--hcl-b9bbe2)] bg-[linear-gradient(100deg,#8284bf_0%,#4e518c_58%,color-mix(in srgb, var(--hcb-0b4f3a) 88%, transparent)_76%,#0b4f3a_100%)] text-white"
          : isLocked
            ? "border-neutral-200 bg-neutral-50 text-neutral-400 opacity-80"
            : `bg-surface-raised/95 ${chapter.border} ${chapter.text}`
      } ${isCurrent && !isDone && !isLocked ? "before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full" : ""}`}
      style={
        isCurrent && !isDone && !isLocked
          ? ({ "--tw-before-bg": chapter.color } as React.CSSProperties)
          : undefined
      }
      animate={
        reduceMotion
          ? undefined
          : isClicking
            ? { scale: 0.97, x: 0 }
            : isCurrent
              ? {
                  x: [0, 3, 0],
                  borderColor: [chapter.color, chapter.color, chapter.color],
                }
              : { x: 0 }
      }
      transition={
        isClicking ? { duration: 0.15 } : { duration: 4, repeat: Infinity, ease: "easeInOut" }
      }
    >
      {isCurrent && !isDone && !isLocked && (
        <span
          className="absolute inset-y-1 left-0 w-1.5 rounded-full"
          style={{ background: chapter.color }}
        />
      )}
      <StepStatusIcon status={status} index={index} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-bold leading-[1.3]">{name}</div>
        <div
          className={`mt-0.5 truncate text-[11.5px] font-semibold ${
            isDone ? "text-white/90" : isLocked ? "opacity-60" : "text-[var(--hcf-2c3a3e)]"
          }`}
        >
          {isLocked ? "Upgrade to unlock" : description}
        </div>
      </div>
      {isLocked ? (
        <span className="shrink-0 rounded-full border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-400">
          Upgrade
        </span>
      ) : (
        <ChevronRight className="shrink-0 text-[var(--hcf-b3a6b3)] opacity-35" size={14} strokeWidth={3} />
      )}
    </motion.div>
  );
}

function getHeroSceneIndex(phase: number) {
  if (phase >= 21) return 6;
  if (phase >= 20) return 5;
  if (phase >= 9) return 4;
  if (phase >= 6) return 3;
  if (phase >= 4) return 2;
  if (phase >= 3) return 1;
  return 0;
}

export function RealDashboardScene({
  compact = false,
  onSceneChange,
}: {
  compact?: boolean;
  onSceneChange?: (sceneIndex: number) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const schedule = [
      [0, 0],
      [3000, 1],
      [5600, 2],
      [7600, 3],
      [11600, 4],
      [14600, 5],
      [16400, 6],
      [19800, 7],
      [22400, 8],
      [24100, 9],
      [27000, 10],
      [28500, 11],
      [30500, 12],
      [31500, 13],
      [33000, 14],
      [34500, 15],
      [36500, 16],
      [37500, 17],
      [39000, 18],
      [40500, 19],
      [42500, 20],
      [54500, 21],
      [62500, 0],
    ] as const;

    let timers: number[] = [];
    const run = () => {
      timers.forEach(window.clearTimeout);
      timers = schedule.map(([delay, nextPhase]) =>
        window.setTimeout(() => setPhase(nextPhase), delay)
      );
    };

    run();
    const interval = window.setInterval(run, 64500);

    return () => {
      timers.forEach(window.clearTimeout);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    onSceneChange?.(getHeroSceneIndex(phase));
  }, [onSceneChange, phase]);

  const cursorStates: Record<
    number,
    { opacity: number; left: string; top: string; scale: number }
  > = {
    0: { opacity: 1, left: "112%", top: "10%", scale: 0.96 }, // Initial / Dashboard Idle
    1: { opacity: 1, left: "12%", top: "67%", scale: 1 }, // Hover Chapter 1 in Dashboard Sidebar
    2: { opacity: 1, left: "12%", top: "67%", scale: 1 }, // Click Chapter 1
    3: { opacity: 1, left: "12%", top: "60%", scale: 1 }, // Exit Dashboard View
    4: { opacity: 1, left: "12%", top: "70%", scale: 1 }, // Hover Step 4 (I-130) Card in Chapter View
    5: { opacity: 1, left: "12%", top: "70%", scale: 1 }, // Click Step 4 Card
    6: { opacity: 1, left: "15%", top: "88%", scale: 1 }, // Move to Launch button in Step View
    7: { opacity: 1, left: "25%", top: "95%", scale: 1 }, // Hover Launch I-130 Autoform Button
    8: { opacity: 1, left: "25%", top: "95%", scale: 1 }, // Click Launch Button
    9: { opacity: 1, left: "45.5%", top: "27%", scale: 1 }, // Autoform Panel Intro
    10: { opacity: 1, left: "12%", top: "55%", scale: 1 }, // Move to Family Name Field
    11: { opacity: 1, left: "45.5%", top: "55%", scale: 1 }, // Typing "Khan"
    12: { opacity: 1, left: "88%", top: "78%", scale: 1 }, // Move to Next Button (reveals Given Name)
    13: { opacity: 1, left: "88%", top: "78%", scale: 0.95 }, // Click Next Button
    14: { opacity: 1, left: "12%", top: "70%", scale: 1 }, // Move to Given Name Field
    15: { opacity: 1, left: "45.5%", top: "75.4%", scale: 1 }, // Typing "Amina"
    16: { opacity: 1, left: "88%", top: "90%", scale: 1 }, // Move to Next Button (reveals Middle Name)
    17: { opacity: 1, left: "88%", top: "90%", scale: 0.95 }, // Click Next Button
    18: { opacity: 1, left: "12%", top: "90%", scale: 1 }, // Move to Middle Name Field
    19: { opacity: 1, left: "45.5%", top: "90%", scale: 1 }, // Typing "Noor"
    20: { opacity: 1, left: "12%", top: "51.1%", scale: 1 }, // PDF Preview Scrolling View
    21: { opacity: 1, left: "12%", top: "20.7%", scale: 0.96 }, // Dashboard Complete View (Success State)
  };

  const currentCursor = cursorStates[phase] ?? cursorStates[0];
  const isClicking = phase === 2 || phase === 5 || phase === 8 || phase === 13 || phase === 17;
  const view =
    phase >= 21
      ? "dashboard-complete"
      : phase >= 20
        ? "pdf"
        : phase >= 9
          ? "autoform"
          : phase >= 6
            ? "step"
            : phase >= 3
              ? "chapter"
              : "dashboard";

  return (
    <motion.div
      animate={reduceMotion ? undefined : { y: [0, 0, -4, -4, 0], scale: [1, 1, 1.004, 1.004, 1] }}
      transition={{ duration: 44, repeat: Infinity, ease: "easeInOut" }}
    >
      <ProductFrame
        className={compact ? "h-full w-full min-w-0 backdrop-blur-2xl" : ""}
        style={
          compact
            ? {
                background: "color-mix(in srgb, var(--surface-raised) 22%, transparent)",
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: "1px solid color-mix(in srgb, var(--surface-raised) 55%, transparent)",
                borderRadius: 28,
                boxShadow: "0 30px 90px rgba(15,23,42,0.30), inset 0 1px 0 rgba(255,255,255,0.38)",
              }
            : undefined
        }
      >
        <div className="relative h-full min-h-[470px] overflow-hidden bg-surface-raised/10">
          <motion.div
            className="relative h-full min-h-[470px] overflow-hidden"
            animate={
              reduceMotion
                ? undefined
                : {
                    scale:
                      phase === 1 ||
                      phase === 2 ||
                      phase === 4 ||
                      phase === 5 ||
                      phase === 7 ||
                      phase === 8 ||
                      phase === 10
                        ? 1.012
                        : 1,
                  }
            }
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          >
            <AnimatePresence mode="wait">
              {view === "dashboard" && (
                <motion.div
                  key="dashboard"
                  className="absolute inset-0 p-4 xl:p-5"
                  initial={{ opacity: 0.96, scale: 0.992 }}
                  animate={{
                    opacity: 1,
                    scale: phase === 1 || phase === 2 ? 1.012 : 1,
                  }}
                  exit={{ opacity: 0, scale: 1.01, y: -8 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroDashboardPanel
                    completedI130={false}
                    chapterTargeted={phase === 1 || phase === 2}
                  />
                </motion.div>
              )}
              {view === "chapter" && (
                <motion.div
                  key="chapter"
                  className="absolute inset-0 p-5"
                  initial={{ opacity: 0, scale: 0.986, y: 16 }}
                  animate={{
                    opacity: 1,
                    scale: phase === 4 || phase === 5 ? 1.01 : 1,
                    y: 0,
                  }}
                  exit={{ opacity: 0, scale: 1.01, y: -10 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroChapterOnePanel
                    stepTargeted={phase === 4 || phase === 5}
                    isClicking={phase === 5}
                  />
                </motion.div>
              )}
              {view === "step" && (
                <motion.div
                  key="step"
                  className="absolute inset-0 overflow-hidden bg-surface-raised"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: phase === 7 || phase === 8 ? 1.01 : 1,
                  }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroI130StepPanel
                    launchTargeted={phase === 7 || phase === 8}
                    isClicking={phase === 8}
                  />
                </motion.div>
              )}
              {view === "autoform" && (
                <motion.div
                  key="autoform"
                  className="absolute inset-0 overflow-hidden bg-surface-raised"
                  initial={{ opacity: 0, scale: 0.99 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.01 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroAutoformPanel playPhase={phase} isClicking={isClicking} />
                </motion.div>
              )}
              {view === "pdf" && (
                <motion.div
                  key="pdf"
                  className="absolute inset-0 overflow-hidden bg-surface-raised p-5"
                  initial={{ opacity: 0, scale: 0.985, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroPdfPreviewPanel />
                </motion.div>
              )}
              {view === "dashboard-complete" && (
                <motion.div
                  key="dashboard-complete"
                  className="absolute inset-0 p-4 xl:p-5"
                  initial={{ opacity: 0, scale: 0.992, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                  <HeroDashboardPanel completedI130 />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          <motion.div
            className="pointer-events-none absolute left-0 top-0 z-50 text-white drop-shadow-[0_16px_18px_rgba(5,23,56,0.32)]"
            initial={false}
            animate={currentCursor}
            transition={{
              left: { duration: 2.05, ease: [0.22, 1, 0.36, 1] },
              top: { duration: 2.05, ease: [0.22, 1, 0.36, 1] },
              opacity: { duration: 0.35, ease: "easeOut" },
              scale: {
                duration: isClicking ? 0.22 : 0.5,
                ease: [0.22, 1, 0.36, 1],
              },
            }}
          >
            <svg
              aria-hidden="true"
              className="size-9 overflow-visible"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              style={{
                filter:
                  "drop-shadow(0 2px 0 rgba(255,255,255,0.9)) drop-shadow(0 8px 14px rgba(5,23,56,0.30))",
              }}
            >
              <path
                d="M4.7 3.4V20.7L9.6 15.9L13.2 22L16.1 20.3L12.6 14.4H19.4L4.7 3.4Z"
                fill="white"
                stroke="#07131f"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            </svg>
            <AnimatePresence>
              {isClicking && (
                <motion.span
                  key={`hero-cursor-click-${phase}`}
                  className="absolute left-[-8px] top-[-9px] size-7 rounded-full border-2 border-[var(--hcl-0d7377)]/70 bg-[var(--hcb-0d7377)]/10"
                  initial={{ opacity: 0.82, scale: 0.45 }}
                  animate={{ opacity: 0, scale: 1.45 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55, ease: "easeOut" }}
                />
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </ProductFrame>
    </motion.div>
  );
}

export function HeroDashboardPanel({
  completedI130,
  chapterTargeted = false,
}: {
  completedI130: boolean;
  chapterTargeted?: boolean;
}) {
  const nextStepTitle = completedI130 ? "Fill Form I-130A" : "Fill Form I-130";
  const nextStepBody = completedI130
    ? "Complete the beneficiary spouse information form using Rahvana's guided Autoform Filler."
    : "Use Rahvana's guided Autoform Filler to complete the I-130 Petition for Alien Relative.";

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="space-y-4">
        <section className="relative overflow-hidden rounded-[22px] border-2 border-[var(--hcl-31415f)] bg-[var(--hcb-051738)] p-5 text-white shadow-[0_24px_70px_rgba(5,23,56,0.30),0_8px_28px_rgba(13,115,119,0.16)] outline outline-1 outline-white/20">
          <div className="absolute -right-[50px] -top-[50px] size-[180px] rounded-full bg-[#8284BF24]" />
          <div className="relative z-10">
            <div className="mb-2 text-[10.5px] font-black uppercase tracking-[0.12em] text-white/60">
              Next roadmap step
            </div>
            <h3 className="text-[27px] font-black leading-tight tracking-tight">{nextStepTitle}</h3>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/75">
              {nextStepBody}
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-surface-raised px-4 py-2.5 text-[11px] font-black uppercase tracking-[0.08em] text-[var(--hcf-051738)]">
              Continue step
              <ArrowRight size={14} />
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-3 2xl:grid 2xl:grid-cols-3">
          {chapters.map((chapter, index) => (
            <motion.div
              key={chapter.name}
              className={`relative rounded-[18px] border-2 bg-surface-raised p-4 text-left ${
                index === 0
                  ? `${chapter.border} shadow-[0_16px_42px_rgba(22,33,38,0.15)]`
                  : "border-[var(--hcl-d0e4f7)]"
              }`}
              animate={
                index === 0 && chapterTargeted ? { y: -4, scale: 1.018 } : { y: 0, scale: 1 }
              }
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              {index === 0 && chapterTargeted && (
                <motion.span
                  className="absolute inset-[-5px] rounded-[22px] border border-[var(--hcl-0d7377)]/35"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 0.72, 0] }}
                  transition={{ duration: 0.9, repeat: 1 }}
                />
              )}
              <div
                className={`mb-3 inline-flex rounded-full border px-3 py-1 text-[10.5px] font-black uppercase tracking-[0.08em] ${chapter.tint} ${chapter.border} ${chapter.text}`}
              >
                Chapter {chapter.number}
              </div>
              <p className="text-[13.5px] font-black leading-tight text-[var(--hcf-162126)]">
                {chapter.name}
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                <div
                  className="h-full rounded-full"
                  style={{
                    background: chapter.color,
                    width: `${index === 0 && completedI130 ? 52 : chapter.pct}%`,
                  }}
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-[22px] border-2 border-[var(--hcl-d9e2e1)] bg-surface-raised/95 p-4 shadow-[0_14px_34px_rgba(22,33,38,0.10)]">
          <div className="flex items-center justify-between">
            <h3 className="text-[12.5px] font-black uppercase tracking-[0.1em] text-[var(--hcf-0c1b33)]">
              Case Details
            </h3>
            <ChevronDown size={14} className="text-[var(--hcf-6b8097)]" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {caseFields.map(([label, value]) => (
              <div key={label} className="rounded-xl border border-[var(--hcl-d0e4f7)] bg-[var(--hcb-f4f7fb)] p-3">
                <div className="text-[10.5px] font-black uppercase tracking-[0.1em] text-[var(--hcf-6b8097)]">
                  {label}
                </div>
                <div className="mt-1 text-[12.5px] font-bold text-[var(--hcf-162126)]">{value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[22px] border-2 border-[var(--hcl-d9e2e1)] bg-surface-raised/95 p-4 shadow-[0_14px_34px_rgba(22,33,38,0.10)]">
          <div className="flex items-center justify-between">
            <h3 className="text-[12.5px] font-black uppercase tracking-[0.1em] text-[var(--hcf-0c1b33)]">
              Milestones
            </h3>
            <span className="text-[11px] font-black text-[var(--hcf-0d7377)]">
              {completedI130 ? "4 / 10" : "3 / 10"}
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            {milestones.slice(0, 5).map(([label, done], index) => {
              const isDone = done || (completedI130 && index === 3);
              return (
                <div
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border-b px-2 py-2 shadow-[0_8px_22px_rgba(22,33,38,0.08)] ${
                    isDone
                      ? "border-l-4 border-[var(--hcl-0d7377)]/45 bg-[var(--hcb-e8f5ef)]"
                      : "border-l-4 border-[var(--hcl-d9e2e1)] bg-surface-raised/95"
                  }`}
                >
                  <div
                    className={`flex size-5 items-center justify-center rounded-full border-2 text-[10px] font-bold ${
                      isDone
                        ? "border-[var(--hcl-15744f)] bg-[var(--hcb-15744f)] text-white"
                        : "border-[var(--hcl-d0e4f7)] bg-[var(--hcb-f4f7fb)] text-[var(--hcf-6b8097)]"
                    }`}
                  >
                    {isDone ? <Check size={11} strokeWidth={3} /> : index + 1}
                  </div>
                  <span className="text-[12.5px] font-bold text-[var(--hcf-2c3a3e)]">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroChapterOnePanel({
  stepTargeted = false,
  isClicking = false,
}: {
  stepTargeted?: boolean;
  isClicking?: boolean;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (!stepTargeted) return;

    const container = scrollContainerRef.current;
    const stepEl = stepRefs.current[3]; // Step 4 (index 3)

    if (container && stepEl) {
      const stepTop = stepEl.offsetTop;
      const containerTop = container.offsetTop;

      // Align Step 4 with the cursor's fixed coordinate (320px)
      // We want: stepTop - containerTop - container.scrollTop = 320
      const targetScrollTop = stepTop - containerTop - 280; // 280 to account for step height centering

      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: "smooth",
      });
    }
  }, [stepTargeted]);

  return (
    <div
      ref={scrollContainerRef}
      className="pointer-events-none mx-auto h-full max-w-[680px] overflow-y-auto pt-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <motion.div
        className="ir1-card-primary mb-4 rounded-3xl border-[var(--hcl-b9bbe2)] py-[32px] px-[24px]"
        initial={false}
      >
        <div className="mb-3 flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hcl-b9bbe2)] bg-[var(--hcb-f0f1fb)] px-[13px] py-[4px] text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--hcf-4e518c)]">
            In Progress
          </div>
        </div>
        <h1 className="mb-1 text-[clamp(23px,3vw,30px)] font-black tracking-tight text-[var(--hcf-162126)]">
          USCIS Petition Filing
        </h1>
        <p className="mb-4 text-[14.5px] leading-[1.7] text-[var(--hcf-2c3a3e)]">
          File Form I-130 with USCIS to begin the IR-1 spouse visa process for your Pakistani
          spouse.
        </p>
        <div className="flex items-center gap-2.5">
          <div className="h-[7px] flex-1 overflow-hidden rounded-[13px] bg-[var(--hcb-f0f1fb)]">
            <div
              className="h-full rounded-[13px] bg-[var(--hcb-8284bf)] shadow-[0_2.5px_12px_rgba(36,42,66,0.18)]"
              style={{ width: "41%" }}
            />
          </div>
          <div className="text-[12px] font-bold text-[var(--hcf-4e518c)]">41%</div>
        </div>
      </motion.div>

      <motion.div className="flex flex-col gap-1.5 px-2 pb-20" initial={false}>
        {chapters[0].steps.slice(0, 5).map((chapterStep, index) => {
          const status = index < 3 ? "done" : index === 3 ? "current" : "locked";
          return (
            <motion.div
              key={chapterStep[0]}
              ref={(el) => {
                stepRefs.current[index] = el;
              }}
              animate={index === 3 && stepTargeted ? { scale: 1.015, x: 3 } : { scale: 1, x: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <StepRow
                step={[chapterStep[0], chapterStep[1], chapterStep[2], status] as const}
                chapter={chapters[0]}
                index={index}
                active={index === 3}
                isClicking={index === 3 && isClicking}
              />
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

export function HeroI130StepPanel({
  launchTargeted = false,
  isClicking = false,
}: {
  launchTargeted?: boolean;
  isClicking?: boolean;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!launchTargeted) return;
    const container = scrollContainerRef.current;
    const button = buttonRef.current;
    if (container && button) {
      // Responsive offset: 406 for desktop, reduced for mobile to scroll more
      const isMobile = window.innerWidth < 768;
      const offset = isMobile ? 210 : 406;
      const targetScrollTop = button.offsetTop - container.offsetTop - offset;
      container.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: "smooth",
      });
    }
  }, [launchTargeted]);

  const tool = {
    launch_module: {
      eyebrow: "Autoform Filler · USCIS Form I-130",
      heading: "Guided completion, start to finish",
      features: [
        "Question-by-question guided flow",
        "Plain-language prompts for every field",
        "Built-in review before you finalize",
        "Pakistan-context defaults where relevant",
      ],
      button_label: "Launch I-130 Autoform Filler",
      note: "Opens in a new browser tab, you can return to the roadmap anytime",
    },
  };

  return (
    <div
      ref={scrollContainerRef}
      className="pointer-events-none h-full overflow-y-auto bg-surface-raised [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <motion.div
        className="w-full animate-in fade-in slide-in-from-bottom-6 duration-1000"
        animate={{ y: launchTargeted ? -68 : 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mx-auto flex w-full max-w-[760px] flex-col px-[24px] pb-[80px] pt-8">
          <h1 className="text-[clamp(26px,4vw,34px)] font-black leading-[1.2] text-[var(--hcf-0f1f38)]">
            Fill Form I-130
          </h1>
          <p className="mb-[28px] max-w-[620px] text-[15px] leading-[1.65] text-[var(--hcf-3a4f63)]">
            Use Rahvana&apos;s guided Autoform Filler to complete the I-130 x for Alien Relative, with structured step-by-step support, clear prompts, and a built-in review flow.
          </p>

          <div className="mb-[22px] flex flex-wrap gap-[8px]">
            <span className="rounded-full border border-[var(--hcl-d0e4f7)] bg-[var(--hcb-e8f1fb)] px-[12px] py-[5px] text-[11px] font-semibold uppercase tracking-[0.06em] text-primary/80">
              Petitioner
            </span>
            <span className="rounded-full border border-[var(--hcl-c9bef2)] bg-[var(--hcb-f3f0fb)] px-[12px] py-[5px] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--hcf-4a2d8a)]">
              Rahvana Tool
            </span>
          </div>

          <div className="relative mb-[20px] overflow-hidden rounded-[16px] border border-[var(--hcl-c0596a)] bg-[var(--hcb-28151c)]">
            <div
              className="absolute left-0 right-0 top-0 h-[2px] opacity-70"
              style={{
                background: "linear-gradient(90deg, var(--hcb-c0596a) 0%, var(--hcb-28151c) 100%)",
              }}
            />
            <div className="p-[36px_36px_32px]">
              <div className="mb-[26px] flex items-start gap-[16px]">
                <div className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[12px] border border-[var(--hcl-c0596a)] bg-[var(--hcb-c0596a)]">
                  <FileText size={22} className="text-white" strokeWidth={1.6} />
                </div>
                <div className="flex-1">
                  <div className="mb-[5px] text-[10px] font-bold uppercase tracking-widest text-[var(--hcf-c0596a)]">
                    {tool.launch_module.eyebrow}
                  </div>
                  <h2 className="text-[clamp(20px,3vw,24px)] leading-[1.25] text-white">
                    {tool.launch_module.heading}
                  </h2>
                </div>
              </div>
              <div className="mb-[22px] h-px bg-[var(--hcb-c0596a)]/30" />
              <div className="mb-[26px] grid grid-cols-1 gap-[10px] sm:grid-cols-2">
                {tool.launch_module.features.map((feat) => (
                  <div
                    key={feat}
                    className="flex items-start gap-[10px] rounded-[10px] border border-[var(--hcl-c0596a)]/30 bg-[var(--hcb-3a232a)] p-[12px_14px]"
                  >
                    <div className="mt-[6px] h-[5px] w-[5px] shrink-0 rounded-full bg-[var(--hcb-c0596a)]" />
                    <div className="text-[13px] leading-[1.4] text-[#fbeaec]">{feat}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col gap-[11px]">
                <motion.button
                  ref={buttonRef}
                  className="group inline-flex w-full cursor-pointer items-center justify-center gap-[10px] rounded-[12px] bg-[var(--hcb-c0596a)] p-[16px_28px] font-sans text-[15px] font-semibold tracking-[0.01em] text-white shadow-[0_4px_20px_rgba(192,89,106,0.25)] transition-all duration-200 hover:bg-[var(--hcb-a13e4e)]"
                  animate={
                    isClicking
                      ? {
                          scale: 0.965,
                          boxShadow: "0 2px 8px rgba(192,89,106,0.15)",
                        }
                      : launchTargeted
                        ? {
                            scale: 1.018,
                            boxShadow: "0 8px 32px rgba(192,89,106,0.35)",
                          }
                        : {
                            scale: 1,
                            boxShadow: "0 4px 20px rgba(192,89,106,0.25)",
                          }
                  }
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span>{tool.launch_module.button_label}</span>
                  <ArrowRight size={16} strokeWidth={2} />
                </motion.button>
                <div className="flex items-center justify-center gap-[5px] text-center text-[12px] leading-[1.4] text-[#fbeaec]">
                  <ExternalLink size={11} strokeWidth={1.8} />
                  <span>{tool.launch_module.note}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function HeroAutoformPanel({
  playPhase,
  isClicking,
}: {
  playPhase: number;
  isClicking: boolean;
}) {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [fillStage, setFillStage] = useState(0);
  const config = useMemo(() => getFormConfig("i130"), []);
  const fields = useMemo(
    () =>
      config?.formFields
        .filter((field) => field.section === "Information About You (Petitioner)")
        .filter((field) => field.key === "full_name_group")
        .slice(0, 1) ?? [],
    [config]
  );

  useEffect(() => {
    if (playPhase < 9) {
      setFormData({});
      setFillStage(0);
      return;
    }

    if (playPhase === 11) {
      setFillStage(1);
      const timers = [
        window.setTimeout(() => setFormData({ family_name: "K" }), 200),
        window.setTimeout(() => setFormData({ family_name: "Khan" }), 600),
      ];
      return () => timers.forEach(window.clearTimeout);
    } else if (playPhase === 13) {
      setFillStage(2);
    } else if (playPhase === 15) {
      const timers = [
        window.setTimeout(() => setFormData((prev) => ({ ...prev, given_name: "A" })), 200),
        window.setTimeout(() => setFormData((prev) => ({ ...prev, given_name: "Amina" })), 600),
      ];
      return () => timers.forEach(window.clearTimeout);
    } else if (playPhase === 17) {
      setFillStage(3);
    } else if (playPhase === 19) {
      const timers = [
        window.setTimeout(() => setFormData((prev) => ({ ...prev, middle_name: "N" })), 200),
        window.setTimeout(() => setFormData((prev) => ({ ...prev, middle_name: "Noor" })), 600),
      ];
      return () => timers.forEach(window.clearTimeout);
    } else if (playPhase >= 20) {
      setFillStage(4);
    }
  }, [playPhase]);

  return (
    <div className="h-full w-full overflow-hidden bg-[var(--hcb-f7fbfb)]">
      <div
        className="backdrop-blur-xl border-b z-30"
        style={{
          backgroundColor: "color-mix(in srgb, var(--surface-raised) 85%, transparent)",
          borderColor: "color-mix(in srgb, var(--hcf-0d7377) 8%, transparent)",
        }}
      >
        <div className="px-4 md:px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-xl shrink-0"
              style={{
                background: "linear-gradient(135deg, var(--hcb-0d7377) 0%, var(--hcb-14a0a6) 100%)",
              }}
            >
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-base md:text-lg font-bold text-strong truncate">Form I-130</h1>
              <p className="text-xs md:text-sm text-subtle truncate">
                Petition for Alien Relative
              </p>
            </div>
          </div>
        </div>
      </div>
      <motion.div
        className="flex gap-6 px-4 md:px-8 py-6 justify-center"
        animate={{
          y: fillStage >= 4 ? -80 : fillStage >= 2 ? -28 : 0,
          scale: fillStage >= 1 ? 1.015 : 1,
          opacity: fillStage >= 4 ? 0 : 1,
        }}
        transition={{
          duration: fillStage >= 4 ? 0.3 : 0.85,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <div className="w-full max-w-2xl px-4 md:px-0">
          <FormStep
            stepNumber={1}
            sectionTitle="Information About You (Petitioner)"
            fields={fields}
            formData={formData}
            onInputChange={(event) =>
              setFormData((prev) => ({
                ...prev,
                [event.target.name]: event.target.value,
              }))
            }
            progressiveSubQuestionIndices={{
              full_name_group: fillStage >= 3 ? 2 : fillStage >= 2 ? 1 : 0,
            }}
          />

          <div className="mt-8 flex justify-end pt-6 border-t border-gray-100">
            <motion.button
              className="px-6 py-2.5 rounded-xl text-white font-medium shadow-[0_4px_14px_rgba(13,115,119,0.25)] flex items-center gap-2"
              style={{
                background: "linear-gradient(135deg, var(--hcb-0d7377) 0%, var(--hcb-14a0a6) 100%)",
              }}
              animate={
                fillStage >= 4
                  ? { scale: 0.94, opacity: 0.9 }
                  : isClicking
                    ? { scale: 0.96 }
                    : { scale: 1, opacity: 1 }
              }
              transition={{ duration: 0.1 }}
            >
              Next
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export function HeroPdfPreviewPanel() {
  const reduceMotion = useReducedMotion();
  const [isLoaded, setIsLoaded] = useState(false);

  return (
    <div className="h-full overflow-hidden bg-[var(--hcb-eef2f7)] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-default">
          <FileCheck2 size={16} strokeWidth={2.5} />
          Form I-130 PDF Preview
        </div>
        <span className="rounded-full border border-[var(--hcl-b5e0d0)] bg-[var(--hcb-eaf7f2)] px-3 py-1 text-[10px] font-black uppercase tracking-[0.08em] text-[var(--hcf-15744f)]">
          Filled
        </span>
      </div>
      <div className="relative h-[470px] overflow-hidden rounded-xl border border-line-strong bg-[var(--hcb-d9e0ea)] shadow-inner">
        <div className="absolute inset-x-0 top-0 z-10 flex h-10 items-center justify-between border-b border-line-strong bg-surface-raised/95 px-4 text-[11px] font-bold text-default shadow-sm">
          <span>I-130-auto-filled.pdf</span>
          <span>Page 1 of 12</span>
        </div>
        <motion.div
          className="mx-auto pt-14"
          style={{ width: heroI130PreviewDisplay.width }}
          initial={{ y: 0 }}
          animate={
            reduceMotion || !isLoaded
              ? undefined
              : {
                  y: [0, -124, -212, -268, -236, -258],
                }
          }
          transition={{
            duration: 11.5,
            times: [0, 0.22, 0.46, 0.68, 0.84, 1],
            ease: "easeInOut",
          }}
        >
          <div
            className="relative overflow-hidden border border-[var(--hcl-c8d1dc)] bg-surface-raised shadow-[0_18px_46px_rgba(15,23,42,0.20)]"
            style={{
              width: heroI130PreviewDisplay.width,
              minHeight: heroI130PreviewDisplay.height,
            }}
          >
            <Image
              src="/homepage/hero-i130-filled-preview.png"
              alt="Filled Form I-130 preview"
              width={heroI130PreviewNatural.width}
              height={heroI130PreviewNatural.height}
              unoptimized
              className="block h-auto w-full"
              onLoad={() => setIsLoaded(true)}
            />
            {!isLoaded && (
              <div className="absolute inset-0 animate-pulse bg-[linear-gradient(180deg,color-mix(in srgb, var(--surface-raised) 72%, transparent),color-mix(in srgb, var(--hcb-e9eef5) 90%, transparent))]" />
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export const twoWaysPaths = [
  {
    title: "Guided Visa Journey",
    eyebrow: "01 - GUIDED ROADMAP",
    shortTitle: "Follow the guided step-by-step IR-1 roadmap",
    teaser: "Ideal for first-time applicants wanting a structured, guided roadmap.",
    bestFor: "Beginners who want an end-to-end plan to navigate the visa process without stress.",
    bestForColor: "text-teal-700 bg-teal-50 border-teal-100/60",
    themeColor: "var(--hcf-0d7377)",
    hoverBg: "var(--hcb-f4fbfa)",
    bulletColor: "text-teal-600",
    bullets: [
      "Move step-by-step through the IR-1 process with clear, trackable chapters.",
      "Stay ahead with built-in requirements, checklists, and deadline alerts.",
    ],
    cta: "Start the Roadmap",
    href: ir1journeyHref,
    supportEyebrow: "GUIDED ROADMAP",
    supportLead: "A structured path from start to finish.",
    supportText:
      "Move step by step through the IR-1 process with clear milestones, built-in guidance, and the right next action always surfaced. It is designed to reduce uncertainty and keep your case moving with confidence.",
  },
  {
    title: "Tools & Resources",
    eyebrow: "02 - DIRECT ACCESS",
    shortTitle: "Jump directly into focused tools and resources",
    teaser: "For experienced users wanting immediate help with a specific task.",
    bestFor: "Applicants who already know the IR-1 process well and need targeted help.",
    bestForColor: "text-indigo-700 bg-indigo-50/40 border-indigo-100/60",
    themeColor: "var(--text-strong)",
    hoverBg: "var(--surface)",
    bulletColor: "text-indigo-600",
    bullets: [
      "Launch directly I-130 Autoform, sponsorship fee calculator, and other tools.",
      "Use tools independently at your own pace alongside your manual progress.",
    ],
    cta: "Browse Resources",
    href: toolsHref,
    supportEyebrow: "TOOLS & RESOURCES",
    supportLead: "Get focused help exactly where you need it.",
    supportText:
      "Jump directly into calculators, checklists, and support tools when you have a specific task to complete. Use them independently or alongside the roadmap whenever you need targeted help.",
  },
] as const;

type TwoWaysIndex = 0 | 1;

/** Scales the visual canvas (560px or 460px) to exactly fill its container width. */
function ResponsiveVisual({ index }: { index: TwoWaysIndex }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.offsetWidth / 680));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Set visual heights to their exact native values to prevent any cutting at the bottom:
  const visualHeight = index === 0 ? 550 : 460;

  return (
    <div
      ref={wrapRef}
      className="w-full overflow-hidden"
      style={{ height: Math.round(visualHeight * scale) }}
    >
      <div
        style={{
          width: 680,
          height: 560,
          transformOrigin: "top left",
          transform: `scale(${scale})`,
        }}
      >
        <TwoWaysVisual index={index} />
      </div>
    </div>
  );
}

export function TwoWaysSection() {
  const [hoveredSide, setHoveredSide] = useState<"left" | "right" | null>(null);
  const [roadmapImageIdx, setRoadmapImageIdx] = useState(0);
  const [showChoiceModal, setShowChoiceModal] = useState(false);
  const [signpostStyle, setSignpostStyle] = useState<"A" | "B">("A");

  const handleSetHoveredSide = (side: "left" | "right" | null) => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      setHoveredSide(side);
    }
  };

  const roadmapImages = [
    "/assets/images/guided_roadmap_image.png",
    // "/assets/images/guided_roadmap_image_with_bg.png"
  ];

  return (
    <>
      <section id="path" className="block">
        <div className="w-full px-6 py-8 md:py-12">
          {/* Main Content Card Wrapper */}
          <div className="relative z-10 w-full mx-auto flex flex-col items-center justify-start max-w-[1360px]">
            {/* Header Block */}
            <div className="text-center max-w-2xl mb-6">
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[var(--hcf-0d7377)] mb-1">
                Two Ways to Move Forward
              </p>
              <h2 className="text-xl sm:text-3xl font-extrabold text-[var(--hcf-162126)] tracking-tight leading-tight mb-2">
                How should I use Rahvana?
              </h2>
              <p className="text-xs sm:text-sm text-subtle leading-relaxed max-w-xl mx-auto font-medium">
                Select the support style that matches your visa experience. Follow our step-by-step
                roadmap or access advanced tools directly.
              </p>
            </div>

            {/* Arrow Split Layout */}
            <div className="w-full bg-surface-raised/70 backdrop-blur-md border border-line/60 rounded-3xl p-6 sm:px-55 sm:py-6 lg:px-5 shadow-xl shadow-slate-100/40 flex flex-col items-center justify-center relative">
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-8 items-center lg:items-stretch w-full max-w-7xl">
                {/* Left Side Option: Follow Roadmap */}
                <motion.div
                  className={`flex flex-col items-center text-center lg:items-end lg:text-right transition-all duration-300 p-2 sm:p-4 rounded-2xl border ${
                    hoveredSide === "left"
                      ? "border-[var(--hcl-0d7377)] bg-gradient-to-br from-[var(--hcb-0d7377)] to-[var(--hcb-14a0a6)] shadow-lg shadow-teal-500/20 text-white"
                      : "border-teal-500/30 bg-teal-50/20 shadow-md shadow-teal-500/5"
                  }`}
                  onMouseEnter={() => handleSetHoveredSide("left")}
                  onMouseLeave={() => handleSetHoveredSide(null)}
                  animate={
                    hoveredSide === "left"
                      ? { opacity: 1, scale: 1.01 }
                      : hoveredSide === "right"
                        ? { opacity: 0.5, scale: 0.98 }
                        : { opacity: 1, scale: 1 }
                  }
                >
                  <span
                    className={`text-[9px] font-extrabold uppercase tracking-widest mb-1.5 px-2 py-0.5 rounded-full border transition-all duration-300 ${
                      hoveredSide === "left"
                        ? "text-white bg-surface-raised/20 border-white/25"
                        : "text-[var(--hcf-0d7377)] bg-teal-50 border-teal-100"
                    }`}
                  >
                    Beginners
                  </span>
                  <h3
                    className={`text-lg sm:text-xl font-black leading-snug mb-2 transition-all duration-300 ${
                      hoveredSide === "left" ? "text-white" : "text-strong"
                    }`}
                  >
                    Follow IR-1 Roadmap
                  </h3>
                  <p
                    className={`text-xs leading-relaxed mb-4 max-w-[280px] transition-all duration-300 ${
                      hoveredSide === "left" ? "text-teal-50/90" : "text-subtle"
                    }`}
                  >
                    Ideal for beginners seeking structured, step-by-step guidance and progress
                    tracking.
                  </p>
                  <Link
                    href={ir1journeyHref}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all duration-200 no-underline mb-5 ${
                      hoveredSide === "left"
                        ? "bg-surface-raised text-[var(--hcf-0d7377)] hover:bg-teal-50 shadow-lg shadow-black/10"
                        : "bg-teal-600 hover:bg-teal-700 text-white shadow-md shadow-teal-600/10 hover:shadow-lg hover:shadow-teal-600/20"
                    }`}
                  >
                    Start Roadmap
                    <ArrowRight size={14} />
                  </Link>

                  {/* Image Preview Block with Cycle controls */}
                  <div className="w-full max-w-[480px] flex flex-col items-center lg:items-end">
                    <div className="relative w-full h-[220px] sm:h-[280px] lg:h-[340px] flex items-center justify-center">
                      <Image
                        // src={hoveredSide === "left" ? roadmapImages[1] : roadmapImages[0]}
                        src={roadmapImages[roadmapImageIdx]}
                        alt="Guided Roadmap Preview"
                        fill
                        unoptimized
                        className="object-contain transition-all duration-300"
                      />
                    </div>
                  </div>
                </motion.div>

                {/* Center Split SVG Graphic */}
                {/* Center Split Signpost Graphic */}
                <div className="relative flex justify-center items-center w-full max-w-[320px] lg:max-w-none mx-auto py-2 h-[180px] lg:self-center">
                  {/* Vertical Pole */}
                  {/* <div className="absolute top-0 bottom-0 w-2.5 bg-gradient-to-r from-slate-300 via-slate-100 to-slate-300 border-x border-slate-400/20 rounded-full left-1/2 -translate-x-1/2 z-0" /> */}

                  {/* Signpost Stack */}
                  <div className="relative flex flex-col justify-between items-center w-[250px] h-full z-10 py-1">
                    {/* Top Arrow: Points Left (Roadmap) */}
                    <motion.div
                      className="relative w-[230px] h-[52px] cursor-pointer drop-shadow-md select-none"
                      onClick={() => (window.location.href = ir1journeyHref)}
                      onMouseEnter={() => handleSetHoveredSide("left")}
                      onMouseLeave={() => handleSetHoveredSide(null)}
                      animate={
                        hoveredSide === "left"
                          ? { x: -8, scale: 1.02 }
                          : hoveredSide === "right"
                            ? { x: 4, scale: 0.98, opacity: 0.6 }
                            : { x: 0, scale: 1, opacity: 1 }
                      }
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      <svg
                        className="absolute inset-0 w-full h-full"
                        viewBox="0 0 240 48"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <defs>
                          <linearGradient id="tealArrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="var(--hcf-0d7377)" />
                            <stop offset="100%" stopColor="var(--hcf-14a0a6)" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M 40,4 L 228,4 A 4,4 0 0 1 232,8 L 232,40 A 4,4 0 0 1 228,44 L 40,44 L 16,24 Z"
                          fill={hoveredSide === "left" ? "url(#tealArrowGrad)" : "#f0faf9"}
                          stroke={hoveredSide === "left" ? "#0d7377" : "#b2dedb"}
                          strokeWidth="2"
                          className="transition-all duration-300"
                        />
                      </svg>

                      <div className="absolute inset-0 flex items-center justify-center pl-7 pr-3 gap-2">
                        <Compass
                          size={16}
                          className={`transition-colors duration-300 ${
                            hoveredSide === "left"
                              ? "text-white animate-spin-slow"
                              : "text-[var(--hcf-0d7377)]"
                          }`}
                        />
                        <span
                          className={`text-[12px] font-black tracking-widest transition-colors duration-300 ${
                            hoveredSide === "left" ? "text-white" : "text-[var(--hcf-0d7377)]"
                          }`}
                        >
                          ROADMAP
                        </span>
                      </div>
                    </motion.div>

                    {/* Bottom Arrow: Points Right (Tools) */}
                    <motion.div
                      className="relative w-[230px] h-[52px] cursor-pointer drop-shadow-md select-none"
                      onClick={() => (window.location.href = toolsHref)}
                      onMouseEnter={() => handleSetHoveredSide("right")}
                      onMouseLeave={() => handleSetHoveredSide(null)}
                      animate={
                        hoveredSide === "right"
                          ? { x: 8, scale: 1.02 }
                          : hoveredSide === "left"
                            ? { x: -4, scale: 0.98, opacity: 0.6 }
                            : { x: 0, scale: 1, opacity: 1 }
                      }
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      <svg
                        className="absolute inset-0 w-full h-full"
                        viewBox="0 0 240 48"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <defs>
                          <linearGradient id="orangeArrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="var(--hcf-b5451b)" />
                            <stop offset="100%" stopColor="var(--hcf-d96b43)" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M 200,4 L 12,4 A 4,4 0 0 0 8,8 L 8,40 A 4,4 0 0 0 12,44 L 200,44 L 224,24 Z"
                          fill={hoveredSide === "right" ? "url(#orangeArrowGrad)" : "#fdf6f3"}
                          stroke={hoveredSide === "right" ? "#b5451b" : "#f5d5c9"}
                          strokeWidth="2"
                          className="transition-all duration-300"
                        />
                      </svg>

                      <div className="absolute inset-0 flex items-center justify-center pl-3 pr-7 gap-2">
                        <span
                          className={`text-[12px] font-black tracking-widest transition-colors duration-300 ${
                            hoveredSide === "right" ? "text-white" : "text-[var(--hcf-b5451b)]"
                          }`}
                        >
                          TOOLS
                        </span>
                        <PenTool
                          size={16}
                          className={`transition-colors duration-300 ${
                            hoveredSide === "right" ? "text-white" : "text-[var(--hcf-b5451b)]"
                          }`}
                        />
                      </div>
                    </motion.div>
                  </div>

                  {/* Symmetrical OR Center Badge */}
                  <div
                    className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-10 h-10 rounded-full bg-surface-raised border-2 shadow-md transition-all duration-300 pointer-events-none select-none ${
                      hoveredSide === "left"
                        ? "border-[var(--hcl-0d7377)] scale-110 shadow-teal-500/10"
                        : hoveredSide === "right"
                          ? "border-[var(--hcl-b5451b)] scale-110 shadow-orange-500/10"
                          : "border-line"
                    }`}
                  >
                    <span
                      className={`text-[11px] font-extrabold tracking-wider transition-colors duration-300 ${
                        hoveredSide === "left"
                          ? "text-[var(--hcf-0d7377)]"
                          : hoveredSide === "right"
                            ? "text-[var(--hcf-b5451b)]"
                            : "text-faint"
                      }`}
                    >
                      OR
                    </span>
                  </div>
                </div>

                {/* Right Side Option: Use Tools */}
                <motion.div
                  className={`flex flex-col items-center text-center lg:items-start lg:text-left transition-all duration-300 p-2 sm:p-4 rounded-2xl border ${
                    hoveredSide === "right"
                      ? "border-[var(--hcl-b5451b)] bg-gradient-to-br from-[var(--hcb-b5451b)] to-[var(--hcb-d96b43)] shadow-lg shadow-orange-500/20 text-white"
                      : "border-orange-500/30 bg-orange-50/10 shadow-md shadow-orange-500/5"
                  }`}
                  onMouseEnter={() => handleSetHoveredSide("right")}
                  onMouseLeave={() => handleSetHoveredSide(null)}
                  animate={
                    hoveredSide === "right"
                      ? { opacity: 1, scale: 1.01 }
                      : hoveredSide === "left"
                        ? { opacity: 0.5, scale: 0.98 }
                        : { opacity: 1, scale: 1 }
                  }
                >
                  <span
                    className={`text-[9px] font-extrabold uppercase tracking-widest mb-1.5 px-2 py-0.5 rounded-full border transition-all duration-300 ${
                      hoveredSide === "right"
                        ? "text-white bg-surface-raised/20 border-white/25"
                        : "text-[var(--hcf-b5451b)] bg-orange-50 border-orange-100"
                    }`}
                  >
                    Experienced
                  </span>
                  <h3
                    className={`text-lg sm:text-xl font-black leading-snug mb-2 transition-all duration-300 ${
                      hoveredSide === "right" ? "text-white" : "text-strong"
                    }`}
                  >
                    Use Independent Tools
                  </h3>
                  <p
                    className={`text-xs leading-relaxed mb-4 max-w-[280px] transition-all duration-300 ${
                      hoveredSide === "right" ? "text-orange-50/90" : "text-subtle"
                    }`}
                  >
                    Suitable for experienced users who prefer flexibility and focused
                    self-direction.
                  </p>
                  <Link
                    href={toolsHref}
                    className={`inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold transition-all duration-200 no-underline mb-5 ${
                      hoveredSide === "right"
                        ? "bg-surface-raised text-[var(--hcf-b5451b)] hover:bg-orange-50 shadow-lg shadow-black/10"
                        : "bg-slate-800 hover:bg-slate-900 text-white shadow-md shadow-slate-800/10 hover:shadow-lg hover:shadow-slate-800/20"
                    }`}
                  >
                    Browse Resources
                    <ArrowRight size={14} />
                  </Link>

                  {/* Style Toggle Pills
                <div className="flex items-center gap-1.5 mb-4 p-0.5 bg-surface-sunken rounded-full border border-line/60 shadow-inner">
                  <button
                    onClick={() => setSignpostStyle("A")}
                    className={`px-3 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-full transition-all cursor-pointer ${
                      signpostStyle === "A"
                        ? "bg-surface-raised text-strong shadow-sm"
                        : "text-subtle hover:text-strong"
                    }`}
                  >
                    Style A (Scroll)
                  </button>
                  <button
                    onClick={() => setSignpostStyle("B")}
                    className={`px-3 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-full transition-all cursor-pointer ${
                      signpostStyle === "B"
                        ? "bg-slate-800 text-white shadow-sm"
                        : "text-subtle hover:text-strong"
                    }`}
                  >
                    Style B (3D Spin)
                  </button>
                </div> */}

                  {/* Animated Vector Tools Signpost (Commented out) */}
                  {/* <div className="w-full max-w-[380px] flex flex-col items-center lg:items-start">
                    <SpinningToolsSignpost />
                  </div> */}

                  {/* New Tools Bucket Diagram UI */}
                  <div className="w-full max-w-[510px] flex flex-col items-center lg:items-start">
                    <ToolsBucketDiagram />
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PlatformChoiceModal isOpen={showChoiceModal} onClose={() => setShowChoiceModal(false)} />
    </>
  );
}
export function TwoWaysScene() {
  return <TwoWaysSection />;
}

export function TwoWaysSupportText({ path }: { path: (typeof twoWaysPaths)[number] }) {
  return (
    <div className="w-full min-w-0">
      <p className="m-0 text-[11px] font-black uppercase tracking-[0.08em] text-[var(--hcf-0d7377)]">
        {path.supportEyebrow}
      </p>
      <h3
        className="mb-0 mt-1 font-extrabold tracking-tight text-[var(--hcf-162126)]"
        style={{ fontSize: "clamp(17px,1.7vw,22px)", lineHeight: 1.18 }}
      >
        {path.supportLead}
      </h3>
      <p
        className="mt-2 mb-0 text-[var(--hcf-4a5c62)]"
        style={{
          fontSize: "clamp(13px,1vw,14.5px)",
          lineHeight: 1.6,
          maxWidth: 560,
        }}
      >
        {path.supportText}
      </p>
    </div>
  );
}

// Wraps each visual scene in a stable 680x560 relative container so
// internal absolute-positioned children render correctly.
export function TwoWaysVisual({ index }: { index: TwoWaysIndex }) {
  return (
    <div style={{ position: "relative", width: 680, height: 560 }}>
      {index === 0 ? <GuidedRoadmapScene /> : <IndividualToolsScene />}
    </div>
  );
}

export function TwoWaysMobile({
  activeIndex,
  onSelect,
}: {
  activeIndex: TwoWaysIndex;
  onSelect: (index: TwoWaysIndex) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [showChoiceModal, setShowChoiceModal] = useState(false);

  return (
    <div className="mx-auto max-w-2xl">
      <p
        style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: "var(--hcf-0d7377)",
          margin: "0 0 16px 0",
        }}
      >
        TWO WAYS TO MOVE FORWARD
      </p>
      <h2
        style={{
          fontSize: "clamp(30px,6.5vw,40px)",
          lineHeight: 1.05,
          fontWeight: 800,
          color: "var(--hcf-162126)",
          margin: "0 0 14px 0",
        }}
      >
        Choose how you want to use Rahvana.
      </h2>
      <p
        style={{
          fontSize: 16,
          lineHeight: 1.65,
          color: "var(--hcf-4a5c62)",
          margin: "0 0 32px 0",
        }}
      >
        Use the full IR-1 roadmap, or jump into focused tools and resources when you need targeted
        help.
      </p>

      <div className="space-y-3">
        {twoWaysPaths.map((path, index) => (
          <button
            key={path.title}
            type="button"
            onClick={() => onSelect(index as TwoWaysIndex)}
            aria-current={activeIndex === index ? "true" : undefined}
            className={`flex w-full items-start gap-3 rounded-[18px] border p-4 text-left transition ${
              activeIndex === index
                ? "border-[var(--hcl-0d7377)] bg-[var(--hcb-edf8f6)] shadow-[0_12px_28px_rgba(13,115,119,0.12)]"
                : "border-[var(--hcl-d7e6e2)] bg-surface-raised/80"
            }`}
          >
            <span
              className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                activeIndex === index
                  ? "bg-[var(--hcb-0d7377)] text-white"
                  : "border border-[var(--hcl-c8d5d3)] text-[var(--hcf-7f9290)]"
              }`}
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <div>
              <h3
                className={`text-lg font-black leading-tight ${
                  activeIndex === index ? "text-[var(--hcf-0d7377)]" : "text-[var(--hcf-162126)]"
                }`}
              >
                {path.title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--hcf-4a5c62)]">{path.teaser}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-6 overflow-hidden rounded-[24px] border border-[var(--hcl-d7e6e2)] bg-surface-raised shadow-[0_14px_40px_rgba(15,23,42,0.07)]">
        <div className="p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeIndex}
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <TwoWaysSupportText path={twoWaysPaths[activeIndex]} />
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="relative h-[300px] overflow-hidden border-t border-[var(--hcl-d7e6e2)] bg-surface-raised sm:h-[380px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeIndex}
              className="absolute left-1/2 top-1/2 origin-center"
              style={{ width: 680, height: 560 }}
              initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.48 }}
              animate={{ opacity: 1, y: 0, scale: 0.5 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8, scale: 0.49 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <div style={{ transform: "translate(-50%, -50%)" }}>
                <TwoWaysVisual index={activeIndex} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href={ir1journeyHref}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--hcb-0d7377)] px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--hcl-0d7377)]/25"
        >
          Start the Roadmap
          <ArrowRight className="size-4" />
        </Link>
        <button
          type="button"
          onClick={() => setShowChoiceModal(true)}
          className="inline-flex min-h-11 items-center rounded-xl border border-[var(--hcl-c8d5d3)] bg-surface-raised px-5 text-sm font-bold text-[var(--hcf-162126)] cursor-pointer hover:bg-surface transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--hcl-0d7377)]/20"
        >
          Browse Resources
        </button>
      </div>

      <PlatformChoiceModal isOpen={showChoiceModal} onClose={() => setShowChoiceModal(false)} />
    </div>
  );
}

// Guide only runs on dashboard + chapter — step view has live interactive content
const GUIDED_TOUR = [
  {
    view: "dashboard" as const,
    text: "Click here to begin",
    dot: { top: 335, left: 157 },
    // text placed near the top-right of the card, pointing towards the card
    tip: { top: 285, left: 105 },
    side: "top" as const,
  },
  {
    view: "chapter" as const,
    text: "Click to open",
    dot: { top: 116, left: 520 },
    // text to the RIGHT of ring with ← arrow — clear of content
    tip: { top: 106, left: 545 },
    side: "right" as const,
  },
] as const;

export function GuidedRoadmapScene() {
  const [view, setView] = useState<"dashboard" | "chapter" | "step">("dashboard");
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [activeStepIdx, setActiveStepIdx] = useState(-1);
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isCaseDetailsOpen, setIsCaseDetailsOpen] = useState(false);
  const [isMilestonesOpen, setIsMilestonesOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const [tourIdx, setTourIdx] = useState(0);
  const [showComplete, setShowComplete] = useState(false);
  const completedOnce = useRef(false);
  const dashScrollRef = useRef<HTMLDivElement>(null);
  const [dashScrollTop, setDashScrollTop] = useState(0);

  // Complete overlay triggers from handleSelectStep — no useEffect timer needed

  const activeChapter = chapters[activeChapterIdx];
  const activeStep = activeStepIdx !== -1 ? activeChapter.steps[activeStepIdx] : null;

  const nextStep = chapters[0].steps.find((s) => !completedSteps.has(s[0])) || chapters[0].steps[0];

  const handleSelectChapter = (idx: number) => {
    if (idx >= 1) return; // Only Chapter 1 is open in demo
    setActiveChapterIdx(idx);
    setView("chapter");
    setTourIdx(1); // advance to chapter step
  };

  const handleSelectStep = (idx: number) => {
    setActiveStepIdx(idx);
    setView("step");
  };

  const toggleStep = (stepId: string) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepId)) next.delete(stepId);
      else next.add(stepId);
      return next;
    });
  };

  const getChapterProgress = (chapterIdx: number) => {
    const chapterSteps = chapters[chapterIdx].steps;
    const done = chapterSteps.filter((s) => completedSteps.has(s[0])).length;
    return Math.round((done / chapterSteps.length) * 100);
  };

  const totalDone = Array.from(completedSteps).length;
  const totalSteps = chapters.reduce((acc, c) => acc + c.steps.length, 0);

  return (
    <div
      className="relative flex flex-col overflow-hidden rounded-[32px] border border-[var(--hcl-dde8e6)] bg-[var(--hcb-f9fafc)]"
      style={{
        width: 680,
        height: 560,
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
      }}
    >
      {/* Header / Nav */}
      <div className="flex items-center justify-between border-b border-[var(--hcl-e1ebe8)] bg-surface-raised px-6 py-4 rounded-t-[32px] shrink-0">
        <div className="flex items-center gap-3">
          {view !== "dashboard" ? (
            <button
              onClick={() => {
                if (view === "step") {
                  setView("chapter");
                  setTourIdx(1);
                } else {
                  setView("dashboard");
                  setTourIdx(0);
                }
              }}
              className="flex size-9 items-center justify-center rounded-full border border-[var(--hcl-dde8e6)] text-[var(--hcf-6b8097)] hover:bg-surface transition-colors"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <LayoutDashboard size={18} className="text-[var(--hcf-0d7377)]" />
              <span className="text-[14px] font-black uppercase tracking-[0.1em] text-[var(--hcf-162126)]">
                Dashboard
              </span>
            </div>
          )}
        </div>

        {/* Centre guide text — only in step view */}
        {view === "step" && (
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-[var(--hcl-d1e7e2)] bg-[var(--hcb-f0f9f6)] px-3.5 py-1.5">
            <span className="size-1.5 rounded-full bg-[var(--hcb-0d7377)] shrink-0" />
            <span className="text-[11px] font-normal text-[var(--hcf-0d7377)] leading-none whitespace-nowrap">
              Tap each section to answer and confirm your eligibility
            </span>
          </div>
        )}

        <div className="flex items-center gap-4">
          {view === "dashboard" && (
            <div className="flex items-center gap-2">
              <div className="rounded-full bg-surface-raised px-4 py-1.5 text-[11px] font-black text-[var(--hcf-162126)] border border-[var(--hcl-dde8e6)] shadow-sm uppercase tracking-wider">
                IR-1
              </div>
              <div className="rounded-full bg-[var(--hcb-f0f9f6)] px-4 py-1.5 text-[11px] font-black text-[var(--hcf-0d7377)] border border-[var(--hcl-d1e7e2)] uppercase tracking-wider">
                Saved
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setIsBellOpen(!isBellOpen)}
                className="relative flex size-9 items-center justify-center rounded-full border border-[var(--hcl-dde8e6)] text-[var(--hcf-6b8097)] hover:bg-surface transition-colors"
              >
                <Bell size={18} />
                <span className="absolute right-2 top-2 size-2 rounded-full bg-[var(--hcb-e34242)] ring-2 ring-white" />
              </button>
              <AnimatePresence>
                {isBellOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 top-12 z-[100] w-64 rounded-xl border border-[var(--hcl-dde8e6)] bg-surface-raised p-4 shadow-xl text-left"
                  >
                    <div className="text-[11px] font-black uppercase tracking-wider text-[var(--hcf-162126)] mb-1">
                      Notifications Center
                    </div>
                    <p className="text-[10px] text-[var(--hcf-6b8097)] leading-relaxed mb-4">
                      This is where your real-time case updates and automated tracking alerts will
                      appear.
                    </p>
                    <div className="space-y-2">
                      <div className="rounded-lg bg-[var(--hcb-f0f9f6)] p-2.5 border border-[var(--hcl-d1e7e2)]">
                        <div className="text-[10px] font-black text-[var(--hcf-0d7377)] uppercase mb-1 flex items-center gap-1.5">
                          <div className="size-1.5 rounded-full bg-[var(--hcb-0d7377)]" />
                          Case Tracking Center
                        </div>
                        <div className="text-[11px] leading-snug text-[var(--hcf-4a5c62)]">
                          Automated alerts for USCIS/NVC status changes and priority date movements.
                        </div>
                      </div>
                      <div className="rounded-lg bg-surface p-2.5 border border-slate-100 opacity-60">
                        <div className="text-[10px] font-black text-[var(--hcf-6b8097)] uppercase mb-1">
                          System Intelligence
                        </div>
                        <div className="text-[11px] leading-snug text-[var(--hcf-6b8097)]">
                          Personalized reminders for upcoming deadlines and document expirations.
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="flex size-9 items-center justify-center rounded-full border border-[var(--hcl-dde8e6)] bg-[var(--hcb-f0f3f7)] text-[var(--hcf-6b8097)]">
              <User size={18} />
            </div>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <AnimatePresence mode="wait">
          {view === "dashboard" && (
            <motion.div
              key="dash"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              ref={dashScrollRef}
              onScroll={() => setDashScrollTop(dashScrollRef.current?.scrollTop ?? 0)}
              className="flex-1 p-5 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {/* Next Roadmap Step Card */}
              <div className="mb-6 rounded-[24px] bg-[var(--hcb-051738)] p-6 text-white shadow-lg relative overflow-hidden min-h-[170px] flex flex-col justify-center">
                <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none" />
                <div className="absolute -right-8 -bottom-8 size-48 rounded-full bg-[var(--hcb-0d7377)]/10 blur-2xl" />

                <div className="relative z-10">
                  <div className="text-[10px] font-black uppercase tracking-[0.1em] text-white/40 mb-1.5">
                    Next Roadmap Step
                  </div>
                  <h3 className="text-2xl font-black mb-2">{nextStep[1]}</h3>
                  <p className="text-[13px] text-white/50 max-w-sm leading-snug mb-5">
                    {completedSteps.size === 0
                      ? "Start your IR-1 journey today by confirming your eligibility."
                      : "Complete the beneficiary spouse information form using Rahvana's guided Autofill."}
                  </p>
                  <button
                    onClick={() => handleSelectChapter(0)}
                    className="flex w-fit items-center gap-2 rounded-full bg-surface-raised px-6 py-2.5 text-[11px] font-black uppercase tracking-wider text-[var(--hcf-051738)] hover:bg-surface-raised/90 transition-all shadow-md"
                  >
                    Continue Step <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {/* Chapters Grid */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                {chapters.map((chapter, idx) => {
                  const isLocked = idx >= 1;
                  const progress = getChapterProgress(idx);
                  const colors = [
                    {
                      pillBg: "bg-[var(--hcb-f0f1fb)]",
                      pillText: "text-[var(--hcf-4e518c)]",
                      pillBorder: "border-[var(--hcl-b9bbe2)]",
                      bar: "bg-[var(--hcb-8284bf)]",
                    },
                    {
                      pillBg: "bg-[var(--hcb-f4e6f3)]",
                      pillText: "text-[var(--hcf-520a50)]",
                      pillBorder: "border-[var(--hcl-8b4388)]",
                      bar: "bg-[var(--hcb-520a50)]",
                    },
                    {
                      pillBg: "bg-[var(--hcb-e8ecf3)]",
                      pillText: "text-[var(--hcf-051738)]",
                      pillBorder: "border-[var(--hcl-31415f)]",
                      bar: "bg-[var(--hcb-051738)]",
                    },
                  ][idx];

                  return (
                    <div
                      key={chapter.name}
                      onClick={() => !isLocked && handleSelectChapter(idx)}
                      className={`group relative flex flex-col rounded-[20px] border-2 bg-surface-raised p-4 transition-all ${
                        isLocked
                          ? "border-[var(--hcl-dde8e6)]/50 opacity-60 cursor-default"
                          : "border-[var(--hcl-dde8e6)] cursor-pointer hover:border-[var(--hcl-0d7377)] hover:shadow-md"
                      }`}
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div
                          className={`rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-wider border ${colors.pillBg} ${colors.pillText} ${colors.pillBorder}`}
                        >
                          Chapter {idx + 1}
                        </div>
                        {isLocked && <Lock size={14} className="text-faint" />}
                      </div>

                      <h4
                        className={`text-[14px] font-black leading-snug mb-6 ${isLocked ? "text-faint" : "text-[var(--hcf-162126)]"}`}
                      >
                        {chapter.name}
                      </h4>

                      <div className="mt-auto">
                        <div className="h-1.5 w-full rounded-full bg-surface-sunken overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            className={`h-full rounded-full ${colors.bar}`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Case Details & Milestones */}
              <div className="mt-6 space-y-3 pb-6">
                {/* Case Details */}
                <div className="overflow-hidden rounded-[20px] border border-[var(--hcl-dde8e6)] bg-surface-raised shadow-sm">
                  <button
                    onClick={() => setIsCaseDetailsOpen(!isCaseDetailsOpen)}
                    className="flex w-full items-center justify-between px-5 py-3.5 transition-colors hover:bg-surface"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-[12px] font-black uppercase tracking-wider text-[var(--hcf-162126)]">
                        Case Details
                      </span>
                    </div>
                    <ChevronDown
                      size={18}
                      className={`text-[var(--hcf-6b8097)] transition-transform duration-300 ${isCaseDetailsOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <AnimatePresence>
                    {isCaseDetailsOpen && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-[var(--hcl-dde8e6)] bg-[var(--hcb-f9fafc)] p-5">
                          {caseFields.map(([label, value]) => (
                            <div key={label}>
                              <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)]">
                                {label}
                              </div>
                              <div className="mt-0.5 text-[13px] font-bold text-[var(--hcf-162126)]">
                                {value}
                              </div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Milestone History */}
                <div className="overflow-hidden rounded-[20px] border border-[var(--hcl-dde8e6)] bg-surface-raised shadow-sm">
                  <button
                    onClick={() => setIsMilestonesOpen(!isMilestonesOpen)}
                    className="flex w-full items-center justify-between px-5 py-3.5 transition-colors hover:bg-surface"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-[12px] font-black uppercase tracking-wider text-[var(--hcf-162126)]">
                        Milestone History
                      </span>
                    </div>
                    <ChevronDown
                      size={18}
                      className={`text-[var(--hcf-6b8097)] transition-transform duration-300 ${isMilestonesOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  <AnimatePresence>
                    {isMilestonesOpen && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-3 border-t border-[var(--hcl-dde8e6)] bg-[var(--hcb-f9fafc)] p-5">
                          {milestones.map(([title, completed], idx) => (
                            <div key={idx} className="flex items-center gap-2.5">
                              <div
                                className={`flex size-4 items-center justify-center rounded-full border ${completed ? "bg-[var(--hcb-0d7377)] border-[var(--hcl-0d7377)] text-white" : "border-[var(--hcl-dde8e6)] bg-surface-raised text-transparent"}`}
                              >
                                <Check size={10} strokeWidth={4} />
                              </div>
                              <span
                                className={`text-[12px] font-bold ${completed ? "text-[var(--hcf-162126)]" : "text-faint"}`}
                              >
                                {title}
                              </span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          )}

          {view === "chapter" && (
            <motion.div
              key="chapter"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex"
            >
              <div className="w-[240px] shrink-0 border-r border-[var(--hcl-e1ebe8)] bg-surface-raised p-5 flex flex-col">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--hcf-4e518c)]">
                  <div className="size-1.5 rounded-full bg-[var(--hcb-4e518c)]" />
                  Chapter {activeChapterIdx + 1}
                </div>
                <h2 className="mt-2 text-[20px] font-black leading-tight text-[var(--hcf-162126)]">
                  {activeChapter.name}
                </h2>
                <p className="mt-3 text-xs leading-relaxed text-[var(--hcf-6b8097)]">
                  {activeChapter.description}
                </p>

                <div className="mt-auto">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)] mb-2">
                    Chapter Progress
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-surface-sunken overflow-hidden">
                      <div
                        className="h-full bg-[var(--hcb-0d7377)] transition-all"
                        style={{
                          width: `${getChapterProgress(activeChapterIdx)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[var(--hcf-162126)]">
                      {getChapterProgress(activeChapterIdx)}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden p-5 bg-[var(--hcb-f9fafb)]">
                <div className="flex flex-col gap-2">
                  {activeChapter.steps.map((step, idx) => {
                    const isDone = completedSteps.has(step[0]);
                    const isLocked = !(activeChapterIdx === 0 && idx === 0);
                    return (
                      <div
                        key={step[0]}
                        onClick={() => !isLocked && handleSelectStep(idx)}
                        className={`group flex items-center justify-between rounded-xl border p-3.5 transition-all ${
                          isLocked
                            ? "border-transparent bg-surface-raised/60 opacity-70 cursor-default"
                            : isDone
                              ? "border-[var(--hcl-0d7377)] bg-surface-raised cursor-pointer"
                              : "border-transparent bg-surface-raised shadow-sm hover:border-[var(--hcl-dde8e6)] cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            onClick={(e) => {
                              if (isLocked) return;
                              e.stopPropagation();
                              toggleStep(step[0]);
                            }}
                            className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                              isLocked
                                ? "border-line bg-surface text-faint"
                                : isDone
                                  ? "bg-[var(--hcb-0d7377)] border-[var(--hcl-0d7377)] text-white"
                                  : "border-[var(--hcl-dde8e6)] text-faint group-hover:border-[var(--hcl-0d7377)] group-hover:text-[var(--hcf-0d7377)]"
                            }`}
                          >
                            {isLocked ? (
                              <Lock size={12} />
                            ) : isDone ? (
                              <Check size={14} strokeWidth={3} />
                            ) : (
                              <div className="size-2 rounded-full bg-current" />
                            )}
                          </div>
                          <div>
                            <div
                              className={`text-[13.5px] font-bold ${
                                isLocked
                                  ? "text-faint"
                                  : isDone
                                    ? "text-[var(--hcf-0d7377)]"
                                    : "text-[var(--hcf-162126)]"
                              }`}
                            >
                              {step[1]}
                            </div>
                            <div className="text-[11px] text-[var(--hcf-6b8097)]">{step[2]}</div>
                          </div>
                        </div>
                        {!isLocked && (
                          <ChevronRight
                            size={16}
                            className="text-faint group-hover:translate-x-1 transition-all"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {view === "step" && activeStep && (
            <motion.div
              key="step"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex-1 flex flex-col bg-surface-raised overflow-y-auto"
            >
              {activeChapterIdx === 0 && activeStepIdx === 0 ? (
                <StepQuestDemo
                  onComplete={() => {
                    toggleStep(activeStep[0]);
                    // User completed the quiz — show complete overlay immediately
                    if (!completedOnce.current) {
                      completedOnce.current = true;
                      setShowComplete(true);
                    } else {
                      setView("chapter");
                    }
                  }}
                />
              ) : activeChapterIdx === 0 && activeStepIdx === 1 ? (
                <StepDocsDemo
                  onComplete={() => {
                    toggleStep(activeStep[0]);
                    if (!completedOnce.current) {
                      completedOnce.current = true;
                      setShowComplete(true);
                    } else {
                      setView("chapter");
                    }
                  }}
                />
              ) : (
                <div className="flex-1 p-8 flex flex-col items-center justify-center text-center">
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-[var(--hcb-f0f1fb)] text-[var(--hcf-4e518c)] mb-6 shadow-sm">
                    <FileText size={32} />
                  </div>
                  <h2 className="text-2xl font-black text-[var(--hcf-162126)] mb-2">{activeStep[1]}</h2>
                  <p className="max-w-md text-[var(--hcf-6b8097)] leading-relaxed mb-8">
                    In the full app, this step includes interactive guides, Pakistan-specific
                    checklists, and automated tools to help you finish faster.
                  </p>

                  <div className="flex flex-col w-full max-w-sm gap-3">
                    <button
                      onClick={() => {
                        toggleStep(activeStep[0]);
                        setView("chapter");
                      }}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-[var(--hcb-0d7377)] py-4 text-[14px] font-black uppercase tracking-wider text-white shadow-lg hover:bg-[var(--hcb-0a5c5f)] transition-all"
                    >
                      {completedSteps.has(activeStep[0])
                        ? "Mark as Incomplete"
                        : "Complete this step"}
                      <Check size={18} />
                    </button>
                    <button
                      onClick={() => setView("chapter")}
                      className="w-full py-3 text-sm font-bold text-[var(--hcf-6b8097)] hover:text-[var(--hcf-162126)] transition-colors"
                    >
                      Back to Checklist
                    </button>
                  </div>

                  <div className="mt-12 grid grid-cols-2 gap-4 w-full max-w-lg">
                    <div className="rounded-xl border border-dashed border-[var(--hcl-dde8e6)] p-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)] mb-1">
                        Free Access
                      </div>
                      <div className="text-sm font-bold text-[var(--hcf-162126)]">Preview Only</div>
                    </div>
                    <div className="rounded-xl border border-[var(--hcl-d0e4f7)] bg-[var(--hcb-f0f7ff)] p-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--hcf-0d7377)] mb-1">
                        Pro Tool
                      </div>
                      <div className="text-sm font-bold text-[var(--hcf-0d7377)]">Auto-Fill Ready</div>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Demo Complete Overlay ──────────────────────────────────────────── */}
      <AnimatePresence>
        {showComplete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 50,
              background: "color-mix(in srgb, var(--hcb-051738) 93%, transparent)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              borderRadius: 32,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "32px 40px",
              textAlign: "center",
            }}
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 220, damping: 18 }}
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: "color-mix(in srgb, var(--hcb-0d7377) 25%, transparent)",
                border: "2px solid var(--hcl-0d7377)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 18,
              }}
            >
              <Check size={26} color="var(--hcf-0d7377)" strokeWidth={3} />
            </motion.div>

            <motion.h3
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.3 }}
              style={{
                margin: "0 0 8px",
                fontSize: 22,
                fontWeight: 900,
                color: "white",
                lineHeight: 1.2,
              }}
            >
              Demo Complete!
            </motion.h3>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.38, duration: 0.3 }}
              style={{
                margin: "0 0 6px",
                fontSize: 13,
                color: "color-mix(in srgb, var(--surface-raised) 72%, transparent)",
                lineHeight: 1.6,
                maxWidth: 320,
              }}
            >
              You've seen how the guided IR-1 roadmap works.
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.44, duration: 0.3 }}
              style={{
                margin: "0 0 28px",
                fontSize: 13,
                color: "color-mix(in srgb, var(--surface-raised) 55%, transparent)",
                lineHeight: 1.6,
                maxWidth: 300,
              }}
            >
              Start your full journey, all chapters, steps, and built-in tools are free to use.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.52, duration: 0.3 }}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                width: "100%",
                maxWidth: 280,
              }}
            >
              <a
                href={ir1journeyHref}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  background: "var(--hcb-0d7377)",
                  color: "white",
                  borderRadius: 12,
                  padding: "12px 20px",
                  fontSize: 13,
                  fontWeight: 900,
                  textDecoration: "none",
                  boxShadow: "0 8px 24px rgba(13,115,119,0.4)",
                }}
              >
                Start Your Full Journey <ArrowRight size={14} />
              </a>
              <button
                onClick={() => {
                  setShowComplete(false);
                  setView("dashboard");
                  setActiveStepIdx(-1);
                  setTourIdx(0);
                }}
                style={{
                  background: "transparent",
                  border: "1px solid color-mix(in srgb, var(--surface-raised) 18%, transparent)",
                  color: "color-mix(in srgb, var(--surface-raised) 60%, transparent)",
                  borderRadius: 12,
                  padding: "10px 20px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Replay Demo
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Guided Tour Overlay ── */}
      {!reduceMotion && !showComplete && view !== "step" && (
        <AnimatePresence mode="wait">
          <motion.div
            key={`tour-${tourIdx}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-none"
            style={{ position: "absolute", inset: 0, zIndex: 40 }}
          >
            {/* Teal text — with animated guiding arrow */}
            {(() => {
              const step = GUIDED_TOUR[tourIdx];
              const scrollOffset = step.view === "dashboard" ? dashScrollTop : 0;
              return (
                <motion.div
                  key={`tip-${tourIdx}`}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 0.12, duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: "absolute",
                    top: step.tip.top - scrollOffset,
                    left: step.tip.left,
                    whiteSpace: "nowrap",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexDirection: step.side === "top" ? "column" : "row",
                  }}
                >
                  {step.side === "right" && (
                    <motion.div
                      animate={{ x: [-4, 0, -4] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0d7377"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M19 12H5M5 12L12 19M5 12L12 5" />
                      </svg>
                    </motion.div>
                  )}
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 400,
                      color: "var(--hcf-0d7377)",
                      letterSpacing: "0.01em",
                      textShadow: "0 0 6px rgba(255,255,255,1), 0 0 10px rgba(255,255,255,0.9)",
                    }}
                  >
                    {step.text}
                  </span>
                  {step.side === "top" && (
                    <motion.div
                      animate={{ y: [-4, 0, -4] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0d7377"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 5V19M12 19L5 12M12 19L19 12" />
                      </svg>
                    </motion.div>
                  )}
                </motion.div>
              );
            })()}

            {/* Pulsing ring — follows scroll on dashboard */}
            <motion.div
              key={`dot-${tourIdx}`}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15, duration: 0.22 }}
              style={{
                position: "absolute",
                top:
                  GUIDED_TOUR[tourIdx].dot.top -
                  10 -
                  (GUIDED_TOUR[tourIdx].view === "dashboard" ? dashScrollTop : 0),
                left: GUIDED_TOUR[tourIdx].dot.left - 10,
                width: 20,
                height: 20,
                borderRadius: "50%",
                background: "color-mix(in srgb, var(--hcb-0d7377) 15%, transparent)",
                border: "2px solid var(--hcl-0d7377)",
              }}
            >
              <motion.div
                animate={{ scale: [1, 2.5, 1], opacity: [0.5, 0, 0.5] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                style={{
                  position: "absolute",
                  inset: -4,
                  borderRadius: "50%",
                  border: "1.5px solid color-mix(in srgb, var(--hcl-0d7377) 40%, transparent)",
                }}
              />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      )}

      {/* Bottom Status Bar */}
      <div className="grid grid-cols-3 divide-x divide-[var(--hcl-e1ebe8)] border-t border-[var(--hcl-e1ebe8)] bg-surface-raised py-4 text-center shrink-0">
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)]">
            Overall Progress
          </div>
          <div className="mt-0.5 text-[15px] font-black text-[var(--hcf-162126)]">
            {Math.round((totalDone / totalSteps) * 100)}%
          </div>
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)]">
            Steps Done
          </div>
          <div className="mt-0.5 text-[15px] font-black text-[var(--hcf-162126)]">
            {totalDone} / {totalSteps}
          </div>
        </div>
        <div>
          <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--hcf-6b8097)]">
            Demo Mode
          </div>
          <div className="mt-0.5 text-[15px] font-black text-[var(--hcf-0d7377)]">Free Preview</div>
        </div>
      </div>
    </div>
  );
}

// ── tools ──
const featuredTools = [
  {
    id: "strength",
    icon: Brain,
    iconSize: 20,
    label: "Case Strength Analyzer",
    bg: "var(--hcb-f5f3ff)",
    fg: "var(--hcf-7c3aed)",
    border: "var(--hcl-ddd6fe)",
    iconSrc: "/icons/case-strength-analyser.svg",
  },
  {
    id: "action",
    icon: LifeBuoy,
    iconSize: 20,
    label: "221(g) Action Planner",
    bg: "var(--hcb-ecfdf5)",
    fg: "var(--hcf-059669)",
    border: "var(--hcl-d1fae5)",
    iconSrc: "/icons/221g-action-plan.svg",
  },
  // {
  //   id: "path",
  //   icon: Compass,
  //   iconSize: 18,
  //   label: "Visa Path Finder",
  //   bg: "var(--hcb-fff7ed)",
  //   fg: "var(--hcf-ea580c)",
  //   border: "var(--hcl-ffedd5)",
  //   iconSrc: "/icons/visa-path-finder.svg",
  // },
  {
    id: "interview",
    icon: MessageSquare,
    iconSize: 18,
    label: "Interview Prep",
    bg: "var(--hcb-eff6ff)",
    fg: "var(--hcf-2563eb)",
    border: "var(--hcl-dbeafe)",
    iconSrc: "/icons/interview-prep.svg",
  },
  {
    id: "sponsorship",
    icon: Calculator,
    iconSize: 20,
    label: "Sponsorship Calculator",
    bg: "var(--hcb-fff1f2)",
    fg: "var(--hcf-e11d48)",
    border: "var(--hcl-ffe4e6)",
    iconSrc: "/icons/sponsorship-calculator.svg",
  },
  {
    id: "dq",
    icon: Clock,
    iconSize: 20,
    label: "DQ Status Check",
    bg: "var(--hcb-fdf4ff)",
    fg: "var(--hcf-c026d3)",
    border: "var(--hcl-fae8ff)",
    iconSrc: "/icons/dq-case-tracker.svg",
  },
  // {
  //   id: "bulletin",
  //   icon: Calendar,
  //   iconSize: 19,
  //   label: "Visa Bulletin Monitor",
  //   bg: "var(--hcb-f0fdfa)",
  //   fg: "var(--hcf-0d9488)",
  //   border: "var(--hcl-ccfbf1)",
  //   iconSrc: "/icons/visa-bulletin-monitor.svg",
  // },
  {
    id: "photo",
    icon: Camera,
    iconSize: 18,
    label: "Photo Booth",
    bg: "var(--hcb-fefce8)",
    fg: "var(--hcf-ca8a04)",
    border: "var(--hcl-fef9c3)",
    iconSrc: "/icons/photo-booth.svg",
  },
  {
    id: "pdf",
    icon: Files,
    iconSize: 19,
    label: "PDF Tool Kit",
    bg: "var(--hcb-f0f9ff)",
    fg: "var(--hcf-0369a1)",
    border: "var(--hcl-bae6fd)",
    iconSrc: "/icons/pdf-toolbox.svg",
  },
  {
    id: "snap",
    icon: PenTool,
    iconSize: 18,
    label: "Snap & Sign",
    bg: "var(--hcb-eef2ff)",
    fg: "var(--hcf-4f46e5)",
    border: "var(--hcl-c7d2fe)",
    iconSrc: "/icons/snap-and-sign.svg",
  },
  {
    id: "filler",
    icon: Wand2,
    iconSize: 20,
    label: "Smart Form Filler",
    bg: "var(--hcb-fff7ed)",
    fg: "var(--hcf-c2410c)",
    border: "var(--hcl-fed7aa)",
    iconSrc: "/icons/smart-form-filler.svg",
  },
];

const toolContent: Record<string, any> = {
  strength: {
    eyebrow: "Case Review",
    title: "Case Strength Analyzer",
    headline: "Know if your case is ready before the officer does.",
    subtext: "Review your evidence, spot the gaps, and fix them before you submit, not after.",
    benefits: [
      "Evidence gaps flagged instantly",
      "Domicile & financial check",
      "Fix list included",
    ],
  },
  action: {
    eyebrow: "Post-Interview",
    title: "221(g) Action Planner",
    headline: "Got a 221(g)? Here's exactly what to do next.",
    subtext: "Step-by-step response guide, right documents, right format, right place.",
    benefits: [
      "Not a denial, act fast",
      "Document checklist included",
      "Embassy-specific guidance",
    ],
  },
  // path: {
  //   eyebrow: "Getting Started",
  //   title: "Visa Path Finder",
  //   headline: "5 questions. One clear starting point.",
  //   subtext:
  //     "Confirm IR-1 is your path and get your first action — no legal knowledge needed.",
  //   benefits: [
  //     "Confirm IR-1 eligibility",
  //     "Know who files what",
  //     "Instant next step",
  //   ],
  // },
  interview: {
    eyebrow: "Preparation",
    title: "Interview Prep",
    headline: "Walk into ISL prepared, not guessing.",
    subtext: "Real Islamabad embassy questions, real model answers, built for IR-1 spouses.",
    benefits: [
      "50+ real ISL questions",
      "Relationship & domicile focus",
      "Officer pattern insights",
    ],
  },
  sponsorship: {
    eyebrow: "Financial Check",
    title: "Sponsorship Calculator",
    headline: "Does your income qualify? Find out in 60 seconds.",
    subtext: "Check I-864 threshold, pick the right form, and see if a joint sponsor is needed.",
    benefits: ["2025 guidelines updated", "I-864 vs I-864EZ", "Joint sponsor check"],
  },
  dq: {
    eyebrow: "Scheduling",
    title: "DQ Status Check",
    headline: "See where the ISL scheduling queue stands today.",
    subtext:
      "Check which DQ months are being called and estimate when your interview window opens.",
    benefits: ["Live scheduling month", "ISL embassy data", "Estimate your wait"],
  },
  // bulletin: {
  //   eyebrow: "Priority Date",
  //   title: "Visa Bulletin Monitor",
  //   headline: "IR-1 is always current. But yours might not be.",
  //   subtext:
  //     "Track your priority date against the latest monthly Visa Bulletin cutoffs.",
  //   benefits: [
  //     "Monthly bulletin updates",
  //     "Priority date tracker",
  //     "Current or waiting?",
  //   ],
  // },
  photo: {
    eyebrow: "Photo Requirement",
    title: "Photo Booth",
    headline: "Compliant visa photo. Without the studio visit.",
    subtext: "Upload any photo, get a 2×2 inch, white background, embassy-ready result.",
    benefits: ["Auto-crop & format", "Meets USCIS standards", "Download in seconds"],
  },
  pdf: {
    eyebrow: "Document Tools",
    title: "PDF Tool Kit",
    headline: "NVC rejects big files. We fix that.",
    subtext: "Merge, compress, and convert your documents to meet CEAC's strict 2MB upload limit.",
    benefits: ["Under 2MB guaranteed", "Merge multiple files", "PDF & JPG ready"],
  },
  snap: {
    eyebrow: "Signatures",
    title: "Snap & Sign",
    headline: "Every document needs a signature. Make yours in seconds.",
    subtext: "Draw, type, or upload your signature, download as PNG and drop it anywhere.",
    benefits: ["Works on any form or doc", "Transparent PNG download", "Mobile & desktop ready"],
  },
  filler: {
    eyebrow: "Form Completion",
    title: "Smart Form Filler",
    headline: "I-130 done in minutes. Not hours.",
    subtext: "Fill your details once and get a completed, submission-ready PDF, no blank fields.",
    benefits: ["I-130, DS-260, I-864", "Pakistan-specific defaults", "Review before you submit"],
  },
};

// ── constants ─────────────────────────────────────────────────────────────────

const ITEM_W = 108;
const GAP = 20;
const STRIDE = ITEM_W + GAP;
const DURATION = 28;

// ── carousel: CSS auto-scroll, pauses on hover ────────────────────────────────

function ToolCarousel({
  activeIdx,
  onSelect,
  onHoverChange,
}: {
  activeIdx: number;
  onSelect: (idx: number) => void;
  onHoverChange: (h: boolean) => void;
}) {
  const N = featuredTools.length;
  const COPIES = 20;
  const totalStep = useRef(10 * N); // start at copy 10, icon 0
  const prevIdx = useRef(activeIdx);
  const [offset, setOffset] = useState(() => 300 - (GAP + 10 * N * STRIDE + ITEM_W / 2));
  const [animated, setAnimated] = useState(true);

  useEffect(() => {
    if (activeIdx === prevIdx.current) return;
    // Advance by correct steps forward (handles wrap-around 10→0)
    const diff = (activeIdx - prevIdx.current + N) % N;
    totalStep.current += diff || N;
    prevIdx.current = activeIdx;
    setAnimated(true);
    setOffset(300 - (GAP + totalStep.current * STRIDE + ITEM_W / 2));
  }, [activeIdx, N]);

  const items = Array.from({ length: COPIES }, () => featuredTools).flat();

  return (
    <div
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        width: "100%",
        height: 138,
        overflow: "hidden",
        borderTop: "1px solid var(--hcl-e8edf2)",
        background: "linear-gradient(to bottom, var(--surface-raised), var(--surface))",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: GAP,
          paddingLeft: GAP,
          height: "100%",
          transform: `translateX(${offset}px)`,
          transition: animated ? "transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)" : "none",
          willChange: "transform",
        }}
      >
        {items.map((tool, idx) => {
          const toolIdx = idx % N;
          const isActive = toolIdx === activeIdx;
          const Icon = tool.icon;
          return (
            <div
              key={idx}
              onClick={() => onSelect(toolIdx)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 9,
                width: ITEM_W,
                flexShrink: 0,
                cursor: "pointer",
              }}
            >
              {/* Icon box — pops when active */}
              <div
                style={{
                  width: 54,
                  height: 54,
                  minWidth: 54,
                  minHeight: 54,
                  borderRadius: 16,
                  background: tool.fg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: isActive ? "scale(1.13)" : "scale(1)",
                  transition: "transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1)",
                  outline: isActive ? `3px solid ${tool.fg}` : "none",
                  outlineOffset: isActive ? "3px" : "0",
                  boxShadow: isActive ? `0 8px 24px ${tool.fg}55` : "none",
                }}
              >
                <Icon size={tool.iconSize} color="white" strokeWidth={1.75} />
              </div>
              {/* Fixed-height label so all icons sit at same level */}
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: isActive ? 900 : 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.07em",
                  color: isActive ? tool.fg : "var(--hcf-5a6a72)",
                  textAlign: "center",
                  lineHeight: 1.3,
                  width: 90,
                  height: 26,
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "center",
                  pointerEvents: "none",
                  transition: "color 0.3s",
                }}
              >
                {tool.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function IndividualToolsScene() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeIdxRef = useRef(0);

  const goTo = useCallback((idx: number) => {
    const next = ((idx % featuredTools.length) + featuredTools.length) % featuredTools.length;
    activeIdxRef.current = next;
    setVisible(false);
    window.setTimeout(() => {
      setActiveIdx(next);
      setVisible(true);
    }, 220);
  }, []);

  const startAutoPlay = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      goTo(activeIdxRef.current + 1);
    }, 4500);
  }, [goTo]);

  useEffect(() => {
    if (hovered) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    startAutoPlay();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [hovered, startAutoPlay]);

  const handleSelect = useCallback(
    (idx: number) => {
      goTo(idx);
      if (!hovered) startAutoPlay();
    },
    [goTo, hovered, startAutoPlay]
  );

  const tool = featuredTools[activeIdx];
  const content = toolContent[tool.id];

  return (
    <div
      style={{
        width: 600,
        height: 460,
        borderRadius: 32,
        background: "white",
        border: "1px solid var(--hcl-dde8e6)",
        boxShadow: "none",
        position: "relative",
        margin: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* ── Top bar ── */}
      <div
        style={{
          height: 48,
          flexShrink: 0,
          background: tool.fg,
          display: "flex",
          alignItems: "center",
          padding: "0 18px",
          transition: "background 0.4s ease",
        }}
      >
        <div style={{ flex: 1, textAlign: "center" }}>
          <div
            style={{
              fontSize: 8,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "color-mix(in srgb, var(--surface-raised) 65%, transparent)",
            }}
          >
            {content.eyebrow}
          </div>
          <div style={{ fontSize: 13, fontWeight: 900, color: "white" }}>{content.title}</div>
        </div>
        <a
          href="#"
          onClick={(e) => e.preventDefault()}
          style={{
            flexShrink: 0,
            background: "white",
            color: tool.fg,
            borderRadius: 20,
            padding: "5px 14px",
            fontSize: 10.5,
            fontWeight: 800,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          Open Tool <ArrowRight size={10} strokeWidth={2.5} />
        </a>
      </div>

      {/* ── Ad content ── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left: visual panel */}
        <div
          style={{
            width: 195,
            flexShrink: 0,
            position: "relative",
            overflow: "hidden",
            background: tool.bg,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "10px 16px 138px",
            transition: "background 0.4s ease",
          }}
        >
          {/* Decorative circles */}
          <div
            style={{
              position: "absolute",
              top: -40,
              right: -40,
              width: 130,
              height: 130,
              borderRadius: "50%",
              background: `${tool.fg}08`,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: -25,
              left: -25,
              width: 90,
              height: 90,
              borderRadius: "50%",
              background: `${tool.fg}06`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "40%",
              left: "60%",
              width: 50,
              height: 50,
              borderRadius: "50%",
              background: `${tool.fg}05`,
            }}
          />

          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: 24,
              background: tool.border,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 14,
              boxShadow: `0 12px 32px ${tool.fg}15`,
            }}
          >
            {(() => {
              const Icon = tool.icon;
              return <Icon size={36} color={tool.fg} strokeWidth={1.5} />;
            })()}
          </div>

          {/* Tool label */}
          <div
            style={{
              fontSize: 10,
              fontWeight: 900,
              color: tool.fg,
              textAlign: "center",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              lineHeight: 1.4,
              position: "relative",
            }}
          >
            {tool.label}
          </div>
        </div>

        {/* Right: headline + benefits */}
        <div
          style={{
            flex: 1,
            padding: "10px 32px 138px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            textAlign: "center",
            opacity: visible ? 1 : 0,
            transform: visible ? "translateY(0)" : "translateY(8px)",
            transition: "opacity 0.28s ease, transform 0.28s ease",
          }}
        >
          {/* Headline */}
          <h2
            style={{
              fontSize: 20,
              fontWeight: 900,
              color: "var(--text-strong)",
              lineHeight: 1.25,
              marginBottom: 12,
              letterSpacing: "-0.01em",
            }}
          >
            {content.headline}
          </h2>

          {/* Subtext */}
          <p
            style={{
              fontSize: 13,
              color: "var(--text-subtle)",
              lineHeight: 1.6,
              marginBottom: 22,
              maxWidth: 320,
            }}
          >
            {content.subtext}
          </p>

          {/* Benefits */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 9,
              width: "fit-content",
              alignItems: "flex-start",
            }}
          >
            {content.benefits.map((b: string) => (
              <div key={b} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    background: tool.bg,
                    border: `1.5px solid ${tool.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Check size={10} color={tool.fg} strokeWidth={3} />
                </div>
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "var(--text-default)",
                    textAlign: "left",
                  }}
                >
                  {b}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Carousel ── */}
      <ToolCarousel activeIdx={activeIdx} onSelect={handleSelect} onHoverChange={setHovered} />
    </div>
  );
}

// Interactive Clock Widget Component
function InteractiveClockWidget() {
  const clockRef = useRef<HTMLDivElement>(null);
  const [angle, setAngle] = useState(60);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true);

  const springAngle = useSpring(60, { stiffness: 30, damping: 15, mass: 1 });

  // Calculate time from angle (angle represents full 12-hour rotation = 720 minutes)
  const totalMinutes = Math.floor((angle / 360) * 12 * 60);
  let h = Math.floor(totalMinutes / 60) || 12;
  let m = totalMinutes % 60;
  m = Math.round(m / 5) * 5;
  if (m === 60) {
    m = 0;
    h = h === 12 ? 1 : h + 1;
  }

  // Minute hand: Each minute = 6 degrees (360 / 60 minutes)
  const minuteHandAngle = m * 6;

  // Hour hand: Each hour = 30 degrees (360 / 12 hours) + each minute adds 0.5 degrees (30 / 60)
  const hourHandAngle = (h % 12) * 30 + m * 0.5;

  const minuteHandRotate = useSpring(minuteHandAngle, {
    stiffness: 30,
    damping: 15,
    mass: 1,
  });
  const hourHandRotate = useSpring(hourHandAngle, {
    stiffness: 30,
    damping: 15,
    mass: 1,
  });

  useEffect(() => {
    springAngle.set(angle);
    minuteHandRotate.set(minuteHandAngle);
    hourHandRotate.set(hourHandAngle);
  }, [angle, minuteHandAngle, hourHandAngle, springAngle, minuteHandRotate, hourHandRotate]);

  useEffect(() => {
    const t = window.setTimeout(() => setShowHint(false), 3600);
    return () => window.clearTimeout(t);
  }, []);

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    if (!clockRef.current) return;
    const rect = clockRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    const rad = Math.atan2(e.clientY - centerY, e.clientX - centerX);
    let deg = (rad * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;

    const fineSnap = 6;
    deg = Math.round(deg / fineSnap) * fineSnap;

    setAngle(deg);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    setShowHint(false);
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const rad = Math.atan2(e.clientY - centerY, e.clientX - centerX);
    let deg = (rad * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const fineSnap = 6;
    deg = Math.round(deg / fineSnap) * fineSnap;
    setAngle(deg);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const timeStr = `${h}:${m.toString().padStart(2, "0")}`;

  const CLOCK_RADIUS = 130;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 1.2, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex flex-col items-center justify-center gap-8 w-full"
    >
      {/* Soft split glow behind clock - pale blue left, warm cream right */}
      <motion.div
        animate={{ scale: [1, 1.04, 1], opacity: [0.72, 0.98, 0.72] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] blur-[58px] rounded-full pointer-events-none"
        style={{
          background:
            "linear-gradient(90deg, color-mix(in srgb, var(--hcb-d8ecfb) 98%, transparent) 0%, color-mix(in srgb, var(--hcb-d8ecfb) 98%, transparent) 48%, color-mix(in srgb, var(--hcb-fcf3d2) 98%, transparent) 52%, color-mix(in srgb, var(--hcb-fcf3d2) 98%, transparent) 100%)",
        }}
      />

      <motion.div
        animate={{
          y: isHovered || isDragging ? -6 : 0,
          boxShadow:
            isHovered || isDragging
              ? "0 48px 96px color-mix(in srgb, var(--hcf-08363a) 22%, transparent), inset 0 1px 2px color-mix(in srgb, var(--surface-raised) 95%, transparent), inset 0 -3px 8px color-mix(in srgb, var(--text-strong) 8%, transparent)"
              : "0 24px 56px color-mix(in srgb, var(--hcf-0b666a) 16%, transparent), inset 0 1px 3px color-mix(in srgb, var(--surface-raised) 80%, transparent), inset 0 -2px 6px color-mix(in srgb, var(--text-strong) 4%, transparent)",
        }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        ref={clockRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerMove={handlePointerMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => {
          setIsHovered(false);
          setIsDragging(false);
        }}
        className={`relative flex items-center justify-center touch-none bg-gradient-to-b from-white via-[var(--hcb-f8fbfc)] to-white/98 backdrop-blur-sm ring-1 ring-[var(--hcl-0b666a)]/10 rounded-full group z-20 ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
        style={{ width: CLOCK_RADIUS * 2, height: CLOCK_RADIUS * 2 }}
      >
        {/* Shimmer sweep effect on hover */}
        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-[-100%] w-[50%] h-[200%] bg-gradient-to-r from-transparent via-white/60 to-transparent -rotate-45 group-hover:left-[200%] transition-all duration-1000 ease-in-out" />
        </div>

        {/* Outer polished ring */}
        <div className="absolute inset-0 rounded-full border border-white/80 shadow-[inset_0_1px_2px_rgba(255,255,255,0.9),inset_0_-1px_2px_rgba(0,0,0,0.02)] pointer-events-none" />

        {/* Inner depth ring */}
        <div className="absolute inset-3 rounded-full border-[1.5px] border-white/50 shadow-[inset_0_6px_20px_rgba(0,0,0,0.05)] pointer-events-none" />
        <div className="absolute inset-[14px] rounded-full border-[0.5px] border-[var(--hcl-0b666a)]/8 pointer-events-none" />

        {/* Premium Dial Markers */}
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className={`absolute rounded-full ${
              i % 3 === 0
                ? "w-[2.8px] h-5 bg-gradient-to-b from-[var(--hcb-041f23)] to-[var(--hcb-082d31)] shadow-[0_2px_8px_rgba(8,54,58,0.16),inset_0_1px_1px_rgba(255,255,255,0.4)]"
                : "w-[1.6px] h-3.5 bg-[var(--hcb-0b666a)]/70 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
            }`}
            style={{
              transform: `rotate(${i * 30}deg) translateY(-${CLOCK_RADIUS * 0.72}px)`,
            }}
          />
        ))}

        <AnimatePresence>
          {showHint && !isDragging && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="absolute top-6 left-1/2 -translate-x-1/2 rounded-full border border-[var(--hcl-0b666a)]/20 bg-surface-raised/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--hcf-0b666a)] shadow-[0_8px_20px_rgba(11,102,106,0.14)]"
            >
              Drag to set
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hands Container */}
        <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
          <div
            className="absolute w-[1.5px] rounded-full bg-[var(--hcb-0b666a)]/15 origin-bottom shadow-[inset_0_1px_2px_rgba(11,102,106,0.1)]"
            style={{
              height: CLOCK_RADIUS * 0.6,
              bottom: "50%",
              transform: `rotate(180deg)`,
            }}
          />

          {/* Minute Hand */}
          <motion.div
            className="absolute origin-bottom filter drop-shadow-[0_8px_16px_rgba(8,54,58,0.40)]"
            style={{
              height: CLOCK_RADIUS * 0.58,
              bottom: "50%",
              rotate: minuteHandRotate,
            }}
          >
            <div className="w-[3px] h-full rounded-full bg-gradient-to-t from-[var(--hcb-06292d)] via-[var(--hcb-0b7a7f)] to-[var(--hcb-0ea5a8)] shadow-[inset_0_-1px_2px_rgba(0,0,0,0.2)]" />
            <div className="absolute -top-1 -left-[1.5px] w-[6px] h-[6px] rounded-full bg-[var(--hcb-f8fdff)] border border-[var(--hcl-0a3c40)] shadow-[0_2px_6px_rgba(8,54,58,0.24)]" />
          </motion.div>

          {/* Hour Hand */}
          <motion.div
            className="absolute origin-bottom"
            style={{
              height: CLOCK_RADIUS * 0.36,
              bottom: "50%",
              rotate: hourHandRotate,
            }}
          >
            <div className="w-[4.4px] h-full rounded-full bg-gradient-to-t from-[var(--hcb-03181b)] via-[var(--hcb-0a4e53)] to-[var(--hcb-0b7a7f)] shadow-[inset_0_-1px_2px_rgba(0,0,0,0.26)]" />
          </motion.div>

          {/* Premium Center Pin Stack */}
          <div className="absolute w-5 h-5 rounded-full bg-gradient-to-b from-white to-[var(--hcb-f0f8f9)] shadow-[0_4px_12px_rgba(0,0,0,0.12),inset_0_2px_4px_rgba(255,255,255,1)] z-20 flex items-center justify-center border-2 border-white">
            <div className="w-2 h-2 rounded-full bg-gradient-to-b from-[var(--hcb-0b666a)] to-[var(--hcb-041f23)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]" />
          </div>
        </div>
      </motion.div>

      {/* Enhanced Floating Time Display */}
      <motion.div
        animate={{ y: isHovered ? -3 : 0, scale: isHovered ? 1.02 : 1 }}
        className="bg-gradient-to-b from-white via-white to-[var(--hcb-f8fbfc)] backdrop-blur-md border border-white/80 px-6 py-4 rounded-[20px] shadow-[0_16px_48px_rgba(11,102,106,0.14),inset_0_1px_2px_rgba(255,255,255,1)] z-20 relative overflow-hidden group"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 pointer-events-none" />
        <span className="text-[32px] font-bold text-[var(--hcf-041f23)] tracking-tight font-['Inter',sans-serif] select-none">
          {timeStr}{" "}
          <span className="text-xs font-semibold text-[var(--hcf-0b666a)]/75 uppercase ml-2 tracking-widest">
            EST
          </span>
        </span>
      </motion.div>
    </motion.div>
  );
}

export function ConsultationBanner({ onConsultationClick }: { onConsultationClick: () => void }) {
  const reduceMotion = useReducedMotion();
  const helpWith = [
    "Talk through your exact case",
    "Clarity on the roadmap & timelines",
    "Understand document preparation",
    "Get expert, tailored guidance",
  ];
  const leaveWith = [
    "A clear, defined next step",
    "Better case understanding",
    "Confidence on preparation",
    "Actionable, strategic direction",
  ];
  const cardSections = [
    {
      label: "WHAT WE DISCUSS",
      title: "Case clarity",
      description: "Practical guidance on exactly what will move your case forward.",
      accent: "var(--hcf-0b666a)",
      bg: "color-mix(in srgb, var(--hcb-f5faf8) 96%, transparent)",
      pillBg: "color-mix(in srgb, var(--hcb-0b666a) 8%, transparent)",
      textColor: "var(--hcf-0f1f2a)",
      labelColor: "var(--hcf-0b666a)",
      number: "01",
      items: helpWith,
      baseDelay: 0.6,
    },
    {
      label: "WHAT YOU LEAVE WITH",
      title: "A real next move",
      description: "A clearer decision and a tight plan for the next steps.",
      accent: "var(--hcf-b07d5b)",
      bg: "color-mix(in srgb, var(--hcb-f9f8f6) 96%, transparent)",
      pillBg: "color-mix(in srgb, var(--hcb-b07d5b) 10%, transparent)",
      textColor: "var(--hcf-0f1f2a)",
      labelColor: "var(--hcf-b07d5b)",
      number: "02",
      items: leaveWith,
      baseDelay: 0.75,
    },
  ];

  return (
    <section
      aria-labelledby="consultation-heading"
      className="relative overflow-hidden"
      style={{
        background: "transparent",
      }}
    >
      {/* Background decorations removed for seamless transition */}

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative mx-auto w-full px-10 xl:px-12 z-10 grid grid-cols-1 lg:grid-cols-[1.42fr_0.58fr] gap-14 lg:gap-20 xl:gap-28 items-center"
        style={{
          maxWidth: 1360,
          paddingTop: "clamp(48px,7vh,96px)",
          paddingBottom: "clamp(48px,7vh,96px)",
        }}
      >
        {/* LEFT SIDE: Hero + Cards */}
        <div className="flex flex-col">
          {/* Hero Section */}
          <div className="flex flex-col items-start">
            {/* Badge with animated dot */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-surface-raised/50 backdrop-blur-md border border-white/80 mb-8 shadow-[0_4px_12px_rgba(11,102,106,0.06),inset_0_1px_0_rgba(255,255,255,0.8)]"
            >
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.7, 1, 0.7] }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="w-1.5 h-1.5 rounded-full bg-[var(--hcb-0b666a)]"
              />
              <span className="text-[10px] uppercase tracking-[0.25em] text-[var(--hcf-0b666a)] font-bold">
                One-On-One Guidance
              </span>
            </motion.div>

            {/* Animated Title with line-by-line reveal */}
            <h2
              id="consultation-heading"
              className="mt-4 mb-0 max-w-full font-extrabold text-[var(--hcf-162126)] md:max-w-[640px] lg:max-w-none"
              style={{
                fontSize: "clamp(30px,4.2vw,60px)",
                lineHeight: 1.0,
              }}
            >
              You don&apos;t have to do it{" "}
              <span className="inline-block text-[var(--hcf-0b666a)]">alone.</span>
            </h2>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-4 mb-0 max-w-full text-[var(--hcf-4a5c62)] md:max-w-[540px] lg:max-w-none"
              style={{
                fontSize: "clamp(14px,1.15vw,17px)",
                lineHeight: 1.68,
              }}
            >
              If the roadmap feels like too much or a tool isn&apos;t enough, book a consultation
              for tailored clarity on your immigration case.
            </motion.p>
          </div>

          {/* Two-card illustrated grid */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:gap-10"
          >
            {cardSections.map((card) => (
              <div
                key={card.title}
                className="group relative overflow-hidden rounded-2xl p-5 sm:p-6 shadow-[0_12px_30px_rgba(15,23,42,0.06)] transition-all duration-300"
                style={{
                  background: `radial-gradient(circle at 70% 20%, white 0%, ${card.bg} 100%)`,
                }}
              >
                {/* Subtle concentric rings behind badge (reduced) */}
                <div className="absolute -right-16 -top-16 size-72 opacity-[0.02] pointer-events-none transition-transform duration-700 group-hover:scale-105">
                  {[...Array(12)].map((_, i) => (
                    <div
                      key={i}
                      className="absolute inset-0 rounded-full border border-white/30"
                      style={{ transform: `scale(${1 - i * 0.08})` }}
                    />
                  ))}
                </div>

                <div className="relative flex items-start justify-between gap-6">
                  <div className="flex-1">
                    <p
                      className="text-[10px] font-black uppercase tracking-[0.25em] mb-3"
                      style={{ color: card.labelColor }}
                    >
                      {card.label}
                    </p>
                    <div className="h-[0.5px] w-full bg-black/10 mb-8" />
                    <h3
                      className="text-[20px] font-bold tracking-tight leading-tight"
                      style={{ color: card.textColor }}
                    >
                      {card.title}
                    </h3>
                  </div>

                  {/* Large 3D Badge */}
                  <div
                    className="relative flex size-12 shrink-0 items-center justify-center rounded-full text-base font-black text-white shadow-[0_12px_28px_rgba(0,0,0,0.18),inset_0_2px_4px_rgba(255,255,255,0.3)]"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${card.accent}ee 0%, ${card.accent} 100%)`,
                    }}
                  >
                    <div className="absolute inset-0 rounded-full bg-linear-to-br from-white/20 to-transparent pointer-events-none" />
                    {card.number}
                  </div>
                </div>

                <p
                  className="mt-4 mb-6 text-[14px] leading-relaxed opacity-75 font-medium max-w-none"
                  style={{ color: card.textColor }}
                >
                  {card.description}
                </p>

                <div className="relative space-y-4">
                  {card.items.map((item, i) => (
                    <motion.div
                      initial={{ opacity: 0, x: -12 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{
                        duration: 0.6,
                        delay: card.baseDelay + i * 0.1,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      key={item}
                      className="flex items-center gap-3 rounded-md p-2 pr-4 transition-all duration-200"
                      style={{ background: card.pillBg }}
                    >
                      {/* Bead-like number icon */}
                      <div
                        className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white shadow-[0_3px_8px_rgba(0,0,0,0.12),inset_0_1px_1px_rgba(255,255,255,0.35)]"
                        style={{
                          background: `radial-gradient(circle at 35% 35%, ${card.accent}dd 0%, ${card.accent} 100%)`,
                        }}
                      >
                        <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/25 to-transparent pointer-events-none" />
                        {(i + 1).toString().padStart(2, "0")}
                      </div>
                      <span
                        className="text-[14px] font-bold tracking-tight"
                        style={{ color: card.textColor }}
                      >
                        {item}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* RIGHT SIDE: Clock & CTA */}
        <motion.div
          initial={{ opacity: 0, x: 12 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center justify-center w-full relative"
        >
          {/* Subtle connecting line */}
          <div className="absolute top-[40%] bottom-[20%] w-[1px] bg-gradient-to-b from-transparent via-[var(--hcb-0b666a)]/20 to-transparent -z-10" />

          {/* Availability Header */}
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1, delay: 0.6 }}
            className="flex flex-col items-center mb-10 gap-4"
          >
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-raised/60 backdrop-blur-md border border-[var(--hcl-0b666a)]/20 shadow-[0_2px_12px_rgba(11,102,106,0.1),inset_0_1px_0_rgba(255,255,255,0.8)]">
              <div className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--hcb-0b666a)] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--hcb-0b666a)]"></span>
              </div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--hcf-2c3e3f)] font-bold">
                Availability
              </span>
            </div>
            <p className="text-[13px] text-[var(--hcf-4a5d5e)] font-medium text-center max-w-[240px] leading-relaxed">
              Scheduled around your convenience. Choose what works best for you.
            </p>
          </motion.div>

          {/* Clock Widget */}
          <InteractiveClockWidget />

          {/* CTA Button */}
          <button
            onClick={onConsultationClick}
            className="mt-14 inline-flex min-h-11 w-full max-w-[280px] items-center justify-center gap-2 rounded-[13px] border border-[var(--hcl-0d7377)] bg-[var(--hcb-0d7377)] px-5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(13,115,119,0.22)] backdrop-blur-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--hcl-0d7377)]/20"
          >
            Book a Consultation
            <ArrowRight className="size-4" />
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}

export function ConsultationPreviewVisual() {
  const topics = [
    { label: "Case questions", icon: FolderOpen },
    { label: "Next-step guidance", icon: Signpost },
    { label: "Document preparation", icon: Layers },
    { label: "Interview / process clarity", icon: Mic },
  ];
  const slots = ["Tue · 2:30 PM", "Wed · 11:00 AM", "Thu · 4:00 PM"];
  const outcomes = [
    { label: "A clearer next step", icon: Compass },
    { label: "Better understanding of your case", icon: Lightbulb },
    { label: "Confidence about what to prepare", icon: ThumbsUp },
  ];

  return (
    <div className="flex items-center justify-center lg:items-center lg:justify-start lg:grid lg:gap-4 md:grid-cols-[minmax(0,1fr)_254px] md:gap-5 lg:grid-cols-[minmax(0,460px)_254px] mt-6 lg:mt-8">
      <div className="rounded-[20px] border border-[color-mix(in srgb, var(--hcl-28323c) 8%, transparent)] bg-[color-mix(in srgb, var(--hcb-f8f5f0) 95%, transparent)] p-6 shadow-[0_16px_30px_rgba(37,41,46,0.08)] sm:p-[26px]">
        <span className="mb-5 inline-flex h-[30px] items-center rounded-full bg-[var(--hcb-cfeee3)] px-3.5 text-[11px] font-bold uppercase tracking-[0.03em] text-[var(--hcf-24564c)]">
          One-on-one guidance
        </span>
        <h3 className="mb-7 text-[30px] font-black leading-none tracking-[-0.035em] text-[var(--hcf-12233a)] sm:text-[32px]">
          IR-1 Consultation
        </h3>
        <div className="flex flex-col gap-3">
          {topics.map(({ label, icon: Icon }) => (
            <div
              key={label}
              className="grid min-h-[64px] grid-cols-[42px_1fr_24px] items-center gap-3 rounded-[14px] border border-[color-mix(in srgb, var(--hcl-222c37) 6%, transparent)] bg-surface-raised/50 px-4"
            >
              <span className="flex size-[42px] items-center justify-center text-[var(--hcf-154f50)]">
                <Icon className="size-8" strokeWidth={1.8} />
              </span>
              <span className="text-lg font-medium leading-tight text-[var(--hcf-111c29)]">{label}</span>
              <span className="flex size-6 items-center justify-center rounded-full bg-[var(--hcb-4f9a71)] text-white">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-[18px] border border-[color-mix(in srgb, var(--hcl-28323c) 8%, transparent)] bg-[color-mix(in srgb, var(--hcb-f8f5f0) 95%, transparent)] p-5 shadow-[0_16px_30px_rgba(37,41,46,0.08)]">
          <div className="mb-4 flex items-center gap-2.5">
            <Calendar className="size-[22px] text-[var(--hcf-154f50)]" strokeWidth={1.8} />
            <h4 className="m-0 text-[17px] font-black uppercase tracking-[-0.01em] text-[var(--hcf-101b27)]">
              Availability
            </h4>
          </div>
          <p className="mb-3 text-[13px] text-[var(--hcf-6b7785)]">
            Scheduled around your convenience. Choose what works best for you.
          </p>
          <div className="flex flex-col gap-3">
            {slots.map((slot) => (
              <div
                key={slot}
                className="flex h-[44px] items-center rounded-[999px] border border-[color-mix(in srgb, var(--hcl-222c37) 4%, transparent)] bg-[var(--hcb-ebe8e1)]/70 px-4 text-[15px] font-medium text-[var(--hcf-111827)]"
              >
                {slot}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[18px] border border-[color-mix(in srgb, var(--hcl-28323c) 8%, transparent)] bg-[color-mix(in srgb, var(--hcb-f8f5f0) 95%, transparent)] p-5 shadow-[0_16px_30px_rgba(37,41,46,0.08)]">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h4 className="m-0 text-[18px] font-black leading-tight tracking-[-0.02em] text-[var(--hcf-111827)]">
              What you&apos;ll leave with
            </h4>
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                background: "var(--hcb-fef3c7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 10,
                  height: 10,
                  background: "var(--hcb-d97706)",
                  borderRadius: 2,
                }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            {outcomes.map(({ label, icon: Icon }) => (
              <div key={label} className="grid grid-cols-[30px_1fr] items-start gap-3">
                <span className="flex size-[30px] items-center justify-center text-[var(--hcf-154f50)]">
                  <Icon className="size-7" strokeWidth={1.8} />
                </span>
                <span className="text-[15px] font-medium leading-snug text-[var(--hcf-111827)]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StepDocsDemo({ onComplete }: { onComplete: () => void }) {
  const [docStatus, setDocStatus] = useState<Record<string, string>>({
    doc_citizenship: "not-started",
    doc_passport_ben: "not-started",
    doc_nikah_nama: "not-started",
    doc_mrc: "not-started",
  });

  const docs = [
    {
      id: "doc_citizenship",
      name: "Proof of U.S. Citizenship",
      subtitle: "Establishes the petitioner's right to file",
      icon: <ShieldCheck className="size-5" />,
    },
    {
      id: "doc_passport_ben",
      name: "Beneficiary Passport",
      subtitle: "Pakistan passport of the immigrant spouse",
      icon: <User className="size-5" />,
    },
    {
      id: "doc_nikah_nama",
      name: "Nikah Nama (Original)",
      subtitle: "Islamic marriage contract, foundational doc",
      icon: <FileText className="size-5" />,
    },
    {
      id: "doc_mrc",
      name: "NADRA Marriage Certificate",
      subtitle: "Government civil registration (MRC)",
      icon: <FileCheck2 className="size-5" />,
    },
  ];

  const toggleDoc = (id: string) => {
    setDocStatus((prev) => ({
      ...prev,
      [id]: prev[id] === "reviewed" ? "not-started" : "reviewed",
    }));
  };

  const doneCount = Object.values(docStatus).filter((s) => s === "reviewed").length;
  const isAllDone = doneCount === docs.length;

  return (
    <div className="flex-1 p-8 bg-[var(--hcb-f9fafb)]">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-3xl font-black text-[var(--hcf-162126)]">Gather Documents</h1>
        <div className="flex items-center gap-2 text-[12px] font-bold text-[var(--hcf-0d7377)] bg-surface-raised px-3 py-1 rounded-full border border-[var(--hcl-dde8e6)]">
          {doneCount} / {docs.length} COLLECTED
        </div>
      </div>
      <p className="text-[var(--hcf-6b8097)] max-w-xl leading-relaxed mb-8">
        Prepare the documents needed for your IR-1 spouse petition. In the full app, you get
        Pakistan-specific guides for each.
      </p>

      <div className="grid gap-3">
        {docs.map((doc) => {
          const isDone = docStatus[doc.id] === "reviewed";
          return (
            <div
              key={doc.id}
              onClick={() => toggleDoc(doc.id)}
              className={`group flex items-center justify-between rounded-2xl border-2 p-4 transition-all cursor-pointer bg-surface-raised ${
                isDone
                  ? "border-[var(--hcl-0d7377)] shadow-sm"
                  : "border-transparent shadow-sm hover:border-[var(--hcl-dde8e6)]"
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl transition-all ${
                    isDone ? "bg-[var(--hcb-0d7377)] text-white" : "bg-surface text-faint"
                  }`}
                >
                  {doc.icon}
                </div>
                <div>
                  <h4
                    className={`font-black text-[15px] ${
                      isDone ? "text-[var(--hcf-0d7377)]" : "text-[var(--hcf-162126)]"
                    }`}
                  >
                    {doc.name}
                  </h4>
                  <p className="text-[12px] text-[var(--hcf-6b8097)]">{doc.subtitle}</p>
                </div>
              </div>
              <div
                className={`flex size-8 items-center justify-center rounded-full border-2 transition-all ${
                  isDone
                    ? "bg-[var(--hcb-0d7377)] border-[var(--hcl-0d7377)] text-white"
                    : "border-[var(--hcl-dde8e6)] text-transparent group-hover:border-[var(--hcl-0d7377)]"
                }`}
              >
                <Check size={16} strokeWidth={4} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-10 p-5 rounded-2xl bg-[var(--hcb-051738)] text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-surface-raised/10 flex items-center justify-center">
            <Lock className="size-5 text-white/60" />
          </div>
          <div>
            <div className="text-sm font-black">Pakistan-Specific Guides</div>
            <div className="text-[11px] text-white/50">
              Unlock Nikah Nama & NADRA instructions with Pro
            </div>
          </div>
        </div>
        <button className="rounded-lg bg-surface-raised/10 px-4 py-2 text-[11px] font-black uppercase tracking-wider hover:bg-surface-raised/20 transition-all">
          Upgrade
        </button>
      </div>

      {isAllDone && (
        <motion.button
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={onComplete}
          className="mt-8 w-full rounded-2xl bg-[var(--hcb-0d7377)] py-5 text-base font-black uppercase tracking-widest text-white shadow-xl hover:bg-[var(--hcb-0a5c5f)] transition-all"
        >
          Confirm Documents & Continue
        </motion.button>
      )}
    </div>
  );
}
export function JourneyConsultationBand({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative overflow-hidden"
      style={{
        background: "linear-gradient(155deg, var(--hcb-f5fdf9) 0%, var(--hcb-f9fdff) 50%, var(--hcb-fffdf7) 100%)",
      }}
    >
      {/* Top hairline */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--hcb-0d7377) 12%, transparent) 40%, color-mix(in srgb, var(--hcb-0d7377) 12%, transparent) 60%, transparent 100%)",
        }}
      />
      {/* Centre teal bloom */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 -top-[10%] -translate-x-1/2"
        style={{
          width: "60%",
          height: "80%",
          borderRadius: "50%",
          background: "radial-gradient(ellipse, color-mix(in srgb, var(--hcb-0d7377) 4%, transparent) 0%, transparent 65%)",
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

// ── Interactive Animated Tools Signpost Vector Component ──
const signpostTools = [
  {
    id: "photo-booth",
    title: "Photo Booth",
    description: "Make a compliant passport/visa photo in minutes.",
    icon: Camera,
    color: "var(--hcf-f43f5e)", // Rose
    href: "/passport",
  },
  {
    id: "pdf-toolkit",
    title: "PDF Tool Kit",
    description: "Merge • compress • convert • edit, all in one toolkit.",
    icon: Files,
    color: "var(--hcf-ec4899)", // Pink
    href: "/pdf-processing",
  },
  {
    id: "action-planner",
    title: "221(g) Action Planner",
    description: "Step-by-step next moves after 221(g) or Administrative Processing.",
    icon: LifeBuoy,
    color: "var(--hcf-6366f1)", // Indigo
    href: "/221g-action-planner",
  },
  {
    id: "form-filler",
    title: "Smart Form Filler",
    description: "Auto-fills your official form and generates a ready-to-upload PDF.",
    icon: Wand2,
    color: "var(--hcf-06b6d4)", // Cyan
    href: "/visa-forms",
  },
  {
    id: "case-strength",
    title: "Case Strength Analyzer",
    description: "Instant AI case strength score + gaps to fix before NVC/Interview.",
    icon: Brain,
    color: "var(--hcf-8b5cf6)", // Violet
    href: "/visa-case-strength-checker",
  },
  {
    id: "interview-prep",
    title: "Interview Prep",
    description: "Prepare smarter and deliver confident answers when it matters most.",
    icon: MessageSquare,
    color: "var(--hcf-a78bfa)", // Violet/Purple
    href: "/interview-prep",
  },
  {
    id: "sponsorship-calc",
    title: "Sponsorship Calculator",
    description: "Auto-check income/assets and tell you what you still need.",
    icon: Calculator,
    color: "var(--hcf-10b981)", // Emerald
    href: "/affidavit-support-calculator",
  },
  {
    id: "status-check",
    title: "DQ Status Check",
    description: "Track interview scheduling movement and trends by category.",
    icon: Clock,
    color: "var(--hcf-f59e0b)", // Amber
    href: "/iv-tool",
  },
  {
    id: "snap-sign",
    title: "Snap & Sign",
    description: "Create a clean digital signature for your forms.",
    icon: PenTool,
    color: "var(--hcf-ef4444)", // Red
    href: "/signature-image-processing",
  },
];

export function AnimatedToolsSignpost() {
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || isHovered) return;
    const timer = setInterval(() => {
      setIndex((prev) => prev + 1);
    }, 5000);
    return () => clearInterval(timer);
  }, [reduceMotion, isHovered]);

  // We show index - 1 (exiting), index, index + 1 (bottom card), and index + 2 (entering)
  const visibleRange = [index - 1, index, index + 1, index + 2];

  const cardVariants = {
    animate: (k: number) => ({
      rotate: [0, -1.2, 1.2, -0.6, 0.6, 0],
      transition: {
        duration: 5,
        repeat: Infinity,
        ease: "easeInOut",
        delay: (k % 3) * 0.4,
      },
    }),
    hover: {
      scale: 1.025,
      rotate: [-2.5, 2.5, -1, 1, 0],
      transition: { duration: 0.5, ease: "easeInOut" },
    },
  };

  const iconVariants = {
    animate: (k: number) => ({
      rotate: [0, 1.5, -1.5, 0.8, -0.8, 0],
      transition: {
        duration: 4.5,
        repeat: Infinity,
        ease: "easeInOut",
        delay: (k % 3) * 0.3,
      },
    }),
    hover: {
      scale: 1.08,
      rotate: [-3.5, 3.5, -1.5, 1.5, 0],
      transition: { duration: 0.45, ease: "easeInOut" },
    },
  };

  return (
    <div
      className="relative w-full max-w-[380px] h-[186px] overflow-hidden bg-transparent select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Decorative subtle background bloom */}
      <div className="absolute inset-0 bg-radial from-slate-100/10 to-transparent pointer-events-none" />

      {/* Center Pole (Centered precisely at 50%) */}
      <div className="absolute left-[calc(50%-3px)] top-[2px] bottom-[2px] w-[6px] bg-gradient-to-b from-slate-300 via-slate-400 to-slate-300 border-x border-slate-500/20 z-10 shadow-[inset_0.5px_0_0.5px_rgba(255,255,255,0.45)]" />

      {/* Cylindrical Top Cap Ellipse (Centered precisely at 50%) */}
      <div className="absolute left-[calc(50%-6px)] top-0 w-[12px] h-[5px] rounded-full bg-surface-raised border-2 border-slate-500 z-20 shadow-[inset_0_0.5px_1px_rgba(0,0,0,0.15)]" />

      {/* Cylindrical Bottom Cap Ellipse (Centered precisely at 50%) */}
      <div className="absolute left-[calc(50%-6px)] bottom-0 w-[12px] h-[5px] rounded-full bg-slate-300 border-2 border-slate-500 z-20 shadow-[inset_0_-0.5px_1px_rgba(0,0,0,0.15)]" />

      {visibleRange.map((k) => {
        const toolIndex =
          ((k % signpostTools.length) + signpostTools.length) % signpostTools.length;
        const tool = signpostTools[toolIndex];
        const slot = k - index;

        let y = 0;
        let opacity = 0;
        let pointerEvents: "auto" | "none" = "none";

        if (slot === -1) {
          y = -68;
          opacity = 0;
          pointerEvents = "none";
        } else if (slot === 0) {
          y = 20; // 20px top margin
          opacity = 1;
          pointerEvents = "auto";
        } else if (slot === 1) {
          y = 102; // ends at 102 + 64 = 166px (20px bottom margin from 186px height)
          opacity = 1;
          pointerEvents = "auto";
        } else if (slot === 2) {
          y = 186;
          opacity = 0;
          pointerEvents = "none";
        }

        const isLeftIcon = k % 2 === 1;
        const IconComponent = tool.icon;

        return (
          <motion.div
            key={k}
            initial={{ y: 186, opacity: 0 }}
            animate={{
              y,
              opacity,
            }}
            transition={{
              type: "spring",
              stiffness: 120,
              damping: 18,
              mass: 0.75,
            }}
            className="absolute left-0 right-0 h-[64px] flex items-center justify-between z-20"
            style={{ width: "100%", pointerEvents }}
          >
            {isLeftIcon ? (
              <>
                {/* Left Icon */}
                <Link
                  href={tool.href}
                  className="no-underline z-20"
                  style={{ left: "calc(18% - 18px)", top: "14px", position: "absolute" }}
                >
                  <motion.div
                    variants={iconVariants}
                    animate="animate"
                    whileHover="hover"
                    custom={k}
                    className="w-[36px] h-[36px] flex items-center justify-center rounded-full bg-surface-raised border-2 z-20 cursor-pointer"
                    style={{
                      borderColor: tool.color,
                      color: tool.color,
                      boxShadow: `0 4px 12px ${tool.color}1c, inset 0 1px 2px color-mix(in srgb, var(--surface-raised) 90%, transparent)`,
                      transformOrigin: "top center",
                      WebkitFontSmoothing: "subpixel-antialiased",
                    }}
                  >
                    <IconComponent size={18} strokeWidth={2.2} />
                  </motion.div>
                </Link>

                {/* Horizontal Connector Line */}
                <div className="absolute left-[18%] w-[32%] h-[2px] bg-slate-200/80 z-0 top-[31px]" />

                {/* Right Description Card */}
                <Link
                  href={tool.href}
                  className="no-underline z-20"
                  style={{ left: "52%", right: "3%", position: "absolute", height: "64px" }}
                >
                  <motion.div
                    variants={cardVariants}
                    animate="animate"
                    whileHover="hover"
                    custom={k}
                    style={{
                      transformOrigin: "top left",
                      WebkitFontSmoothing: "subpixel-antialiased",
                      backfaceVisibility: "hidden",
                      transform: "translate3d(0, 0, 0)",
                    }}
                    className="w-full h-[64px] p-2.5 flex flex-col justify-center rounded-xl bg-surface-raised border border-line/80 shadow-[0_3px_10px_rgba(0,0,0,0.03)] cursor-pointer text-left transition-all duration-300 hover:border-line-strong hover:shadow-[0_4px_14px_rgba(0,0,0,0.05)]"
                  >
                    <span className="text-[10px] font-black text-strong leading-snug tracking-tight truncate">
                      {tool.title}
                    </span>
                    <span
                      title={tool.description}
                      className="text-[8.5px] font-semibold text-subtle leading-normal mt-0.5 line-clamp-2"
                    >
                      {tool.description}
                    </span>
                  </motion.div>
                </Link>
              </>
            ) : (
              <>
                {/* Left Description Card */}
                <Link
                  href={tool.href}
                  className="no-underline z-20"
                  style={{ left: "3%", right: "52%", position: "absolute", height: "64px" }}
                >
                  <motion.div
                    variants={cardVariants}
                    animate="animate"
                    whileHover="hover"
                    custom={k}
                    style={{
                      transformOrigin: "top right",
                      WebkitFontSmoothing: "subpixel-antialiased",
                      backfaceVisibility: "hidden",
                      transform: "translate3d(0, 0, 0)",
                    }}
                    className="w-full h-[64px] p-2.5 flex flex-col justify-center rounded-xl bg-surface-raised border border-line/80 shadow-[0_3px_10px_rgba(0,0,0,0.03)] cursor-pointer text-left transition-all duration-300 hover:border-line-strong hover:shadow-[0_4px_14px_rgba(0,0,0,0.05)]"
                  >
                    <span className="text-[10px] font-black text-strong leading-snug tracking-tight truncate">
                      {tool.title}
                    </span>
                    <span className="text-[8.5px] font-semibold text-subtle leading-normal mt-0.5 line-clamp-2">
                      {tool.description}
                    </span>
                  </motion.div>
                </Link>

                {/* Horizontal Connector Line */}
                <div className="absolute left-[50%] w-[32%] h-[2px] bg-slate-200/80 z-0 top-[31px]" />

                {/* Right Icon */}
                <Link
                  href={tool.href}
                  className="no-underline z-20"
                  style={{ right: "calc(18% - 18px)", top: "14px", position: "absolute" }}
                >
                  <motion.div
                    variants={iconVariants}
                    animate="animate"
                    whileHover="hover"
                    custom={k}
                    className="w-[36px] h-[36px] flex items-center justify-center rounded-full bg-surface-raised border-2 z-20 cursor-pointer"
                    style={{
                      borderColor: tool.color,
                      color: tool.color,
                      boxShadow: `0 4px 12px ${tool.color}1c, inset 0 1px 2px color-mix(in srgb, var(--surface-raised) 90%, transparent)`,
                      transformOrigin: "top center",
                      WebkitFontSmoothing: "subpixel-antialiased",
                    }}
                  >
                    <IconComponent size={18} strokeWidth={2.2} />
                  </motion.div>
                </Link>
              </>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}

// ── Helper SVG Arrow Components for Style B ──
function RightArrowSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 125 44" className="w-full h-full drop-shadow-[0_2.5px_4px_rgba(0,0,0,0.06)]">
      <path
        d="M 5 2 H 105 L 121 22 L 105 42 H 5 A 3 3 0 0 1 2 39 V 5 A 3 3 0 0 1 5 2 Z"
        fill="#ffffff"
        stroke={color}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LeftArrowSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 125 44" className="w-full h-full drop-shadow-[0_2.5px_4px_rgba(0,0,0,0.06)]">
      <path
        d="M 120 2 H 20 L 4 22 L 20 42 H 120 A 3 3 0 0 0 123 39 V 5 A 3 3 0 0 0 120 2 Z"
        fill="#ffffff"
        stroke={color}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function OrbitToolCard({
  tool,
  indexMV,
  cardIndex,
  totalTools,
}: {
  tool: any;
  indexMV: any;
  cardIndex: number;
  totalTools: number;
}) {
  const offset = useTransform(indexMV, (val) => {
    const mod = (n: number, m: number) => ((n % m) + m) % m;
    let diff = mod(cardIndex - (val as number), totalTools);
    if (diff > totalTools / 2) {
      diff -= totalTools;
    }
    return diff;
  });

  // Interpolate properties based on offset
  const getCardProperties = (off: number) => {
    const lerp = (start: number, end: number, amt: number) => (1 - amt) * start + amt * end;

    let angle = 0;
    let opacity = 0;
    let scale = 0;

    if (off >= 0 && off <= 1) {
      // Between Right (0) and Bottom (1)
      const t = off;
      angle = lerp(0, 0.5 * Math.PI, t);
      opacity = 1;
      scale = 1;
    } else if (off >= 1 && off <= 2) {
      // Between Bottom (1) and Left (2)
      const t = off - 1;
      angle = lerp(0.5 * Math.PI, Math.PI, t);
      opacity = 1;
      scale = 1;
    } else if (off >= 2 && off <= 3) {
      // Between Left (2) and Entry (3)
      const t = off - 2;
      angle = lerp(Math.PI, 1.3 * Math.PI, t);
      opacity = lerp(1, 0, t);
      scale = lerp(1, 0.8, t);
    } else if (off >= -1 && off <= 0) {
      // Between Exit (-1) and Right (0)
      const t = off + 1;
      angle = lerp(-0.3 * Math.PI, 0, t);
      opacity = lerp(0, 1, t);
      scale = lerp(0.8, 1, t);
    } else {
      // Offscreen
      opacity = 0;
      scale = 0.8;
      angle = off > 3 ? 1.3 * Math.PI : -0.3 * Math.PI;
    }

    const x = 220 + 185 * Math.cos(angle);
    const y = 121.25 + 102.5 * Math.sin(angle) - 31.25 * Math.cos(2 * angle);

    return { x, y, opacity, scale };
  };

  const x = useTransform(offset, (off) => getCardProperties(off).x);
  const y = useTransform(offset, (off) => getCardProperties(off).y);
  const opacity = useTransform(offset, (off) => getCardProperties(off).opacity);
  const scale = useTransform(offset, (off) => getCardProperties(off).scale);
  const zIndex = useTransform(offset, (off) => {
    // Front half of orbit: between -0.2 and 2.2
    if (off >= -0.2 && off <= 2.2) {
      return 20;
    }
    return 5;
  });
  const pointerEvents = useTransform(opacity, (op) =>
    op > 0.15 ? ("auto" as const) : ("none" as const)
  );

  const iconNode = isValidElement(tool.icon)
    ? cloneElement(tool.icon as React.ReactElement<any>, {
        className: "h-5 w-5 text-white",
        style: { color: "#fff" },
      })
    : tool.icon;

  return (
    <motion.div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        x,
        y,
        opacity,
        scale,
        zIndex,
        pointerEvents,
        translateX: "-50%",
        translateY: "-50%",
      }}
      className="flex flex-col items-center select-none"
    >
      {/* Badge */}
      <div className="relative w-14 h-14 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-surface-raised border border-white/60 shadow-sm" />
        <div
          className={`z-10 flex size-10 items-center justify-center rounded-full ${tool.accentClass ?? "bg-slate-700"} shadow-md text-white`}
        >
          {iconNode}
        </div>
      </div>

      {/* Card */}
      <motion.div
        whileHover={{ y: -3, scale: 1.03, boxShadow: "0 10px 20px rgba(0,0,0,0.06)" }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        className="mt-3 w-[135px] bg-surface-raised border border-slate-100 rounded-xl p-2.5 flex flex-col items-center text-center shadow-[0_4px_10px_rgba(0,0,0,0.04)]"
      >
        <h4 className="text-[11px] font-black leading-tight text-strong">{tool.title}</h4>
        <p
          className="text-[9.5px] text-subtle mt-1 leading-snug overflow-hidden line-clamp-3"
          title={tool.desc}
        >
          {tool.desc}
        </p>
        <Link
          href={tool.href}
          className="mt-2 inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[9px] font-black text-default no-underline hover:bg-surface"
        >
          Use Tool <ArrowRight size={8} strokeWidth={3} />
        </Link>
      </motion.div>
    </motion.div>
  );
}

export function ToolsBucketDiagram() {
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [isHovered, setIsHovered] = useState(false);

  const tools = useMemo(
    () =>
      (NAV_DATA.tools.tabs ?? [])
        .flatMap((tab) =>
          (tab?.items ?? [])
            .filter((item) => !item.disabled)
            .map((item) => ({
              id: item.href ?? item.title,
              title: item.title,
              desc: item.description,
              href: item.href ?? "/resources?tab=toolbox",
              icon: item.icon,
              accentClass: getToolAccentClass(item.icon),
            }))
        )
        .filter(Boolean),
    []
  );

  const [startIndex, setStartIndex] = useState(0);
  const indexMV = useMotionValue(0);

  // Stepped rotation timer - pauses when user hovers over the container
  useEffect(() => {
    if (!tools.length || isHovered) return;

    const interval = setInterval(() => {
      setStartIndex((prev) => prev + 1);
    }, 4500); // 4.5 seconds rest on each tool card

    return () => clearInterval(interval);
  }, [tools.length, isHovered]);

  // Spring animation to transition between steps smoothly
  useEffect(() => {
    const controls = animate(indexMV, startIndex, {
      type: "spring",
      stiffness: 85,
      damping: 18,
      mass: 0.8,
    });
    return () => controls.stop();
  }, [startIndex, indexMV]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const parentWidth = el.parentElement ? el.parentElement.clientWidth : el.clientWidth;
      if (parentWidth > 0) {
        // Target content layout width is 505px (left card left edge is 35 - 67.5 = -32.5px,
        // right card right edge is 405 + 67.5 = 472.5px. Total width = 505px).
        // Leaving 12px of margin total (6px on each side) to maximize size on mobile screens
        setScale(Math.min(1, (parentWidth - 12) / 505));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    if (el.parentElement) {
      observer.observe(el.parentElement);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="relative w-full max-w-[510px] mx-auto select-none mt-6 overflow-hidden"
      style={{
        height: `${Math.round(450 * scale)}px`,
      }}
    >
      <div
        style={{
          width: "440px",
          height: "420px",
          transformOrigin: "top center",
          transform: `scale(${scale})`,
          position: "absolute",
          left: "50%",
          marginLeft: "-220px",
          top: "28px",
        }}
      >
        {/* Background SVG for Dotted Connections */}
        <svg
          className="absolute left-0 top-0 w-[440px] h-[420px] pointer-events-none z-0"
          viewBox="0 0 440 420"
          fill="none"
        >
          {/* Dotted Ellipses under Tool Bases */}
          <ellipse
            cx="35"
            cy="118"
            rx="30"
            ry="10"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <ellipse
            cx="405"
            cy="118"
            rx="30"
            ry="10"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <ellipse
            cx="220"
            cy="283"
            rx="35"
            ry="12"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <ellipse
            cx="220"
            cy="95"
            rx="55"
            ry="18"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {/* Dotted Arcs connecting Left/Right to Bottom (Smooth continuous lines, no arrows) */}
          <path
            d="M 50,110 C 50,200 100,290 155,290"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />
          <path
            d="M 390,110 C 390,200 340,290 285,290"
            stroke="var(--line-strong)"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            strokeLinecap="round"
          />

          {/* Green Checkpoint Dots on Paths */}
          {/* <circle cx="81.9" cy="233.8" r="3.5" fill="#22c55e" />
          <circle cx="358.1" cy="233.8" r="3.5" fill="#22c55e" /> */}
        </svg>

        {/* 1. Center Bucket & Everything You Need Card */}
        {/* Circular Backdrop Sphere for Bucket */}
        <div className="absolute left-[220px] top-[40px] -translate-x-1/2 -translate-y-1/2 w-[130px] h-[130px] rounded-full bg-gradient-to-tr from-blue-50/50 via-indigo-50/30 to-white/10 border border-blue-100/40 z-0 shadow-inner pointer-events-none" />

        <div
          style={{ zIndex: 15 }}
          className="absolute left-[220px] top-[60px] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
          onMouseEnter={() => setHoveredNode("center")}
          onMouseLeave={() => setHoveredNode(null)}
        >
          <motion.div
            animate={hoveredNode === "center" ? { scale: 1.05 } : { scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="relative w-[120px] h-[90px] flex items-center justify-center filter drop-shadow-lg z-10"
          >
            <Image
              src="/assets/images/blue-tools-bucket.png"
              alt="Blue Tools Bucket"
              fill
              unoptimized
              className="object-contain"
            />
          </motion.div>

          {/* Card: Everything you need */}
          <motion.div
            animate={
              hoveredNode === "center"
                ? { scale: 1.02, y: -2, boxShadow: "0 12px 24px rgba(0,0,0,0.08)" }
                : { scale: 1, y: 0, boxShadow: "0 4px 10px rgba(0,0,0,0.04)" }
            }
            className="mt-1 w-[220px] bg-surface-raised border border-slate-100 rounded-[20px] p-3 flex items-center gap-3 text-left transition-all duration-300 z-20"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--hcb-e8f1fe)] text-[var(--hcf-1a73e8)] border border-blue-100/30">
              <FolderOpen size={16} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h4 className="text-[12px] font-black text-slate-850 leading-none">
                Everything you need
              </h4>
              <p className="text-[9.5px] text-subtle font-semibold leading-normal mt-1">
                All tools and resources in one place.
              </p>
            </div>
          </motion.div>
        </div>

        {/* 2. Rotating Tool Cards */}
        {tools.map((tool, idx) => (
          <OrbitToolCard
            key={tool.id}
            tool={tool}
            indexMV={indexMV}
            cardIndex={idx}
            totalTools={tools.length}
          />
        ))}
      </div>
    </div>
  );
}

export function SpinningToolsSignpost() {
  const [activeSetIndex, setActiveSetIndex] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || isHovered) return;
    const timer = setInterval(() => {
      // Trigger a 360-degree rotation spin
      setRotation((r) => r + 360);
      // Midway through the spin (425ms), update the tool dataset
      setTimeout(() => {
        setActiveSetIndex((prev) => (prev + 1) % 3);
      }, 425);
    }, 5000);
    return () => clearInterval(timer);
  }, [reduceMotion, isHovered]);

  // Extract the 3 tools for the active set
  const startIndex = activeSetIndex * 3;
  const activeTools = signpostTools.slice(startIndex, startIndex + 3);

  const cardVariants = {
    animate: (k: number) => ({
      rotate: [0, -1.2, 1.2, -0.6, 0.6, 0],
      transition: {
        duration: 5,
        repeat: Infinity,
        ease: "easeInOut",
        delay: (k % 3) * 0.4,
      },
    }),
    hover: {
      scale: 1.035,
      rotate: [-2.5, 2.5, -1, 1, 0],
      transition: { duration: 0.5, ease: "easeInOut" },
    },
  };

  const circleVariants = {
    hover: {
      scale: 1.08,
      rotate: [0, -5, 5, 0],
      transition: { duration: 0.4, ease: "easeInOut" },
    },
  };

  // Top, middle, and bottom slot positions (Symmetrical 18px top/bottom margins and gaps)
  const slotYCoordinates = [18, 71, 124];
  const slotColors = ["var(--hcf-f59e0b)", "var(--hcf-0d5cb3)", "var(--hcf-0f9648)"];

  return (
    <div
      className="relative w-full max-w-[380px] h-[186px] overflow-hidden bg-transparent select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{ perspective: 800 }}
    >
      <motion.div
        animate={{ rotateY: rotation }}
        transition={{
          duration: 0.85,
          ease: "easeInOut",
        }}
        style={{
          transformStyle: "preserve-3d",
          width: "100%",
          height: "100%",
          position: "relative",
        }}
      >
        {/* Center Pole (Solid deep-blue cylinder pole) */}
        <div
          className="absolute left-[calc(50%-5px)] top-[3px] bottom-[6px] w-[10px] z-10 shadow-[inset_1px_0_1.5px_rgba(255,255,255,0.35),0_2px_4px_rgba(0,0,0,0.15)]"
          style={{
            background: "linear-gradient(90deg, var(--hcb-091a2f) 0%, var(--hcb-16365f) 50%, var(--hcb-091a2f) 100%)",
            borderLeft: "1px solid var(--hcl-071424)",
            borderRight: "1px solid var(--hcl-071424)",
          }}
        />

        {/* Cylindrical Top Cap Ellipse/Collar */}
        <div
          className="absolute left-[calc(50%-9px)] top-0 w-[18px] h-[10px] rounded-[3px] z-20 shadow-[0_1.5px_3px_rgba(0,0,0,0.3)]"
          style={{
            background: "linear-gradient(180deg, var(--hcb-224d80) 0%, var(--hcb-0f2747) 100%)",
            border: "1.5px solid var(--hcl-071424)",
          }}
        />

        {/* Cylindrical Bottom Cap Ellipse/Collar */}
        <div
          className="absolute left-[calc(50%-9px)] bottom-[6px] w-[18px] h-[10px] rounded-[3px] z-20 shadow-[0_1.5px_3px_rgba(0,0,0,0.3)]"
          style={{
            background: "linear-gradient(180deg, var(--hcb-224d80) 0%, var(--hcb-0f2747) 100%)",
            border: "1.5px solid var(--hcl-071424)",
          }}
        />

        {/* Small ground shadow for the pole */}
        <div className="absolute left-[calc(50%-12px)] bottom-0 w-[24px] h-[6px] rounded-full bg-slate-950/20 blur-[1px] z-0" />

        {activeTools.map((tool, idx) => {
          const k = startIndex + idx;
          const y = slotYCoordinates[idx];
          const slotColor = slotColors[idx];

          // Row 0 and Row 2 have Left Icon. Row 1 has Right Icon.
          const isLeftIcon = idx % 2 === 0;
          const IconComponent = tool.icon;

          return (
            <div
              key={tool.id}
              className="absolute left-0 right-0 h-[44px] z-20"
              style={{
                width: "100%",
                top: `${y}px`,
                transformStyle: "preserve-3d",
                backfaceVisibility: "hidden",
              }}
            >
              {isLeftIcon ? (
                <>
                  {/* Left Circle (on left side of pole) */}
                  <Link href={tool.href} className="no-underline z-20">
                    <motion.div
                      variants={circleVariants}
                      whileHover="hover"
                      className="w-[42px] h-[42px] absolute z-20 rounded-full border-[2.5px] bg-surface-raised flex items-center justify-center shadow-[0_3px_6px_rgba(0,0,0,0.12)] cursor-pointer"
                      style={{
                        left: "calc(50% - 116px)",
                        top: "1px",
                        borderColor: slotColor,
                      }}
                    >
                      <div
                        className="w-[32px] h-[32px] rounded-full flex items-center justify-center text-white"
                        style={{ backgroundColor: slotColor }}
                      >
                        <IconComponent size={16} strokeWidth={2.5} />
                      </div>
                    </motion.div>
                  </Link>

                  {/* Left Bracket (Circle to Pole) */}
                  <div
                    className="absolute h-[6px] z-0 top-[19px] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_1.5px_2px_rgba(0,0,0,0.1)]"
                    style={{
                      backgroundColor: slotColor,
                      left: "calc(50% - 95px)",
                      width: "95px",
                    }}
                  />

                  {/* Right Bracket (Pole to Card) */}
                  <div
                    className="absolute h-[6px] z-0 top-[19px] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_1.5px_2px_rgba(0,0,0,0.1)]"
                    style={{
                      backgroundColor: slotColor,
                      left: "50%",
                      width: "15px",
                    }}
                  />

                  {/* Right Card (pointing right, on right side of pole) */}
                  <Link href={tool.href} className="no-underline z-20">
                    <motion.div
                      variants={cardVariants}
                      animate="animate"
                      whileHover="hover"
                      custom={k}
                      style={{
                        left: "calc(50% + 15px)",
                        width: "125px",
                        height: "44px",
                        position: "absolute",
                        transformOrigin: "left center",
                        transformStyle: "preserve-3d",
                        backfaceVisibility: "hidden",
                        WebkitFontSmoothing: "subpixel-antialiased",
                      }}
                    >
                      <RightArrowSvg color={slotColor} />
                      <div
                        className="absolute left-[20px] right-[20px] top-0 bottom-0 flex items-center justify-center font-extrabold text-[10px] text-[var(--hcf-0f294a)] tracking-tight leading-tight text-center"
                        style={{ WebkitFontSmoothing: "subpixel-antialiased" }}
                      >
                        {tool.title}
                      </div>
                    </motion.div>
                  </Link>
                </>
              ) : (
                <>
                  {/* Left Card (pointing left, on left side of pole) */}
                  <Link href={tool.href} className="no-underline z-20">
                    <motion.div
                      variants={cardVariants}
                      animate="animate"
                      whileHover="hover"
                      custom={k}
                      style={{
                        right: "calc(50% + 15px)",
                        width: "125px",
                        height: "44px",
                        position: "absolute",
                        transformOrigin: "right center",
                        transformStyle: "preserve-3d",
                        backfaceVisibility: "hidden",
                        WebkitFontSmoothing: "subpixel-antialiased",
                      }}
                    >
                      <LeftArrowSvg color={slotColor} />
                      <div
                        className="absolute left-[20px] right-[20px] top-0 bottom-0 flex items-center justify-center font-extrabold text-[10px] text-[var(--hcf-0f294a)] tracking-tight leading-tight text-center"
                        style={{ WebkitFontSmoothing: "subpixel-antialiased" }}
                      >
                        {tool.title}
                      </div>
                    </motion.div>
                  </Link>

                  {/* Left Bracket (Card to Pole) */}
                  <div
                    className="absolute h-[6px] z-0 top-[19px] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_1.5px_2px_rgba(0,0,0,0.1)]"
                    style={{
                      backgroundColor: slotColor,
                      right: "50%",
                      width: "15px",
                    }}
                  />

                  {/* Right Bracket (Pole to Circle) */}
                  <div
                    className="absolute h-[6px] z-0 top-[19px] rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.2),0_1.5px_2px_rgba(0,0,0,0.1)]"
                    style={{
                      backgroundColor: slotColor,
                      left: "50%",
                      width: "95px",
                    }}
                  />

                  {/* Right Circle (on right side of pole) */}
                  <Link href={tool.href} className="no-underline z-20">
                    <motion.div
                      variants={circleVariants}
                      whileHover="hover"
                      className="w-[42px] h-[42px] absolute z-20 rounded-full border-[2.5px] bg-surface-raised flex items-center justify-center shadow-[0_3px_6px_rgba(0,0,0,0.12)] cursor-pointer"
                      style={{
                        right: "calc(50% - 116px)",
                        top: "1px",
                        borderColor: slotColor,
                      }}
                    >
                      <div
                        className="w-[32px] h-[32px] rounded-full flex items-center justify-center text-white"
                        style={{ backgroundColor: slotColor }}
                      >
                        <IconComponent size={16} strokeWidth={2.5} />
                      </div>
                    </motion.div>
                  </Link>
                </>
              )}
            </div>
          );
        })}
      </motion.div>
    </div>
  );
}
