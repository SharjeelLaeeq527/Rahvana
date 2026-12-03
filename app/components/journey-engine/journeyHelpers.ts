import { RoadmapDataV3, RoadmapStepV3, RoadmapChapterV3 } from "./types";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type {
  ApplicantRelation,
  ApplicantVisibleWhen,
  JourneyApplicant,
  StepApplicantMetadataMap,
} from "@/types/applicant";

/**
 * Get the display number for a step.
 */
export function getDisplayStepNumber(step: RoadmapStepV3): number {
  const stepAny = step as any;
  if (stepAny.display_number_override !== undefined) {
    return stepAny.display_number_override;
  }
  return stepAny.step_number || 1;
}

/**
 * Returns all steps for a given stage/chapter index that are applicable based on the filing method and state metadata.
 * Filters by visible_when conditions.
 */
export function getActiveStepsForStage(
  data: RoadmapDataV3,
  index: number,
  metadata: any,
  filingMethodFallback?: string | null
): RoadmapStepV3[] {
  const chapters = data.chapters;
  const chapter = chapters?.[index] as RoadmapChapterV3;
  if (!chapter) return [];

  const method = metadata?.filingMethod || filingMethodFallback || "online"; // Default to online if not set
  // Filter steps by visibility and branch
  const filtered = chapter.steps.filter((step: RoadmapStepV3) => {
    const stepAny = step as any;
    // Check visible_when conditions (new priority system)
    const visibleWhen = stepAny.visible_when;
    if (visibleWhen && Object.keys(visibleWhen).length > 0) {
      let isVisible = true;
      for (const [key, value] of Object.entries(visibleWhen)) {
        if (key === "filingMethod") {
          if (value !== method) isVisible = false;
        } else {
          let stateValue = metadata?.[key];
          if (key === "outcome221gSubtype") {
            if (metadata?.twentyTwoOneGSelections?.admin_processing) {
              if (stateValue === "docs_requested" || !stateValue) {
                stateValue = "both";
              }
            }
          }
          if (key === "childAgeBand" && !stateValue) {
            // 1. Check nested quest answers
            stateValue =
              metadata?.["questAnswers_eligibility-suite"]?.q2?.q2s2 ||
              metadata?.questAnswers_eligibility_suite?.q2?.q2s2 ||
              metadata?.questAnswers_eligibilitySuite?.q2?.q2s2;

            // 2. Fallback if child_age_16_or_older is yes
            if (
              !stateValue &&
              (metadata?.child_age_16_or_older === "yes" ||
                metadata?.child_age_16_or_older === true)
            ) {
              stateValue = "16_17";
            }

            // 3. Fallback from candidate/beneficiary date of birth
            if (!stateValue) {
              const dob =
                metadata?.child_date_of_birth ||
                metadata?.beneficiary_date_of_birth ||
                metadata?.dateOfBirth ||
                metadata?.dob;
              if (dob && typeof dob === "string") {
                const birthDate = new Date(dob);
                if (!isNaN(birthDate.getTime())) {
                  const now = new Date();
                  let age = now.getFullYear() - birthDate.getFullYear();
                  const m = now.getMonth() - birthDate.getMonth();
                  if (m < 0 || (m === 0 && now.getDate() < birthDate.getDate())) {
                    age--;
                  }
                  if (age < 14) stateValue = "under_14";
                  else if (age < 16) stateValue = "14_15";
                  else if (age < 18) stateValue = "16_17";
                  else if (age < 21) stateValue = "18_20";
                  else stateValue = "21_plus";
                }
              }
            }
          }
          if (Array.isArray(value)) {
            if (!value.includes(stateValue)) isVisible = false;
          } else {
            if (stateValue !== value) isVisible = false;
          }
        }
      }
      return isVisible;
    }
    // Fallback to legacy 'branch' field
    const branch = stepAny.branch;
    if (!branch || branch === "both") return true;
    return branch === method;
  });

  // Sort by display_number_override (if present), then display_order, then step_number
  filtered.sort((a: any, b: any) => {
    const aOrder = a.display_number_override ?? a.display_order ?? a.step_number ?? 0;
    const bOrder = b.display_number_override ?? b.display_order ?? b.step_number ?? 0;
    return aOrder - bOrder;
  });
  return filtered;
}

