/**
 * F-1 session feedback: brevity and 214(b) intent coaching wired into the mock session report.
 * Practice coaching only; nothing here predicts a visa outcome.
 */
import bank from "@/data/interview-categories/f1-student/question-bank.json";
import irBank from "@/data/interview-categories/ir-1-spouse/question-bank.json";
import {
  buildF1SessionFeedback,
  F1_FEEDBACK_QUESTION_IDS,
  F1_INTENT_QUESTION_IDS,
  type F1FeedbackEvent,
} from "@/lib/interview-prep/f1/sessionFeedback";
import { generateSessionReport, type InterviewSession } from "@/lib/interview-prep/analyticsEngine";

const LONG_TEXT = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
const TARGET_TEXT =
  "I plan to return to Pakistan after my studies because my family and my business are there and I want to work with them.";

const q = (questionId: string, transcript: string, skipped = false): F1FeedbackEvent => ({
  type: "question",
  questionId,
  transcript,
  skipped,
});

describe("F-1 feedback question ids", () => {
  const f1Ids = (bank as { questions: Array<{ id: string }> }).questions.map((x) => x.id);

  it("every allowlisted id exists in the F-1 question bank", () => {
    for (const id of F1_FEEDBACK_QUESTION_IDS) {
      expect(f1Ids).toContain(id);
    }
  });

  it("covers every F-1 intent, online, DS-160 and funding question", () => {
    const prefixed = f1Ids.filter((id) => /^(intent|online|ds160|funding)-/.test(id));
    expect([...F1_FEEDBACK_QUESTION_IDS].sort()).toEqual(prefixed.sort());
  });

  it("intent coaching ids are a subset of the feedback ids", () => {
    for (const id of F1_INTENT_QUESTION_IDS) {
      expect(F1_FEEDBACK_QUESTION_IDS).toContain(id);
    }
  });

  it("does not coach IR-1 questions that share an intent- prefix", () => {
    const irIds = (irBank as { questions: Array<{ id: string }> }).questions.map((x) => x.id);
    const collisions = irIds.filter((id) => F1_FEEDBACK_QUESTION_IDS.includes(id));
    expect(collisions).toEqual([]);
    const feedback = buildF1SessionFeedback([q("intent-move-us", TARGET_TEXT)]);
    expect(feedback).toBeNull();
  });
});

describe("buildF1SessionFeedback", () => {
  it("returns null when no F-1 question was answered", () => {
    expect(buildF1SessionFeedback([])).toBeNull();
    expect(buildF1SessionFeedback([q("intent-return-plan", "   ")])).toBeNull();
    expect(buildF1SessionFeedback([q("intent-return-plan", TARGET_TEXT, true)])).toBeNull();
  });

  it("scores brevity and runs intent coaching on intent answers", () => {
    const feedback = buildF1SessionFeedback([q("intent-return-plan", TARGET_TEXT)]);
    expect(feedback).not.toBeNull();
    expect(feedback!.answers).toHaveLength(1);
    expect(feedback!.answers[0].brevity.band).toBe("target");
    expect(feedback!.answers[0].intent?.hasReturnPlan).toBe(true);
    expect(feedback!.answers[0].intent?.homeTiesNamed).toContain("my family");
    expect(feedback!.averageBrevity).toBe(100);
  });

  it("skips intent coaching for non-intent F-1 answers but still scores brevity", () => {
    const feedback = buildF1SessionFeedback([q("funding-available-funds", LONG_TEXT)]);
    expect(feedback!.answers[0].intent).toBeNull();
    expect(feedback!.answers[0].brevity.band).toBe("long");
    expect(feedback!.averageBrevity).toBeLessThan(100);
  });

  it("averages brevity across answers and de-duplicates intent tips", () => {
    const feedback = buildF1SessionFeedback([
      q("intent-us-stay", "I want to stay in the United States and get a green card."),
      q("intent-home-ties", "I want to stay in the United States and get a green card."),
    ]);
    expect(feedback!.answers).toHaveLength(2);
    const stayTips = feedback!.intentTips.filter((t) => t.includes("suggests a plan to stay"));
    expect(stayTips).toHaveLength(1);
  });

  it("ignores opening and closing events", () => {
    const feedback = buildF1SessionFeedback([
      { type: "opening", questionId: "intent-return-plan", transcript: TARGET_TEXT, skipped: false },
    ]);
    expect(feedback).toBeNull();
  });
});

