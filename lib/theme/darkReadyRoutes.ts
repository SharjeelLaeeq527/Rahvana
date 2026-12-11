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
  // Marketing (Phase 7): pricing and the home page ("/" = home only)
  "/pricing",
  "/",
  // Phase 4: journey dashboard (journey-ui branch)
  "/visa-category/ir1-journey",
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
): boolean {
  if (!pathname) return false;
  if (NEVER_DARK_PREFIXES.some((p) => matchesPrefix(pathname, p))) return false;
  return readyPrefixes.some((p) => matchesPrefix(pathname, p));
}
