/**
 * Reminder suppression (lib/notifications). Risk: an F-4 family gets "check your USCIS case
 * status" every month for 10+ years, because the reminder only stopped at the NVC case number,
 * which F-4 receives only when the priority date nears current.
 */

import { UnifiedReminderEngine } from "@/lib/notifications/UnifiedReminderEngine";
import { REMINDER_REGISTRY, type SuppressCondition } from "@/lib/notifications/reminderRegistry";

type JourneyStateLike = {
  completedStepKeys: Set<string>;
  metadata: Record<string, unknown>;
  ceacStatus: string | null;
};

// _isSuppressed is pure; the engine only stores the client.
const engine = new UnifiedReminderEngine({} as never) as unknown as {
  _isSuppressed(c: SuppressCondition, s: JourneyStateLike): boolean;
};
const state = (metadata: Record<string, unknown>): JourneyStateLike => ({
  completedStepKeys: new Set(),
  metadata,
  ceacStatus: null,
});

describe("'any' suppress condition", () => {
  const any: SuppressCondition = {
    type: "any",
    conditions: [
      { type: "metadata_key_exists", metadataKey: "a" },
      { type: "metadata_key_exists", metadataKey: "b" },
    ],
  };

  it("holds when any listed condition holds", () => {
    expect(engine._isSuppressed(any, state({}))).toBe(false);
    expect(engine._isSuppressed(any, state({ a: "x" }))).toBe(true);
    expect(engine._isSuppressed(any, state({ b: "x" }))).toBe(true);
  });
});

describe("c1_case_status_check", () => {
  const def = REMINDER_REGISTRY.find((r) => r.id === "c1_case_status_check")!;

  it("stops at I-130 approval (F-4: NVC can be 10+ years later)", () => {
    expect(engine._isSuppressed(def.suppressWhen, state({ receiptNum: "IOE1" }))).toBe(false);
    expect(
      engine._isSuppressed(def.suppressWhen, state({ receiptNum: "IOE1", approvalDate: "2026-12-01" }))
    ).toBe(true);
  });

  it("still stops at the NVC case number, as before", () => {
    expect(engine._isSuppressed(def.suppressWhen, state({ nvcCaseNum: "ISL2026" }))).toBe(true);
  });

  it("no longer promises 6-24 months", () => {
    expect(def.body).not.toMatch(/6-24 months/);
  });
});

it("every registry suppress condition evaluates on an empty journey", () => {
  for (const def of REMINDER_REGISTRY) {
    expect(() => engine._isSuppressed(def.suppressWhen, state({}))).not.toThrow();
  }
});

describe("F-4 wait-period reminders", () => {
  const def = (id: string) => {
    const d = REMINDER_REGISTRY.find((r) => r.id === id);
    if (!d) throw new Error(`missing reminder ${id}`);
    return d;
  };
  const withSteps = (keys: string[], metadata: Record<string, unknown> = {}): JourneyStateLike => ({
    completedStepKeys: new Set(keys),
    metadata,
    ceacStatus: null,
  });

  it("starts the INA 203(g) warning when the wait ends, not when the wait tool is saved", () => {
    expect(def("c2_f4_ina203g_1yr_warning").trigger).toEqual({
      type: "step_completed",
      stepKey: "step_2_f4_pd_wait",
    });
  });

  it("keeps the 203(g) warning out of the wait-period group that is cancelled when the wait ends", () => {
    expect(def("c2_f4_ina203g_1yr_warning").group).not.toBe(def("c2_f4_bulletin_check").group);
  });

  it("stops the monthly bulletin check once the wait step is done or NVC opened the case", () => {
    const s = def("c2_f4_bulletin_check").suppressWhen;
    expect(engine._isSuppressed(s, withSteps([]))).toBe(false);
    expect(engine._isSuppressed(s, withSteps(["step_2_f4_pd_wait"]))).toBe(true);
    expect(engine._isSuppressed(s, withSteps([], { nvcCaseNum: "ISL2026000001" }))).toBe(true);
  });
});
