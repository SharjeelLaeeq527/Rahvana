/** F-1 start date reminders: which ones are scheduled, when, and what stops them. */

import { f1ReminderMetadata, type F1DetailsRow } from "@/lib/journey/f1/reminderFacts";
import { REMINDER_REGISTRY } from "@/lib/notifications/reminderRegistry";
import { UnifiedReminderEngine } from "@/lib/notifications/UnifiedReminderEngine";
import { ReminderEngine } from "@/lib/reminders/ReminderEngine";

type Row = Record<string, unknown>;

/** Minimal in-memory Supabase: eq / in / not / like / or filters, insert, update, head count. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (table: string) => {
    let rows = (tables[table] ??= []);
    let patch: Row | null = null;
    const done = () => {
      if (patch) rows.forEach((r) => Object.assign(r, patch));
      return { data: rows, count: rows.length, error: null };
    };
    const q: Record<string, unknown> = {
      select: () => q,
      limit: () => q,
      order: () => q,
      lt: () => q,
      gte: () => q,
      lte: () => q,
      is: () => q,
      or: () => ((rows = []), q),
      like: () => ((rows = []), q),
      eq: (k: string, v: unknown) => ((rows = k.includes(".") ? rows : rows.filter((r) => r[k] === v)), q),
      in: (k: string, v: unknown[]) => ((rows = rows.filter((r) => v.includes(r[k]))), q),
      not: (k: string, _op: string, v: unknown) => ((rows = rows.filter((r) => r[k] !== v)), q),
      insert: async (r: Row | Row[]) => {
        for (const x of [r].flat()) tables[table].push({ id: String(tables[table].length + 1), ...x });
        return { error: null };
      },
      upsert: async (r: Row | Row[]) => (tables[table].push(...[r].flat()), { error: null }),
      update: (p: Row) => ((patch = p), q),
      single: async () => ({ data: done().data[0] ?? null, error: null }),
      maybeSingle: async () => ({ data: done().data[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve(done()).then(ok),
    };
    return q;
  };
  return { from } as never;
}

const setup = (type: string, details: F1DetailsRow | null) => {
  const tables: Record<string, Row[]> = {
    journeys: [{ id: "j", journey_type: type, metadata: {}, status: "in_progress", completion_percentage: 90 }],
    steps: [],
    case_data: [],
    ceac_scheduled_notifications: [],
    f1_journey_details: details ? [{ journey_id: "j", ...details }] : [],
  };
  const engine = new UnifiedReminderEngine(fakeDb(tables));
  const sync = async () => {
    await engine.checkAndScheduleAll("j");
    await engine.runSuppression("j");
  };
  const pending = () =>
    tables.ceac_scheduled_notifications.filter((r) => r.status === "pending").map((r) => r.reminder_id as string);
  return { tables, sync, pending };
};

const start = "2099-08-20";
const BOOKING = ["f1_book_interview_30d", "f1_book_interview_7d", "f1_book_interview_last_7d"];

describe("F-1 start date reminders", () => {
  it("schedules booking and start date reminders once a date is saved, only once", async () => {
    const { tables, sync, pending } = setup("f1", { program_start_date: start });
    await sync();
    await sync();
    expect(pending().sort()).toEqual([...BOOKING, "f1_start_no_visa_45d"].sort());
    const row = tables.ceac_scheduled_notifications.find((r) => r.reminder_id === "f1_start_no_visa_45d")!;
    const fire = new Date(row.fire_at as string);
    expect([fire.getFullYear(), fire.getMonth(), fire.getDate()]).toEqual([2099, 6, 6]); // 45 days before
  });

  it("schedules nothing without a date, or for another category", async () => {
    for (const [type, d] of [["f1", null], ["ir1", { program_start_date: start }]] as const) {
      const { sync, pending } = setup(type, d);
      await sync();
      expect(pending()).toEqual([]);
    }
  });

  it("stops booking reminders once booked, and switches to travel reminders once approved", async () => {
    const { tables, sync, pending } = setup("f1", { program_start_date: start });
    await sync();
    tables.steps.push({ step_key: "step_3_f1_booking", status: "completed" });
    await sync();
    expect(pending()).toEqual(["f1_start_no_visa_45d"]);
    tables.case_data.push({ journey_id: "j", data_key: "interviewOutcome", data_value: "approved" });
    await sync();
    expect(pending().sort()).toEqual(["f1_entry_window_opens", "f1_start_7d"]);
  });

  it("reschedules when the date changes, with a new number so the bell shows it again", async () => {
    const { tables, sync, pending } = setup("f1", { program_start_date: start });
    await sync();
    tables.f1_journey_details[0].program_start_date = "2099-12-01";
    await sync();
    expect(pending()).toHaveLength(4);
    for (const r of tables.ceac_scheduled_notifications.filter((x) => x.status === "pending"))
      expect(r.recurrence_count).toBe(1);
  });

  it("sends nothing about booking or the visa after a refusal", () => {
    const m = f1ReminderMetadata({ program_start_date: start }, new Set(), { interviewOutcome: "refused" });
    expect(m).toEqual({ f1BookingClosed: "true", f1VisaDecided: "true", f1VisaNotApproved: "true" });
  });

  it("has plain ASCII copy", () => {
    const defs = REMINDER_REGISTRY.filter((r) => r.id.startsWith("f1_"));
    expect(defs).toHaveLength(6);
    for (const d of defs) expect(d.title + d.body).toMatch(/^[\x20-\x7e]*$/);
  });
});

describe("generic reminders", () => {
  const titles = async (type: string) => {
    const { tables } = setup(type, null);
    await new ReminderEngine(fakeDb(tables)).generateReminders("j");
    return (tables.journey_reminders ?? []).map((r) => r.title).join(" | ");
  };
  it("never tells an F-1 student about USCIS, NVC or a medical exam, and keeps them for IR-1", async () => {
    expect(await titles("f1")).toBe("");
    expect(await titles("ir1")).toMatch(/USCIS Receipt.*NVC Fee.*Medical Exam/);
  });
});
