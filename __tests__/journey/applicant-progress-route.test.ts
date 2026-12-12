import { createFakeSupabase, type Row } from "../candidate/fakeSupabase";

const USER = { id: "user-1" };
let tables: Record<string, Row[]>;
let userClient: any;
const rpc = jest.fn();
const recompute = jest.fn();

jest.mock("@/lib/supabase/server", () => ({ createClient: async () => userClient }));
jest.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: { rpc: (...a: any[]) => rpc(...a) } }));
jest.mock("@/lib/security/session-guard", () => ({
  requireActiveSession: async () =>
    userClient.__signedIn
      ? { ok: true, context: { user: USER } }
      : { ok: false, response: new Response(null, { status: 401 }) },
}));
jest.mock("@/lib/journey/initializeCache", () => ({ invalidateInitializeCacheForUser: jest.fn() }));
jest.mock("@/lib/journey/applicantStepProgressService", () => ({
  recomputePerApplicantParent: (...a: any[]) => recompute(...a),
}));
jest.mock("@/lib/journey/applicantStepRules", () => ({
  resolveServerStepRules: (step: any) => ({
    scope: step.metadata?.applicant_scope ?? "case",
    applicantVisibleWhen: step.metadata?.applicant_visible_when,
  }),
}));
jest.mock("@/lib/journey/f4ApplicantProjection", () => ({
  isF4JourneyType: (t: string) => /^f-?4(_|$)/i.test(t),
}));

import { PATCH } from "@/app/api/steps/[id]/applicant-progress/route";

const STEP_ID = "11111111-1111-4111-8111-111111111111";
const DRV = "drv-22222222-2222-4222-8222-222222222222";
const OTHER_SIBLING_DRV = "drv-33333333-3333-4333-8333-333333333333";

function setup({ scope = "per_applicant", rule = {}, tier = "premium", owner = USER.id, signedIn = true } = {}) {
  tables = {
    user_profiles: [
      {
        id: USER.id,
        profile_details: {
          candidates: [
            { id: "candidate-1", relation: "Sibling", visaCategory: "F-4", fullName: "Ali",
              derivatives: [{ id: DRV, relation: "Child", fullName: "Sara", status: "active", removed: false }] },
            { id: "candidate-2", relation: "Sibling", visaCategory: "F-4", fullName: "Omar",
              derivatives: [{ id: OTHER_SIBLING_DRV, relation: "Child", fullName: "Zain", status: "active", removed: false }] },
          ],
        },
      },
    ],
    steps: [
      {
        id: STEP_ID,
        step_key: "f4_step_3_4",
        chapter_id: "ch-1",
        status: "not_started",
        metadata: { applicant_scope: scope, applicant_visible_when: rule },
        chapters: {
          journey_id: "j-1",
          journeys: { id: "j-1", user_id: owner, journey_type: "f4", subscription_tier: tier },
        },
      },
    ],
  };
  userClient = createFakeSupabase(tables, { user: USER });
  userClient.__signedIn = signedIn;
  rpc.mockReset().mockResolvedValue({ data: { applicants: { [DRV]: { status: "done" } } }, error: null });
  recompute.mockReset().mockResolvedValue({
    status: "in_progress", completion_percentage: 50, completed_at: null,
    progress: { done: 1, counted: 2 },
  });
}

const call = (body: unknown, id = STEP_ID) =>
  PATCH(new Request("http://localhost", { method: "PATCH", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id }),
  });

describe("PATCH /api/steps/[id]/applicant-progress", () => {
  it("rejects unauthenticated users", async () => {
    setup({ signedIn: false });
    expect((await call({ applicantId: DRV, status: "done" })).status).toBe(401);
  });

  it("rejects a step from another user's journey", async () => {
    setup({ owner: "someone-else" });
    expect((await call({ applicantId: DRV, status: "done" })).status).toBe(404);
  });

  it("rejects an applicant from another sibling candidate", async () => {
    setup();
    expect((await call({ applicantId: OTHER_SIBLING_DRV, status: "done" })).status).toBe(400);
  });

  it("rejects unknown applicants and invalid statuses", async () => {
    setup();
    expect((await call({ applicantId: "drv-x", status: "done" })).status).toBe(400);
    expect((await call({ applicantId: DRV, status: "completed" })).status).toBe(400);
  });

  it("rejects case-scoped steps and hidden applicants", async () => {
    setup({ scope: "case" });
    expect((await call({ applicantId: DRV, status: "done" })).status).toBe(400);
    setup({ rule: { relation: ["Spouse"] } });
    expect((await call({ applicantId: DRV, status: "done" })).status).toBe(400);
  });

  it("refuses joining_later for the main applicant with a clear code", async () => {
    setup();
    const res = await call({ applicantId: "principal", status: "joining_later" });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("PRINCIPAL_CANNOT_JOIN_LATER");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects free journeys", async () => {
    setup({ tier: "free" });
    expect((await call({ applicantId: DRV, status: "done" })).status).toBe(403);
  });

  it("merges via the server-only RPC and returns the reconciled parent", async () => {
    setup();
    const res = await call({ applicantId: DRV, status: "done" });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("set_step_applicant_status", {
      p_step_id: STEP_ID, p_applicant_id: DRV, p_status: "done",
    });
    expect(body.data.parent.status).toBe("in_progress");
  });
});
