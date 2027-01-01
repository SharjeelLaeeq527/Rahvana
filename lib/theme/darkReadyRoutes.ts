/**
 * Routes that have been converted to colour tokens and may render in dark mode.
 * Every other route is forced to light, whatever the user picked, so nobody lands
 * on a half-converted screen. Add an entry only after that whole route is done
 * (docs/dark-mode-implementation-plan.md).
 *
 * Two kinds of entry:
 *   "/login"        prefix: the route and everything under it ("/login", "/login/x"),
 *                   not "/login-help". "/" alone means the home page only.
 *   "=/visa-forms"  exact: that one path only, not its sub-routes. Use it when a
 *                   page is converted but a page under it is not yet.
 */
export const DARK_READY_PREFIXES: readonly string[] = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/mfa-setup",
  "/complete-profile",
  "/settings",
  "/profile",
  // Phase 6: tools (one per PR)
  "/iv-tool",
  "/passport",
  "/signature-image-processing",
  "/cspa-age-checker",
  "/case-status",
  "/ocr-document-testing",
  "/i20-document-verification",
  // Phase 6: guides (shared wizard shell + each guide's steps)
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
  // Phase 6: journey detail (marketing) pages. Listed per slug because
  // /visa-category/<x> also serves the real journey dashboards (ir1-journey, ...).
  "/visa-category/ir-1",
  "/visa-category/ir-5",
  "/visa-category/ir-2",
  "/visa-category/cr-2",
  "/visa-category/f-4",
  "/about",
  "/blog",
  // Legal pages (Phase 7: terms-related pages)
  "/privacy-policy",
  "/terms",
  "/cookie-policy",
  "/acceptable-use",
  // Phase 6: tools on ToolLayout + the form wizard (whole route incl. sub-pages)
  "/interview-prep",
  "/221g-action-planner",
  "/pdf-processing",
  "/visa-forms",
  "/affidavit-support-calculator",
  // Phase 6: services
  "/book-consultation",
  "/book-appointment",
  "/police-verification",
  "/document-translation",
  "/resources",
  // Marketing (Phase 7): pricing and the home page ("/" = home only)
  "/pricing",
  "/",
  // Phase 4: journey dashboard (journey-ui)
  "/visa-category/ir1-journey",
  "/visa-category/ir5-journey",
  "/visa-category/ir2-journey",
  "/visa-category/cr2-journey",
  "/visa-category/f4-journey",
  // Phase 4: document vault (+ its guide page)
  "/document-vault",
  "/portal-wallet",
  "/my-journeys",
  "/user-dashboard-v2",
  "/wallet",
  "/payment",
  "/user-dashboard",
  "/guides/my-guides",
];

/**
 * Routes that are dark-ready as an exact path only, not the routes under them.
 * Used where the index page is converted but its children are not: the journey
 * explorer (children = journey dashboards) and the standalone /tools, /guides,
 * /services catalogs (children = tools and guides).
 */
export const DARK_READY_EXACT: readonly string[] = [
  "/visa-category",
  "/tools",
  "/guides",
  "/services",
];

/** Routes that stay light forever (internal tools, paper-like pages). */
export const NEVER_DARK_PREFIXES: readonly string[] = ["/admin"];

function matchesPrefix(pathname: string, entry: string): boolean {
  if (entry.startsWith("=")) return pathname === entry.slice(1);
  if (entry === "/") return pathname === "/";
  return pathname === entry || pathname.startsWith(`${entry}/`);
}

export function isDarkReadyRoute(
  pathname: string | null | undefined,
  readyPrefixes: readonly string[] = DARK_READY_PREFIXES,
  readyExact: readonly string[] = DARK_READY_EXACT,
): boolean {
  if (!pathname) return false;
  if (NEVER_DARK_PREFIXES.some((p) => matchesPrefix(pathname, p))) return false;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (readyExact.includes(path)) return true;
  return readyPrefixes.some((p) => matchesPrefix(pathname, p));
}
