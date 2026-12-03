import {
  isStageUnlocked,
  getStageProgress,
  getApplicantsForStep,
  getStepApplicantProgress,
} from "@/app/components/journey-engine/journeyHelpers";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { RoadmapDataV3, RoadmapStepV3 } from "@/app/components/journey-engine/types";
import type { JourneyApplicant } from "@/types/applicant";

describe("journeyHelpers - isStageUnlocked", () => {
  const mockData: RoadmapDataV3 = {
    chapters: [
      {
        id: "chapter1",
        chapter_key: "chapter1",
        chapter_name: "Chapter 1",
        steps: [
          { id: "step1.1", step_key: "step1.1", name: "Step 1.1" },
          { id: "step1.2", step_key: "step1.2", name: "Step 1.2" },
        ],
      },
      {
        id: "chapter2",
        chapter_key: "chapter2",
        chapter_name: "Chapter 2",
        steps: [
          { id: "step2.1", step_key: "step2.1", name: "Step 2.1" },
        ],
      },
      {
        id: "chapter3",
        chapter_key: "chapter3",
        chapter_name: "Chapter 3",
        steps: [
          { id: "step3.1", step_key: "step3.1", name: "Step 3.1" },
        ],
      },
    ],
  } as any;

  it("unlocks chapter 1 initially and locks other chapters", () => {
    const state: WizardState = {
      completedSteps: new Set(),
      metadata: {},
    } as any;

    expect(isStageUnlocked(mockData, 0, state)).toBe(true);
    expect(isStageUnlocked(mockData, 1, state)).toBe(false);
    expect(isStageUnlocked(mockData, 2, state)).toBe(false);
  });

  it("unlocks chapter 2 when chapter 1 is completed", () => {
    const state: WizardState = {
      completedSteps: new Set(["step1.1", "step1.2"]),
      metadata: {},
    } as any;

    expect(isStageUnlocked(mockData, 0, state)).toBe(true);
    expect(isStageUnlocked(mockData, 1, state)).toBe(true);
    expect(isStageUnlocked(mockData, 2, state)).toBe(false);
  });

  it("keeps chapter 2 unlocked if it has progress, even if chapter 1 becomes incomplete", () => {
    const state: WizardState = {
      // step1.2 is no longer completed (e.g. because of changing options), but step2.1 has progress
      completedSteps: new Set(["step1.1", "step2.1"]),
      metadata: {},
    } as any;

    expect(isStageUnlocked(mockData, 0, state)).toBe(true);
    expect(isStageUnlocked(mockData, 1, state)).toBe(true); // remains unlocked because step 2.1 is completed!
  });
});

describe("journeyHelpers - F-4 per-applicant visibility and progress", () => {
  const today = new Date();
  const yearsAgo = (years: number) => {
    const d = new Date(today);
    d.setFullYear(d.getFullYear() - years);
    return d.toISOString().slice(0, 10);
  };

  const applicants: JourneyApplicant[] = [
    { id: "principal", relation: "Principal", fullName: "Ahmed", dateOfBirth: yearsAgo(38), status: "active", removed: false },
    { id: "drv-spouse", relation: "Spouse", fullName: "Sara", dateOfBirth: yearsAgo(34), status: "active", removed: false },
    { id: "drv-teen", relation: "Child", fullName: "Zain", dateOfBirth: yearsAgo(18), status: "active", removed: false },
    { id: "drv-kid", relation: "Child", fullName: "Ali", dateOfBirth: yearsAgo(10), status: "joining_later", removed: false },
    { id: "drv-removed", relation: "Child", fullName: "Omar", dateOfBirth: yearsAgo(22), status: "removed", removed: true },
  ];

  const baseStep = {
    step_key: "step_2_4",
    step_number: 4,
    step_name: "Prepare Civil Documents",
    step_short_description: "Civil docs",
    step_description: "Civil docs",
    step_type: "tool",
    dependencies: [],
    visible_when: {},
    estimated_duration_days: 10,
    is_required: true,
    display_order: 4,
    applicant_scope: "per_applicant",
  } as RoadmapStepV3;

  it("excludes removed applicants and applies minAge / relation rules", () => {
    const pccStep: RoadmapStepV3 = {
      ...baseStep,
      applicant_visible_when: { minAge: 16 },
    };
    const pccApplicants = getApplicantsForStep(pccStep, applicants);
    expect(pccApplicants.map((a) => a.id)).toEqual(["principal", "drv-spouse", "drv-teen"]);

    const spouseStep: RoadmapStepV3 = {
      ...baseStep,
      applicant_visible_when: { relation: ["Spouse"] },
    };
    expect(getApplicantsForStep(spouseStep, applicants).map((a) => a.id)).toEqual(["drv-spouse"]);
  });

  it("excludes joining_later applicants from blocking parent completion", () => {
    const progress = getStepApplicantProgress(
      baseStep,
      {
        applicants: {
          principal: { status: "done" },
          "drv-spouse": { status: "done" },
          "drv-teen": { status: "done" },
        },
      },
      applicants
    );

    expect(progress).toEqual({
      done: 3,
      counted: 3,
      todo: 0,
      joiningLater: 1,
      isComplete: true,
      pct: 100,
    });
  });
});
