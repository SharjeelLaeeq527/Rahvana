import fs from "fs";
import path from "path";

describe("I-20 verification Phase 9 hardening", () => {
  it("includes the Inngest dependency and durable function route", () => {
    const packageJson = JSON.parse(
      fs.readFileSync(path.join(process.cwd(), "package.json"), "utf8"),
    ) as { dependencies: Record<string, string> };
    expect(packageJson.dependencies.inngest).toBeDefined();
    expect(
      fs.existsSync(
        path.join(process.cwd(), "app/api/inngest/route.ts"),
      ),
    ).toBe(true);
  });

  it("defines retention and idempotency database controls", () => {
    const retentionSql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/20261231_02_add_i20_verification_retention.sql",
      ),
      "utf8",
    );
    const submissionSql = fs.readFileSync(
      path.join(
        process.cwd(),
        "supabase/migrations/20261231_01_add_i20_verification_submission_state.sql",
      ),
      "utf8",
    );

    expect(retentionSql).toContain("expires_at");
    expect(retentionSql).toContain("deleted_at");
    expect(submissionSql).toContain("idempotency_key");
  });

  it("defines owner-guarded deletion and status retry routes", () => {
    const deleteRoute = fs.readFileSync(
      path.join(
        process.cwd(),
        "app/api/i20-verification/[id]/route.ts",
      ),
      "utf8",
    );
    const statusRoute = fs.readFileSync(
      path.join(
        process.cwd(),
        "app/api/i20-verification/[id]/status/route.ts",
      ),
      "utf8",
    );

    expect(deleteRoute).toContain("eq(\"user_id\", auth.user.id)");
    expect(statusRoute).toContain("eq(\"user_id\", auth.user.id)");
  });
});
