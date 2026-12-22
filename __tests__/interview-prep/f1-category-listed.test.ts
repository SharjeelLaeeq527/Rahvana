/**
 * The interview prep picker only shows categories that getActiveCategories() returns.
 * F-1 (f1-student) must be in that list, or its card never appears for any user.
 */
import { categoryLoader } from "@/lib/interview-prep/category-loader";
import { resolveCategorySlug } from "@/lib/interview-prep/journey-category-map";

describe("F-1 interview prep category is listed", () => {
  it("returns f1-student for the United States picker", async () => {
    const categories = await categoryLoader.getActiveCategories("United States");
    const f1 = categories.find((c) => c.categorySlug === "f1-student");
    expect(f1).toBeDefined();
    expect(f1?.displayName).toBe("F-1 Student Visa");
    expect(f1?.isActive).toBe(true);
  });

  it("loads the F-1 questionnaire and question bank without error", async () => {
    const data = await categoryLoader.loadCategory("f1-student");
    expect(data.questionBank.questions.length).toBeGreaterThan(0);
    expect(data.questionnaire.categorySlug).toBe("f1-student");
  });

  it("maps the journey category name to the F-1 slug", () => {
    expect(resolveCategorySlug("F-1 Student Visa")).toBe("f1-student");
    expect(resolveCategorySlug("f1-student")).toBe("f1-student");
  });

  it("keeps the IR-1 card in the list", async () => {
    const categories = await categoryLoader.getActiveCategories("United States");
    expect(categories.map((c) => c.categorySlug)).toContain("ir-1-spouse");
  });
});