/**
 * Returns all active steps across all chapters.
 */
export function getAllActiveSteps(
  data: RoadmapDataV3,
  metadata: any,
  filingMethodFallback?: string | null
): RoadmapStepV3[] {
  const chapters = data.chapters;
  if (!chapters) return [];
  return chapters.reduce((acc: RoadmapStepV3[], _: any, idx: number) => {
    return acc.concat(getActiveStepsForStage(data, idx, metadata, filingMethodFallback));
  }, [] as RoadmapStepV3[]);
}

/**
 * Finds the first uncompleted active step across the entire journey.
 */
export function getNextBestAction(
  data: RoadmapDataV3,
  state: WizardState
): { step: RoadmapStepV3; chapterIdx: number; stepIdxInChapter: number } | null {
  const allActive = getAllActiveSteps(data, state.metadata, state.filingType);

  const nextStep = allActive.find((s) => {
    const sId = s.step_key || (s as any).id;
    return !state.completedSteps.has(sId);
  });

  if (!nextStep) return null;

  const chapters = data.chapters;
  for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
    const activeSteps = getActiveStepsForStage(data, cIdx, state.metadata, state.filingType);
    const isInChapter = activeSteps.some(
      (s: any) => (s.step_key || s.id) === (nextStep.step_key || (nextStep as any).id)
    );
    if (isInChapter) {
      // Return the index in the raw steps array (not the filtered active list)
      // since setCurrentStep / StepView index into raw chapter.steps
      const rawSteps = (chapters[cIdx] as RoadmapChapterV3).steps || [];
      const rawIdx = rawSteps.findIndex(
        (s: any) => (s.step_key || s.id) === (nextStep.step_key || (nextStep as any).id)
      );
      return { step: nextStep, chapterIdx: cIdx, stepIdxInChapter: rawIdx !== -1 ? rawIdx : 0 };
    }
  }

  return null;
}

/**
 * Calculates progress for a specific chapter.
 */
export function getStageProgress(data: RoadmapDataV3, chapterIdx: number, state: WizardState) {
  const activeSteps = getActiveStepsForStage(data, chapterIdx, state.metadata, state.filingType);
  if (activeSteps.length === 0) return { done: 0, total: 0, pct: 0 };

  const done = activeSteps.filter((s) => {
    const sId = s.step_key || (s as any).id;
    return state.completedSteps.has(sId);
  }).length;

  return {
    done,
    total: activeSteps.length,
    pct: Math.round((done / activeSteps.length) * 100),
  };
}

/**
 * Checks if a chapter should be unlocked (all steps in previous chapter completed).
 */
export function isStageUnlocked(
  data: RoadmapDataV3,
  chapterIdx: number,
  state: WizardState
): boolean {
  if (chapterIdx === 0) return true; // First chapter is always unlocked

  // If this chapter itself has any progress or is completed, it must be unlocked
  const currentChapterProgress = getStageProgress(data, chapterIdx, state);
  if (currentChapterProgress.done > 0 || currentChapterProgress.pct === 100) return true;

  const prevChapterProgress = getStageProgress(data, chapterIdx - 1, state);
  return prevChapterProgress.done === prevChapterProgress.total && prevChapterProgress.total > 0;
}

/**
 * Calculates document review progress for a step.
 */
