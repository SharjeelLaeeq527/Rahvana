"use client";

import React from "react";
import { Check, Clock, AlertTriangle } from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import type { ApplicantStepState, JourneyApplicant } from "@/types/applicant";
import type { RoadmapStepV3 } from "./types";
import {
  getApplicantAvatarPalette,
  getApplicantInitials,
  getApplicantsForStep,
  getApplicantsMissingDobForStep,
  getApplicantStepState,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";

interface ApplicantSubtaskListProps {
  step: RoadmapStepV3;
  applicants: JourneyApplicant[];
  progress: Record<string, ApplicantStepState> | undefined;
  selectedApplicantId?: string | null;
  onSelectApplicant?: (applicantId: string) => void;
  /** Optional left-side heading aligned opposite the progress summary pill. */
  headerLabel?: string;
  /** "onDark" adapts text/pills for completed colored step cards. */
  surface?: "default" | "onDark";
  /** Chapter list: compact summary rows. Step view: full rows. */
  compact?: boolean;
  /** "circles" (default) renders profile avatars; "list" renders full rows. */
  variant?: "list" | "circles";
}

/**
 * F-4 per-applicant sub-tasks of one parent step: "done of counted" plus one
 * circular profile avatar (default) or row per matching person.
 */
export function ApplicantSubtaskList({
  step,
  applicants,
  progress,
  selectedApplicantId,
  onSelectApplicant,
  headerLabel,
  surface = "default",
  compact = false,
  variant = "circles",
}: ApplicantSubtaskListProps) {
  const isOnDark = surface === "onDark";
  const { t } = useLanguage();
  const people = getApplicantsForStep(step, applicants);
  const missingDob = getApplicantsMissingDobForStep(step, applicants);
  const summary = getStepApplicantProgress(step, { applicants: progress }, applicants);

  if (people.length === 0 && missingDob.length === 0) return null;

  const nameOf = (id?: string) => applicants.find((a) => a.id === id)?.fullName || "";

  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {headerLabel ? (
          <p
            className={`text-[11px] font-bold tracking-wide uppercase ${
              isOnDark ? "text-white/80" : "text-muted-foreground"
            }`}
          >
            {headerLabel}
          </p>
        ) : (
          <span />
        )}
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            isOnDark
              ? "bg-white/15 text-white/90"
              : "bg-background/80 text-muted-foreground border border-border/60 dark:bg-muted/60"
          }`}
        >
          {summary.joiningLater > 0
            ? t("journeyApplicants.progressWithLater", {
                done: summary.done,
                counted: summary.counted,
                later: summary.joiningLater,
              })
            : t("journeyApplicants.progress", { done: summary.done, counted: summary.counted })}
        </span>
      </div>

      {variant === "circles" ? (
        <div className="flex flex-wrap items-start gap-3.5 sm:gap-4">
          {people.map((person, index) => {
            const state = getApplicantStepState(progress, person.id);
            const joiningLater =
              person.status === "joining_later" || state.status === "joining_later";
            const isDone = !joiningLater && state.status === "done";
            const isSelected = selectedApplicantId === person.id;
            const relationLabel = t(`journeyApplicants.relation.${person.relation}`);
            const palette = getApplicantAvatarPalette(index);
            const initials = getApplicantInitials(person.fullName, person.relation);

            return (
              <button
                key={person.id}
                type="button"
                onClick={() => onSelectApplicant?.(person.id)}
                className="group flex flex-col items-center gap-1 text-center focus:outline-none"
                aria-pressed={isSelected}
                title={`${person.fullName || relationLabel} (${relationLabel})`}
              >
                <div className="relative">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-[13px] font-bold transition-all ${
                        isSelected
                        ? `scale-105 border-background ring-2 ring-primary ${palette.solid}`
                        : joiningLater
                          ? "border-dashed border-amber-300 bg-amber-50 text-amber-800 opacity-80 group-hover:opacity-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                          : `${palette.light} opacity-90 group-hover:opacity-100`
                    }`}
                  >
                    {initials}
                  </div>
                  {(isDone || joiningLater) && (
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-background text-white ${
                        isDone ? "bg-emerald-600" : "bg-amber-500"
                      }`}
                    >
                      {isDone ? <Check size={9} strokeWidth={3} /> : <Clock size={9} />}
                    </span>
                  )}
                </div>
                <span
                  className={`max-w-[76px] truncate text-[11px] leading-tight font-semibold ${
                    isOnDark
                      ? isSelected
                        ? "font-bold text-white"
                        : "text-white/95"
                      : isSelected
                        ? "font-bold text-foreground"
                        : "text-foreground/80"
                  }`}
                >
                  {person.fullName || relationLabel}
                </span>
                <span
                  className={`max-w-[76px] truncate text-[9.5px] leading-none ${
                    isOnDark ? "text-white/70" : "text-muted-foreground"
                  }`}
                >
                  {relationLabel}
                </span>
                <span
                  className={`mt-0.5 rounded-full px-1.5 py-px text-[9.5px] leading-tight font-bold ${
                    isDone
                      ? isOnDark
                        ? "bg-emerald-500/25 text-emerald-100"
                        : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : joiningLater
                        ? isOnDark
                          ? "bg-amber-500/25 text-amber-100"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                        : isOnDark
                          ? "bg-white/15 text-white/85"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone
                    ? t("journeyApplicants.statusDone")
                    : joiningLater
                      ? t("journeyApplicants.statusJoiningLater")
                      : t("journeyApplicants.statusTodo")}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <ul className="flex flex-col gap-1.5">
        {people.map((person, index) => {
          const state = getApplicantStepState(progress, person.id);
          const joiningLater =
            person.status === "joining_later" || state.status === "joining_later";
          const isDone = !joiningLater && state.status === "done";
          const isSelected = selectedApplicantId === person.id;
          const relationLabel = t(`journeyApplicants.relation.${person.relation}`);
          const palette = getApplicantAvatarPalette(index);
          const initials = getApplicantInitials(person.fullName, person.relation);

          return (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => onSelectApplicant?.(person.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-primary bg-primary/5"
                    : "border-border bg-card hover:bg-muted/50"
                }`}
                aria-pressed={isSelected}
              >
                <span className="relative flex shrink-0">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-extrabold tracking-tight ${palette.light}`}
                  >
                    {initials}
                  </span>
                  {(isDone || joiningLater) && (
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-background text-white ${
                        isDone ? "bg-emerald-600" : "bg-amber-500"
                      }`}
                    >
                      {isDone ? <Check size={9} strokeWidth={3} /> : <Clock size={9} />}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-foreground">
                    {person.fullName || relationLabel}
                  </span>
                  <span className="block text-[11px] font-semibold text-muted-foreground">
                    {relationLabel}
                    {!compact && person.formsFilledBy && person.formsFilledBy !== person.id && (
                      <>
                        {" | "}
                        {t("journeyApplicants.formsFilledBy", {
                          name:
                            nameOf(person.formsFilledBy) ||
                            t("journeyApplicants.relation.Principal"),
                        })}
                      </>
                    )}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                    isDone
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : joiningLater
                        ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone
                    ? t("journeyApplicants.statusDone")
                    : joiningLater
                      ? t("journeyApplicants.statusJoiningLater")
                      : t("journeyApplicants.statusTodo")}
                </span>
              </button>
            </li>
          );
        })}
        </ul>
      )}

      {missingDob.map((person) => (
        <p
          key={`dob-${person.id}`}
          className="mt-1.5 flex items-start gap-1.5 text-[11px] font-semibold text-amber-700"
        >
          <AlertTriangle size={12} className="mt-0.5 shrink-0" />
          {t("journeyApplicants.missingDob", { name: person.fullName })}
        </p>
      ))}
    </div>
  );
}
