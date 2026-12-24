/**
 * Feature flags gated by deploy environment.
 *
 * IR-5 (parent visa) is hidden on production until it is ready to launch.
 * The IR-5 code still ships in every build; only its user-facing entry points
 * are locked behind this flag.
 *
 * Resolution order for NEXT_PUBLIC_ENABLE_IR5:
 *   - "true"   -> force ON  (e.g. production launch day)
 *   - "false"  -> force OFF (e.g. test the hidden state on staging WITHOUT
 *                 changing NEXT_PUBLIC_ENVIRONMENT, so the tier toggle and other
 *                 dev-only features stay untouched)
 *   - unset    -> follow the environment: shown everywhere except production
 *
 * So staging (NEXT_PUBLIC_ENVIRONMENT=development) shows IR-5 by default,
 * production (NEXT_PUBLIC_ENVIRONMENT=production) hides it, the day IR-5 launches
 * we set NEXT_PUBLIC_ENABLE_IR5=true on production, and to preview the hidden
 * state on staging we set NEXT_PUBLIC_ENABLE_IR5=false there (then remove it).
 *
 * NEXT_PUBLIC_ vars are inlined at build time, so this works in both server
 * and client components.
 */
export const IR5_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_IR5 === "true" ||
  (process.env.NEXT_PUBLIC_ENABLE_IR5 !== "false" &&
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production");

export const IR2_ENABLED = true;

/** F-4 (sibling) journey is live; only selling/checkout is gated by F4_SALES_ENABLED below. */
export const F4_ENABLED = true;

/**
 * F-4 (sibling) journey plans on /pricing and in checkout. The F-4 journey itself is live;
 * only SELLING it is gated, because its prices are still placeholders
 * (`F4_PLAN_PRICES` in app/(main)/pricing/data/pricing.ts). Same resolution as IR-5:
 * NEXT_PUBLIC_ENABLE_F4_SALES "true" forces on, "false" forces off, unset = on everywhere
 * except production. Turn it on in production once the real prices are set.
 */
export const F4_SALES_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_F4_SALES === "true" ||
  (process.env.NEXT_PUBLIC_ENABLE_F4_SALES !== "false" &&
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production");

export const F1_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_F1 === "true" ||
  (process.env.NEXT_PUBLIC_ENABLE_F1 !== "false" &&
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production");

/**
 * Dark mode toggle (docs/dark-mode-implementation-plan.md). Same resolution as
 * NEXT_PUBLIC_ENABLE_IR5: "true" forces on, "false" forces off, unset = on
 * everywhere except production. Even when on, only routes listed in
 * lib/theme/darkReadyRoutes.ts ever render dark.
 */
/**
 * Dev tier toggle (PlanTierDevToggle), per journey: only on local + staging, where
 * NEXT_PUBLIC_ENVIRONMENT is exactly "development"; never on production. Rendered only
 * inside a journey dashboard; a picked tier applies to that journey row only, on the
 * client (useWizard, useJourneyPlan) and the server (lib/dev/devTierOverride.ts).
 */
export const DEV_TIER_TOGGLE_ENABLED = process.env.NEXT_PUBLIC_ENVIRONMENT === "development";

export const DARK_MODE_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DARK_MODE === "true" ||
  (process.env.NEXT_PUBLIC_ENABLE_DARK_MODE !== "false" &&
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production");