export function getDocumentReviewProgress(step: any, metadata: any) {
  const documentItems = step.document_items || [];

  // Tool-based doc steps
  let toolItems: any[] = [];
  if (step.tool_data?.doc_list?.groups) {
    toolItems = step.tool_data.doc_list.groups.flatMap((g: any) => g.items || []);
  } else if (step.tool_data?.groups) {
    toolItems = step.tool_data.groups.flatMap((g: any) => g.items || []);
  }

  const items = documentItems.length > 0 ? documentItems : toolItems;

  if (items.length === 0) {
    return {
      reviewed: 0,
      total: 0,
      requiredReviewed: 0,
      requiredTotal: 0,
      percentage: 0,
      isComplete: true,
    };
  }

  const docReviewStatus = (metadata?.docReviewStatus as Record<string, string>) || {};

  // Only required items block completion
  const requiredItems = items.filter(
    (d: any) => !d.group || d.group === "Required Now" || d.group === "USCIS Intake Order"
  );

  const reviewedCount = items.filter((d: any) => docReviewStatus[d.id] === "reviewed").length;

  const requiredReviewedCount = requiredItems.filter(
    (d: any) => docReviewStatus[d.id] === "reviewed"
  ).length;

  const isComplete =
    requiredItems.length === 0
      ? false
      : requiredReviewedCount >= requiredItems.length;

  return {
    reviewed: reviewedCount,
    total: items.length,
    requiredReviewed: requiredReviewedCount,
    requiredTotal: requiredItems.length,
    percentage: items.length > 0 ? Math.round((reviewedCount / items.length) * 100) : 0,
    isComplete,
  };
}

/**
 * Calculates Quest progress for a suite.
 */
export function getQuestProgress(step: any, state: any) {
  const questData = step.quest_data;
  if (!questData) return { answered: 0, total: 0, percentage: 0, isComplete: true };

  const stepKey = step.step_key || step.id;
  const answers = state.answers || {};
  const completedSteps = state.completedSteps;

  if (completedSteps && completedSteps.has && completedSteps.has(stepKey)) {
    return { answered: 1, total: 1, percentage: 100, isComplete: true };
  }

  const suites = questData.suites || questData.quests || [];

  if (suites.length === 0) {
    const hasAnyAnswer = answers[stepKey] && Object.keys(answers[stepKey]).length > 0;
    return {
      answered: hasAnyAnswer ? 1 : 0,
      total: 1,
      percentage: hasAnyAnswer ? 100 : 0,
      isComplete: hasAnyAnswer,
    };
  }

  let totalRequired = 0;
  let totalAnswered = 0;

  suites.forEach((suite: any) => {
    const screens = suite.screens || [];
    screens.forEach((screen: any) => {
      if (screen.required === false) return;
      totalRequired++;

      const questLevelAnswer = answers[questData.id]?.[screen.id];
      const flatAnswer = answers[`${stepKey}_${suite.id}_${screen.id}`];
      const suiteLevelAnswer = answers[suite.id]?.[screen.id];

      if (
        (questLevelAnswer !== undefined && questLevelAnswer !== null && questLevelAnswer !== "") ||
        (flatAnswer !== undefined && flatAnswer !== null && flatAnswer !== "") ||
        (suiteLevelAnswer !== undefined && suiteLevelAnswer !== null && suiteLevelAnswer !== "")
      ) {
        totalAnswered++;
      }
    });
  });

  if (totalRequired === 0) {
    const hasAnyAnswer = Object.keys(answers).some(
      (k) => k.includes(stepKey) || k.includes(questData.id || "")
    );
    return {
      answered: hasAnyAnswer ? 1 : 0,
      total: 1,
      percentage: hasAnyAnswer ? 100 : 0,
      isComplete: hasAnyAnswer,
    };
  }

  const isComplete = totalAnswered >= totalRequired;
  return {
    answered: totalAnswered,
    total: totalRequired,
    percentage: Math.round((totalAnswered / totalRequired) * 100),
    isComplete,
  };
}

