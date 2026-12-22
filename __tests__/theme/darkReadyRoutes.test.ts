import { isDarkReadyRoute, DARK_READY_PREFIXES, DARK_READY_EXACT } from "@/lib/theme/darkReadyRoutes";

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
      "/signature-image-processing",
      "/cspa-age-checker",
      "/case-status",
      "/guides/passport-guide",
      "/guides/police-verification-guide",
      "/guides/cnic-guide",
      "/guides/birth-certificate-guide",
      "/guides/frc-guide",
      "/guides/nikah-nama-guide",
      "/guides/polio-vaccination-guide",
      "/guides/step-parent-guide",
      "/guides/adoptive-parent-guide",
      "/guides/child-citizenship-guide",
      "/guides/f4-sibling-relationship-guide",
      "/visa-category/ir-1",
      "/visa-category/ir-5",
      "/visa-category/ir-2",
      "/visa-category/cr-2",
      "/visa-category/f-4",
      "/about",
      "/blog",
      "/privacy-policy",
      "/terms",
      "/cookie-policy",
      "/acceptable-use",
      "/interview-prep",
      "/221g-action-planner",
      "/pdf-processing",
      "/visa-forms",
      "/affidavit-support-calculator",
      "/book-consultation",
      "/book-appointment",
      "/police-verification",
      "/document-translation",
      "/resources",
      "/pricing",
      "/",
      "/visa-category/ir1-journey",
      "/visa-category/ir5-journey",
      "/visa-category/ir2-journey",
      "/visa-category/cr2-journey",
      "/visa-category/f4-journey",
      "/document-vault",
      "/portal-wallet",
      "/my-journeys",
      "/user-dashboard-v2",
      "/wallet",
      "/payment",
      "/user-dashboard",
      "/guides/my-guides",
    ]);
    expect(DARK_READY_EXACT).toEqual(["/visa-category", "/tools", "/guides", "/services"]);
    expect(isDarkReadyRoute("/login")).toBe(true);
    expect(isDarkReadyRoute("/signup")).toBe(true);
    expect(isDarkReadyRoute("/settings")).toBe(true);
    expect(isDarkReadyRoute("/profile")).toBe(true);
    expect(isDarkReadyRoute("/iv-tool")).toBe(true);
    expect(isDarkReadyRoute("/signature-image-processing")).toBe(true);
    expect(isDarkReadyRoute("/cspa-age-checker")).toBe(true);
    expect(isDarkReadyRoute("/case-status")).toBe(true);
    expect(isDarkReadyRoute("/guides/passport-guide")).toBe(true);
    expect(isDarkReadyRoute("/guides/child-citizenship-guide")).toBe(true);
    // The guides index is exact-only: unconverted guides under it stay light.
    expect(isDarkReadyRoute("/guides/")).toBe(true);
    expect(isDarkReadyRoute("/guides/asset-document-guide")).toBe(false);
    expect(isDarkReadyRoute("/interview-prep/my-sessions")).toBe(true);
    expect(isDarkReadyRoute("/visa-forms")).toBe(true);
    expect(isDarkReadyRoute("/visa-forms/i-130/wizard")).toBe(true);
    expect(isDarkReadyRoute("/affidavit-support-calculator/guide")).toBe(true);
    expect(isDarkReadyRoute("/document-translation/request/abc")).toBe(true);
    expect(isDarkReadyRoute("/police-verification/apply")).toBe(true);
    expect(isDarkReadyRoute("/user-dashboard")).toBe(true);
    expect(isDarkReadyRoute("/guides/my-guides")).toBe(true);
  });

  it("matches exact-only routes and converted route prefixes", () => {
    expect(isDarkReadyRoute("/visa-category")).toBe(true);
    expect(isDarkReadyRoute("/resources")).toBe(true);
    expect(isDarkReadyRoute("/resources/pcc-sindh")).toBe(true);
    expect(isDarkReadyRoute("/tools")).toBe(true);
    expect(isDarkReadyRoute("/guides")).toBe(true);
    expect(isDarkReadyRoute("/services")).toBe(true);
    // Journey dashboards share /visa-category/<slug> with the detail pages.
    expect(isDarkReadyRoute("/visa-category/ir-1")).toBe(true);
    expect(isDarkReadyRoute("/visa-category/f-4")).toBe(true);
    expect(isDarkReadyRoute("/visa-category/ir1-journey")).toBe(true);
    expect(isDarkReadyRoute("/visa-category/ir5-journey")).toBe(true);
    expect(isDarkReadyRoute("/document-vault/guide")).toBe(true);
    expect(isDarkReadyRoute("/portal-wallet")).toBe(true);
    expect(isDarkReadyRoute("/wallet/transactions")).toBe(true);
    expect(isDarkReadyRoute("/payment/success")).toBe(true);
    expect(isDarkReadyRoute("/user-dashboard")).toBe(true);
    expect(isDarkReadyRoute("/guides/my-guides")).toBe(true);
    expect(isDarkReadyRoute("/user-dashboard-x")).toBe(false);
    expect(isDarkReadyRoute("/visa-category/f4-journey")).toBe(true);
    expect(isDarkReadyRoute("/about")).toBe(true);
    expect(isDarkReadyRoute("/terms")).toBe(true);
  });
});