describe("generateSessionReport F-1 section", () => {
  const session = (events: F1FeedbackEvent[]): InterviewSession => ({
    sessionId: "s1",
    events: events.map((e, i) => ({
      id: `e${i}`,
      type: e.type,
      questionId: e.questionId,
      transcript: e.transcript,
      durationSeconds: 30,
      skipped: e.skipped,
      timestamp: i,
    })),
    focusWarnings: 0,
    sessionEndReason: "completed",
    startedAt: 0,
    endedAt: 1,
  });

  it("includes F-1 feedback for an F-1 session", () => {
    const report = generateSessionReport(session([q("intent-return-plan", TARGET_TEXT)]), 10);
    expect(report.f1).not.toBeNull();
    expect(report.f1!.answers[0].questionId).toBe("intent-return-plan");
  });

  it("leaves f1 null for a non-F-1 session", () => {
    const report = generateSessionReport(session([q("intent-move-us", TARGET_TEXT)]), 10);
    expect(report.f1).toBeNull();
  });
});

describe("DS-160 reference details in F-1 feedback", () => {
  const FACTS = {
    schoolName: "Lahore University of Management Sciences",
    programName: "MS Computer Science",
    startDate: "August 2027",
    annualCost: "US$ 25,000",
  };
  const SCHOOL_ANSWER =
    "I study at Lahore University of Management Sciences in the MS Computer Science program, starting August 2027.";
  const COST_ANSWER = "The first year costs 25000 dollars and my father will pay for it.";

  it("reports a match when the answer contains the reference details", () => {
    const feedback = buildF1SessionFeedback(
      [q("ds160-school-program", SCHOOL_ANSWER)],
      FACTS
    );
    expect(feedback!.ds160Status).toBe("checked");
    const result = feedback!.answers[0].ds160!;
    expect(result.consistent).toBe(true);
    expect(result.mismatches).toEqual([]);
    expect(result.checks.map((c) => c.field).sort()).toEqual(["programName", "schoolName", "startDate"]);
  });

  it("reports a mismatch when the school is not in the answer", () => {
    const feedback = buildF1SessionFeedback(
      [q("ds160-school-program", "I study at a different college in the MS Computer Science program, starting August 2027.")],
      FACTS
    );
    const result = feedback!.answers[0].ds160!;
    expect(result.consistent).toBe(false);
    expect(result.mismatches).toEqual(["schoolName"]);
  });

  it("compares the annual cost by digits only", () => {
    const feedback = buildF1SessionFeedback([q("ds160-cost-funding", COST_ANSWER)], FACTS);
    expect(feedback!.answers[0].ds160!.consistent).toBe(true);
  });

  it("skips facts the applicant left blank instead of reporting them", () => {
    const feedback = buildF1SessionFeedback(
      [q("ds160-school-program", "I study the MS Computer Science program.")],
      { programName: "MS Computer Science", schoolName: "" }
    );
    const result = feedback!.answers[0].ds160!;
    expect(result.checks.map((c) => c.field)).toEqual(["programName"]);
    expect(result.consistent).toBe(true);
  });

  it("does not compare DS-160 facts against questions they do not apply to", () => {
    const feedback = buildF1SessionFeedback(
      [q("intent-return-plan", TARGET_TEXT)],
      FACTS
    );
    expect(feedback!.answers[0].ds160).toBeNull();
    expect(feedback!.ds160Status).toBe("no_matching_answers");
  });

  it("is unavailable when no reference details were entered", () => {
    const blank = buildF1SessionFeedback([q("ds160-cost-funding", COST_ANSWER)], {
      schoolName: "  ",
      annualCost: "",
    });
    expect(blank!.ds160Status).toBe("no_details");
    expect(blank!.answers[0].ds160).toBeNull();

    const none = buildF1SessionFeedback([q("ds160-cost-funding", COST_ANSWER)], null);
    expect(none!.ds160Status).toBe("no_details");
  });

  it("passes the facts through generateSessionReport for F-1 sessions only", () => {
    const sessionFor = (events: F1FeedbackEvent[]): InterviewSession => ({
      sessionId: "s2",
      events: events.map((e, i) => ({
        id: `e${i}`,
        type: e.type,
        questionId: e.questionId,
        transcript: e.transcript,
        durationSeconds: 30,
        skipped: e.skipped,
        timestamp: i,
      })),
      focusWarnings: 0,
      sessionEndReason: "completed",
      startedAt: 0,
      endedAt: 1,
    });
    const f1Report = generateSessionReport(sessionFor([q("ds160-cost-funding", COST_ANSWER)]), 10, FACTS);
    expect(f1Report.f1!.ds160Status).toBe("checked");

    // IR-1 isolation: an IR-1 intent question with the same facts gets no F-1 section at all.
    const irReport = generateSessionReport(sessionFor([q("intent-move-us", COST_ANSWER)]), 10, FACTS);
    expect(irReport.f1).toBeNull();
  });
});
