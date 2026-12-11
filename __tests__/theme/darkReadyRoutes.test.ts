import { isDarkReadyRoute, DARK_READY_PREFIXES } from "@/lib/theme/darkReadyRoutes";

describe("isDarkReadyRoute", () => {
  const ready = ["/login", "/settings", "/"];

  it("matches a prefix and the routes under it", () => {
    expect(isDarkReadyRoute("/login", ready)).toBe(true);
    expect(isDarkReadyRoute("/login/reset", ready)).toBe(true);
    expect(isDarkReadyRoute("/settings/billing", ready)).toBe(true);
  });

  it("does not match a route that only starts with the same letters", () => {
    expect(isDarkReadyRoute("/login-help", ready)).toBe(false);
    expect(isDarkReadyRoute("/settingsx", ready)).toBe(false);
  });

  it("treats '/' as the home page only", () => {
    expect(isDarkReadyRoute("/", ready)).toBe(true);
    expect(isDarkReadyRoute("/pricing", ready)).toBe(false);
  });

  it("keeps never-dark routes light even if listed", () => {
    expect(isDarkReadyRoute("/admin", ["/admin"])).toBe(false);
    expect(isDarkReadyRoute("/admin/users", ["/"])).toBe(false);
  });

  it("matches an '=' entry on that exact path only", () => {
    const exact = ["=/visa-forms"];
    expect(isDarkReadyRoute("/visa-forms", exact)).toBe(true);
    expect(isDarkReadyRoute("/visa-forms/i-130/wizard", exact)).toBe(false);
    expect(isDarkReadyRoute("/visa-forms-x", exact)).toBe(false);
  });

  it("is false for an empty path", () => {
    expect(isDarkReadyRoute(null, ready)).toBe(false);
    expect(isDarkReadyRoute("", ready)).toBe(false);
  });

  it("lists the converted routes (Phase 3 shell + Phase 6 tools)", () => {
    expect(DARK_READY_PREFIXES).toEqual([
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/mfa-setup",
      "/complete-profile",
      "/settings",
      "/profile",
      "/iv-tool",
      "/passport",
      "/interview-prep",
      "/221g-action-planner",
      "/pdf-processing",
      "/visa-forms",
      "/affidavit-support-calculator",
      "/book-consultation",
      "/book-appointment",
      "/police-verification",
      "/document-translation",
      "/pricing",
      "/",
      "/visa-category/ir1-journey",
    ]);
    expect(isDarkReadyRoute("/login")).toBe(true);
    expect(isDarkReadyRoute("/signup")).toBe(true);
    expect(isDarkReadyRoute("/settings")).toBe(true);
    expect(isDarkReadyRoute("/profile")).toBe(true);
    expect(isDarkReadyRoute("/iv-tool")).toBe(true);
    expect(isDarkReadyRoute("/interview-prep/my-sessions")).toBe(true);
    expect(isDarkReadyRoute("/visa-forms")).toBe(true);
    expect(isDarkReadyRoute("/visa-forms/i-130/wizard")).toBe(true);
    expect(isDarkReadyRoute("/affidavit-support-calculator/guide")).toBe(true);
    expect(isDarkReadyRoute("/document-translation/request/abc")).toBe(true);
    expect(isDarkReadyRoute("/police-verification/apply")).toBe(true);
    expect(isDarkReadyRoute("/user-dashboard")).toBe(false);
  });
});
