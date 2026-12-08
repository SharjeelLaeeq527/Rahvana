import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import {
  filterCivilDocGroupsForApplicant,
  getApplicantsForStep,
  getStepApplicantProgress,
  resolveApplicantsList,
} from "@/app/components/journey-engine/journeyHelpers";
import type { RoadmapStepV3 } from "@/app/components/journey-engine/types";
import { F4_PROFILE } from "@/lib/case-strength/categories/f4";
import type { ApplicantRelation, JourneyApplicant } from "@/types/applicant";
import { mapDocumentNameToId } from "@/lib/document-vault/journey-mapping";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import f4Data from "@/data/visa-category/f-4.json";

describe("F-4 per-applicant step progress and WaitDocs case strength", () => {
  const step: RoadmapStepV3 = {
    step_key: "step_2_f4_wait_docs",
    step_number: 3,
    step_name: "Keep Passports & Civil Records Valid",
    step_short_description: "Verify passports & NADRA records",
    step_description: "Keep records valid",
    step_type: "tool",
    dependencies: ["step_2_f4_pd_wait"],
    visible_when: {},
    estimated_duration_days: 1,
    is_required: true,
    display_order: 3,
    applicant_scope: "per_applicant",
  };

  it("falls back cleanly to metadata.f4Derivatives when CandidateContext has only principal", () => {
    const fallbackDerivatives: JourneyApplicant[] = [
      { id: "drv-1", relation: "Spouse", fullName: "Sara", status: "active", removed: false },
    ];
    const resolved = resolveApplicantsList(
      [{ id: "principal", relation: "Principal", fullName: "Ahmed", status: "active", removed: false }],
      { f4Derivatives: fallbackDerivatives }
    );
    expect(resolved.map((a) => a.id)).toEqual(["principal", "drv-1"]);
  });

  it("completes parent only when all counted applicants are done and reopens if a person is added", () => {
    const initialApplicants: JourneyApplicant[] = [
      { id: "principal", relation: "Principal", fullName: "Ahmed", status: "active", removed: false },
      { id: "drv-spouse", relation: "Spouse", fullName: "Sara", status: "active", removed: false },
    ];

    const stepMeta = {
      applicants: {
        principal: { status: "done" as const },
        "drv-spouse": { status: "done" as const },
      },
    };

    expect(getStepApplicantProgress(step, stepMeta, initialApplicants).isComplete).toBe(true);

    // Adding a new active child reopens completion until they are also marked done or joining later
    const withNewChild: JourneyApplicant[] = [
      ...initialApplicants,
      { id: "drv-baby", relation: "Child", fullName: "Zain", status: "active", removed: false },
    ];
    const reopened = getStepApplicantProgress(step, stepMeta, withNewChild);
    expect(reopened.done).toBe(2);
    expect(reopened.counted).toBe(3);
    expect(reopened.isComplete).toBe(false);

    // Filtering respects active vs removed
    expect(getApplicantsForStep(step, withNewChild)).toHaveLength(3);
  });

  it("flags expired passports in F4 step_2_f4_wait_docs checker", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_f4_wait_docs;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          applicants: {
            "drv-spouse": {
              waitDocs: {
                passportStatus: "expired",
                passportExpiryDate: "2024-01-01",
              },
            },
          },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(issues.some((c) => c.level === "critical" && /expired/i.test(c.title))).toBe(true);
  });

  it("checks per-applicant IV fee statuses in F4 step_2_2 checker", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_2;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          nvcFeeStatus: {
            aos: "Paid",
            iv: "In process",
            ivByApplicant: {
              principal: "Paid",
              "drv-spouse": "Not paid",
            },
          },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(issues.some((c) => /1 accompanying applicant IV fee/i.test(c.title))).toBe(true);
  });

  it("checks principal I-130 vs DS-260 DOB mismatch in F4 step_2_3 checker", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_3;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          consistencyBaseline: {
            petitionerDateOfBirth: "1980-01-10",
            beneficiaryDateOfBirth: "1985-04-20",
          },
          applicants: {
            principal: {
              ds260Baseline: {
                petitionerDateOfBirth: "1980-01-10",
                beneficiaryDateOfBirth: "1985-04-21",
                capturedAt: "2026-12-01T00:00:00Z",
              },
            },
          },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(issues.some((c) => c.level === "critical" && /does not match I-130/i.test(c.title))).toBe(
      true
    );
  });

  it("filters F-4 step_2_4 civil docs per role and age 16+ PCC rule and checks per applicant", () => {
    const ch2 = f4Data.chapters.find((c) => c.chapter_key === "chapter_2");
    const step24 = ch2?.steps.find((s) => s.step_key === "step_2_4") as unknown as RoadmapStepV3 & {
      tool_data: {
        doc_list: {
          groups: Array<{
            id: string;
            items: Array<{
              id: string;
              title: string;
              applicant_relations?: ApplicantRelation[];
              min_age?: number;
            }>;
          }>;
        };
      };
    };
    expect(step24).toBeDefined();

    const groups = step24.tool_data.doc_list.groups;
    const youngChild: JourneyApplicant = {
      id: "child-young",
      relation: "Child",
      fullName: "Young Child",
      dateOfBirth: "2015-05-01",
      status: "active",
      removed: false,
    };
    const spouse: JourneyApplicant = {
      id: "spouse-1",
      relation: "Spouse",
      fullName: "Spouse One",
      dateOfBirth: "1988-02-01",
      status: "active",
      removed: false,
    };

    const childReqIds =
      filterCivilDocGroupsForApplicant(groups, youngChild).find((g) => g.id === "required")
        ?.items.map((i) => i.id) || [];
    expect(childReqIds).toContain("passport");
    expect(childReqIds).toContain("applicant-birth");
    expect(childReqIds).not.toContain("police");
    expect(childReqIds).not.toContain("petitioner-birth");
    expect(childReqIds).not.toContain("spouse-marriage");

    const spouseReqIds =
      filterCivilDocGroupsForApplicant(groups, spouse).find((g) => g.id === "required")
        ?.items.map((i) => i.id) || [];
    expect(spouseReqIds).toContain("spouse-marriage");
    expect(spouseReqIds).toContain("police");
    expect(spouseReqIds).not.toContain("petitioner-birth");

    const checker = F4_PROFILE.stepCheckers.step_2_4;
    expect(checker).toBeDefined();
    const issues = checker!({
      state: {
        metadata: {
          f4Derivatives: [
            {
              id: "spouse-1",
              relation: "Spouse",
              fullName: "Spouse One",
              dateOfBirth: "1988-02-01",
              status: "active",
              removed: false,
            },
          ],
          applicants: {
            principal: {
              civilDocsStatus: {
                passport: "reviewed",
                "applicant-birth": "reviewed",
                "petitioner-birth": "reviewed",
                police: "reviewed",
              },
            },
            "spouse-1": {
              civilDocsStatus: {
                passport: "reviewed",
              },
            },
          },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
      step: step24,
    });

    expect(
      issues.some((c) => c.level === "critical" && c.title.includes("[Spouse One]") && /Nikah Nama/i.test(c.title))
    ).toBe(true);
    expect(issues.some((c) => c.title.includes("[Principal Sibling]"))).toBe(false);

    // Every doc item in F-4 step_2_4 must resolve to an F-4-enabled vault definition
    for (const group of groups) {
      for (const item of group.items) {
        const defId = mapDocumentNameToId(item.title);
        const def = ALL_DOCUMENTS.find((d) => d.id === defId);
        expect(def).toBeDefined();
        expect(def?.applicableVisas?.includes("F-4")).toBe(true);
      }
    }
  });

  it("warns in F4 step_2_5 checker when sponsorship householdSize undercounts accompanying derivatives", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_5;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
            {
              id: "drv-child",
              relation: "Child",
              fullName: "Ali",
              status: "active",
              removed: false,
            },
          ],
          sponsorshipResult: {
            householdSize: 2,
            isEligible: true,
          },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some((c) => c.level === "warning" && /may omit accompanying F-4 family members/i.test(c.title))
    ).toBe(true);
  });

  it("reminds F4 step_2_6 checker to file standard Form I-864 when derivatives accompany", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_6;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          selectedScenario: "pet-only",
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some(
        (c) => /accompanying F-4 applicants/i.test(c.title) && /Form I-864EZ/i.test(c.hint || "")
      )
    ).toBe(true);
  });

  it("reminds F4 step_2_7 checker to cover all accompanying applicants when adding a joint sponsor or household member", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_7;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          jsCount: 1,
          hhCount: 0,
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
            {
              id: "drv-child",
              relation: "Child",
              fullName: "Ali",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some((c) => /Include all 3 accompanying F-4 applicants/i.test(c.title))
    ).toBe(true);
  });

  it("gates F4 step_2_8 checker on per-applicant DS-260 and Civil Docs completion", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_8;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        completedSteps: new Set<string>(),
        applicantProgressByStep: {
          step_2_3: {
            principal: { status: "done" },
            "drv-spouse": { status: "todo" },
          },
          step_2_4: {
            principal: { status: "done" },
            "drv-spouse": { status: "done" },
          },
        },
        metadata: {
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
          sponsorshipResult: { isEligible: false },
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some(
        (c) =>
          c.level === "warning" &&
          /DS-260 not finished/i.test(c.title) &&
          /Sara/.test(c.hint || "")
      )
    ).toBe(true);
    expect(issues.some((c) => c.level === "critical")).toBe(true);
    expect(issues.some((c) => /all 2 accompanying applicants/i.test(c.title))).toBe(true);
  });

  it("reminds F4 step_2_9 checker to monitor per-applicant CEAC review messages", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_9;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          submissionSaved: true,
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some((c) => /all 2 accompanying applicants/i.test(c.title))
    ).toBe(true);
  });

  it("prompts F4 step_2_10 checker to verify all accompanying applicants are Accepted before DQ and watch Final Action Date", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_10;
    expect(checker).toBeDefined();

    const preDq = checker!({
      state: {
        metadata: {
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });
    expect(preDq.some((c) => /all 2 accompanying applicants/i.test(c.hint || ""))).toBe(true);

    const postDq = checker!({
      state: {
        metadata: {
          dqDate: "2026-12-01",
          priorityDateCurrent: false,
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });
    expect(postDq.some((c) => /Final Action Date/i.test(c.title))).toBe(true);
  });

  it("reminds F4 step_2_11 checker about Chart A Final Action Date and passport validity for accompanying applicants", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_11;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          dqDate: "2026-12-01",
          priorityDateCurrent: false,
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(issues.some((c) => /Final Action Date/i.test(c.title))).toBe(true);
    expect(issues.some((c) => /all 2 accompanying applicants/i.test(c.title))).toBe(true);
  });

  it("reminds F4 step_2_12 checker to verify all accompanying applicants appear on the Interview Letter", () => {
    const checker = F4_PROFILE.stepCheckers.step_2_12;
    expect(checker).toBeDefined();

    const issues = checker!({
      state: {
        metadata: {
          interviewDate: "2027-01-15",
          f4Derivatives: [
            {
              id: "drv-spouse",
              relation: "Spouse",
              fullName: "Sara",
              status: "active",
              removed: false,
            },
          ],
        },
      } as unknown as WizardState,
      uploadedDocuments: [],
      eligibilityAnswers: {},
    });

    expect(
      issues.some((c) => /all 2 accompanying applicants are listed on the Interview Letter/i.test(c.title))
    ).toBe(true);
  });
});