export function computeAgeYears(dateOfBirth?: string): number | null {
  if (!dateOfBirth) return null;
  const birth = new Date(dateOfBirth);
  if (isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

/**
 * Filters a `doc_list` group array for an F-4 applicant by optional
 * `applicant_relations` and `min_age` item constraints.
 */
export function filterCivilDocGroupsForApplicant<
  TItem extends {
    applicant_relations?: ApplicantRelation[];
    min_age?: number;
  },
  TGroup extends {
    items: TItem[];
  },
>(groups: TGroup[], applicant: JourneyApplicant | null | undefined): TGroup[] {
  if (!applicant) return groups;
  const age = computeAgeYears(applicant.dateOfBirth);
  return groups
    .map((group) => ({
      ...group,
      items: (group.items || []).filter((item) => {
        if (
          item.applicant_relations &&
          item.applicant_relations.length > 0 &&
          !item.applicant_relations.includes(applicant.relation)
        ) {
          return false;
        }
        if (typeof item.min_age === "number" && age !== null && age < item.min_age) {
          return false;
        }
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Filters a journey's applicant roster (principal + derivatives) for a per-applicant step
 * using `step.applicant_visible_when` and excludes soft-removed applicants.
 */
export function getApplicantsForStep(
  step: RoadmapStepV3,
  applicants: JourneyApplicant[] = []
): JourneyApplicant[] {
  const active = applicants.filter((a) => a.status !== "removed");
  if (step.applicant_scope !== "per_applicant") return [];

  const rules: ApplicantVisibleWhen | undefined = step.applicant_visible_when;
  if (!rules) return active;

  return active.filter((applicant) => {
    if (rules.relation && rules.relation.length > 0 && !rules.relation.includes(applicant.relation)) {
      return false;
    }
    if (rules.status && rules.status.length > 0 && applicant.status !== "removed") {
      if (!rules.status.includes(applicant.status)) return false;
    }
    if (rules.minAge !== undefined) {
      const age = computeAgeYears(applicant.dateOfBirth);
      // If DOB is unknown yet, keep the applicant visible rather than silently hiding a required step.
      if (age !== null && age < rules.minAge) {
        return false;
      }
    }
    return true;
  });
}

/**
 * Computes sub-step completion counts for a per-applicant step from `step.metadata.applicants`.
 * Applicants marked "joining_later" (on their roster entry or sub-step status) do not block
 * parent step completion.
 */
export function getStepApplicantProgress(
  step: RoadmapStepV3,
  stepMetadata: { applicants?: StepApplicantMetadataMap } | undefined,
  applicants: JourneyApplicant[] = []
) {
  const visible = getApplicantsForStep(step, applicants);
  const progressMap: StepApplicantMetadataMap = stepMetadata?.applicants || {};

  let done = 0;
  let counted = 0;
  let joiningLater = 0;

  for (const applicant of visible) {
    const entry = progressMap[applicant.id];
    const isJoiningLater =
      applicant.status === "joining_later" || entry?.status === "joining_later";

    if (isJoiningLater) {
      joiningLater++;
      continue;
    }

    counted++;
    if (entry?.status === "done") {
      done++;
    }
  }

  return {
    done,
    counted,
    joiningLater,
    totalVisible: visible.length,
    isComplete: counted > 0 && done >= counted,
  };
}

/**
 * Resolves the active applicant list for a journey, preferring CandidateContext
 * `activeApplicants` when populated and falling back to `metadata.f4Derivatives`.
 */
export function resolveApplicantsList(
  candidateApplicants?: JourneyApplicant[] | null,
  metadata?: { f4Derivatives?: JourneyApplicant[] } | null
): JourneyApplicant[] {
  if (candidateApplicants && candidateApplicants.length > 0) {
    const hasDerivativesInCtx = candidateApplicants.some((a) => a.id !== "principal");
    if (hasDerivativesInCtx || !metadata?.f4Derivatives?.length) {
      return candidateApplicants;
    }
    const principal = candidateApplicants[0];
    return [principal, ...metadata.f4Derivatives];
  }
  const fallbackDerivatives = Array.isArray(metadata?.f4Derivatives)
    ? metadata!.f4Derivatives
    : [];
  return [
    {
      id: "principal",
      relation: "Principal",
      fullName: "Principal Sibling",
      status: "active",
    },
    ...fallbackDerivatives,
  ];
}
