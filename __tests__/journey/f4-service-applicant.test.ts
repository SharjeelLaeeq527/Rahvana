import { resolveF4ServiceApplicant } from "@/lib/journey/f4ServiceApplicant";

const DRV = "drv-11111111-1111-1111-1111-111111111111";
const REMOVED = "drv-22222222-2222-2222-2222-222222222222";
const OTHER = "drv-33333333-3333-3333-3333-333333333333";

function supabaseWith(candidates: unknown[]) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    maybeSingle: async () => ({ data: { profile_details: { candidates } } }),
  };
  return { from: () => chain } as never;
}

const roster = [
  {
    id: "candidate-1",
    visaCategory: "F-4",
    derivatives: [
      { id: DRV, relation: "Spouse", status: "active" },
      { id: REMOVED, relation: "Child", status: "removed", removed: true },
    ],
  },
  { id: "candidate-2", visaCategory: "F-4", derivatives: [{ id: OTHER, status: "active" }] },
];

describe("resolveF4ServiceApplicant", () => {
  const sb = supabaseWith(roster);

  it("stores nothing for non-F-4 journeys", async () => {
    expect(await resolveF4ServiceApplicant(sb, "u", "IR1", DRV)).toEqual({
      ok: true,
      applicantId: null,
    });
  });

  it("recognises the real journey_type keys, not only 'F4'", async () => {
    for (const type of ["f4", "f4_candidate1", "f4_candidate2", "F4"]) {
      expect(await resolveF4ServiceApplicant(sb, "u", type, "principal")).toEqual({
        ok: true,
        applicantId: "principal",
      });
    }
  });

  it("accepts a derivative on the candidate's roster", async () => {
    expect(await resolveF4ServiceApplicant(sb, "u", "f4", DRV, "candidate-1")).toEqual({
      ok: true,
      applicantId: DRV,
    });
  });

  it("rejects a missing, removed, unknown or other-candidate applicant", async () => {
    expect((await resolveF4ServiceApplicant(sb, "u", "f4", "")).ok).toBe(false);
    expect((await resolveF4ServiceApplicant(sb, "u", "f4", REMOVED, "candidate-1")).ok).toBe(false);
    expect((await resolveF4ServiceApplicant(sb, "u", "f4", "drv-x", "candidate-1")).ok).toBe(false);
    expect((await resolveF4ServiceApplicant(sb, "u", "f4", OTHER, "candidate-1")).ok).toBe(false);
  });
});
