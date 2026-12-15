# Dark Mode - Implementation Plan

Follow the phases in order. Do not start a phase until the previous one's "Done when" is true.

---

## Phase 1: Dark palette

Draft ready: `docs/dark-mode-palette.md` (tokens, contrast check, open decisions).

1. Designer makes a token table: token name, light value, dark value.
2. Dark surfaces are dark navy (not pure black). Teal stays the brand colour, a bit brighter
   in dark.
3. Every text/background pair passes WCAG AA (4.5:1 body text, 3:1 large text and icons).

**Done when:** token table approved.

---

## Phase 2: Foundation (hidden from users) - DONE

Notes from the build:
- Phase 2 left out a plain `bg-brand` / `text-brand` class (old vault components carry those
  names); Phase 3 added `--color-brand`, so those vault classes now render teal.
- `--rahvana-primary` / `-light` / `-dark` keep their light values in dark mode: they are used
  both as button backgrounds (white text) and as text colours, so each screen moves to tokens
  during its migration.
- Text tokens give `text-strong`, `text-default`, `text-subtle`, `text-faint`.

### 2.1 Tokens - `app/globals.css`

Add to `:root` (light) and `.dark` (dark):

| Token | Use for |
|---|---|
| `--surface` / `--surface-raised` / `--surface-sunken` | page, card, inset areas |
| `--text-strong` / `--text-default` / `--text-subtle` / `--text-faint` | heading, body, secondary, placeholder |
| `--line` / `--line-strong` | borders, dividers |
| `--brand` / `--brand-hover` / `--brand-soft` / `--brand-contrast` | teal accents, buttons, chips |
| `--success`, `--success-soft`, `--warning`, `--warning-soft`, `--danger`, `--danger-soft`, `--info`, `--info-soft` | status text + status background |
| `--overlay` | modal backdrops |
| `--shadow-color` | shadows |

Also in `.dark`:
- Replace the shadcn grey values (`--background`, `--card`, `--primary` ...) with palette
  values. `--primary` must stay teal.
- Add a dark value for every `--rahvana-*`, `--rv-*`, `--guide-*` variable.

### 2.2 Tailwind classes - `app/globals.css`

In the existing `@theme inline { ... }` block, map each token, e.g.
`--color-surface: var(--surface);`. This gives `bg-surface`, `text-subtle`, `border-line`,
`bg-success-soft` and so on.

### 2.3 Native controls - `app/globals.css`

```css
:root { color-scheme: light; }
.dark { color-scheme: dark; }
.dark input:-webkit-autofill { /* palette colours */ }
```

### 2.4 Feature flag - `lib/feature-flags.ts`

```ts
export const DARK_MODE_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DARK_MODE === "true" ||
  (process.env.NEXT_PUBLIC_ENABLE_DARK_MODE !== "false" &&
    process.env.NEXT_PUBLIC_ENVIRONMENT !== "production");
```

### 2.5 Dark-ready route list - `lib/theme/darkReadyRoutes.ts` (new)

- `DARK_READY_PREFIXES: string[]` (starts empty).
- `isDarkReadyRoute(pathname)`.

Any route not in the list is forced to light.

### 2.6 Provider - `app/components/theme/AppThemeProvider.tsx` (new, client)

Wraps the existing `app/components/theme-provider.tsx` with:

```tsx
attribute="class"
defaultTheme="light"
enableSystem
disableTransitionOnChange
storageKey="rahvana-theme"
forcedTheme={DARK_MODE_ENABLED && isDarkReadyRoute(pathname) ? undefined : "light"}
```

`pathname` comes from `usePathname()`.

### 2.7 Layout - `app/layout.tsx`

- Replace the commented-out `ThemeProvider` block with `<AppThemeProvider>` around the same
  children.
- Add `suppressHydrationWarning` on `<html>`.

### 2.8 Toggle - `app/components/theme/ThemeToggle.tsx` (new)

- Options: Light / Dark / System.
- Render the current value only after mount (avoids hydration mismatch).
- Put it in the `SiteHeader` profile dropdown, only when `DARK_MODE_ENABLED`.
- On a forced-light route show "This page is light only for now".

### 2.9 Hardcoded colour check - `scripts/check-hardcoded-colors.mjs` (new)

- Counts per folder in `app/` and `components/`: `bg-white`, `text-gray-*`, `text-slate-*`,
  `bg-gray-*`, `bg-slate-*`, `border-gray-*`, `border-slate-*`, hex colours in `.ts/.tsx`.
- Compares with `scripts/color-baseline.json`; fails if any folder goes up.
- Add `"check:colors"` to `package.json` and run it in CI.

### 2.10 Docs

- `docs/PROJECT_KNOWLEDGE.md`: add a "Theming" section (tokens, provider, dark-ready list).
- `CLAUDE.md` critical rules: "Use colour tokens; never `bg-white` / `text-gray-*` / hex in TSX."

**Done when:** on staging the toggle works, the choice survives a reload with no flash, all
routes are still light, `npx tsc --noEmit` is clean, `npm run check:colors` passes.

---

## Phase 3: Global shell - DONE (pending a visual check on staging)

Leftover colours that are deliberate (light value kept, `dark:` variant added, or same in both
themes): tier badge colours in `UpgradeModal` / `PageGate` / `ResultGate`; the dark `Footer`; the
SiteHeader home-hero (transparent) state; the dark Quick Access tooltip and the image-zoom
overlay. `components/ui/lamp.tsx` (home only) moves to Phase 7; the PDF editor's
`SelectionHandles` stays light. The chat widget already used shadcn tokens.

Convert:

- `components/ui/*`
- `app/components/layout/*` (`ClientHeader`, `SiteHeader`, `MegaMenu`, `Footer`,
  `ClientWidgets`, mobile bottom nav)
- `app/components/shared/*`
- `UpgradeModal`, `LockedFeature`, `PageGate`, `ResultGate`, wallet modals
- `FloatingChatWidget`, `ChatInterface`
- Logo: add a light-on-dark version.

Then add to `DARK_READY_PREFIXES`: `/login`, `/signup`, password reset, settings / profile.

**Done when:** those routes look right in both themes on desktop and mobile.

---

## Phase 4: Logged-in core

One PR each, in this order. Add the route to the list after its PR is merged.

1. `/user-dashboard`, `/my-journeys`, notifications
2. Document vault (`app/components/document-vault/*`, `app/(tools)/document-vault`)
3. Journey dashboard (`app/components/journey-dashboard/*`): add a `.dark` block to
   `desktop.css` and `mobile.css` for their own variables; lower the opacity of the
   `dashboard.png` backdrop in dark.
4. `app/components/journey-engine/*` (do this after the new visa category branch merges)
5. `app/components/journey-spouse/*`
6. Portal wallet, wallet pages, pricing

Progress:
- [x] `app/components/journey-spouse/*` (IR-1 / CR-1 dashboard), route `/visa-category/ir1-journey`
  dark-ready (journey-ui branch).
- [x] Pricing (Phase 7 below).
- [x] Document vault (`/document-vault` + `/document-vault/guide`, dark-ready):
  `app/(tools)/document-vault`, `app/components/document-vault/*` and `progress-tree/ProgressTree`
  (used by the vault wizard). Neutrals and status colours are tokens; the old `dark:slate-*`
  variants were removed where the light class became a token. Brand literals use the generated
  `--hc{b|l|f}-<hex>` vars (home block + a "Document vault colours" block in `globals.css`). The
  teal header band, solid teal buttons and image overlays keep their literals (dark in both themes).
- [x] Portal wallet (`/portal-wallet`, dark-ready): page, `portal-wallet/components/*` and
  `app/components/portal-wallet/ImportUscisModal`, same approach (vars in the "Portal wallet colours"
  block). The wallet illustration (`Walletswitcher`: leather, cards, gold stripe) and the teal
  header keep their literal colours in both themes.
- [x] Account pages (dark-ready): `/my-journeys` (+ `CandidateProfileLauncherModal`),
  `/user-dashboard-v2`, `/wallet` (transactions) and `/payment/*` (success, cancel), plus the
  shared `CustomDropdown`. Vars in the "Account pages colours" block. Kept literal on purpose:
  journey card image overlays and their status badges, teal hero bands (white glass `bg-white/N`
  at 40% or less stays white), the gold coin on the payment success page. Dark-teal text
  (`text-rahvana-primary*`) gets `dark:text-brand-text`.
- [ ] `app/components/journey-engine/*` (IR-5 / IR-2 / F-4 dashboards, largest folder left).
- [x] `/user-dashboard` (was already on tokens; fixed an invalid `dark:text-teal-450`) and
  `/guides/my-guides` (dark `bg-slate-900` button gets `dark:bg-rahvana-primary`).

**Done when:** all routes above are in the list.

---

## Phase 5: Launch (opt-in)

1. Set `NEXT_PUBLIC_ENABLE_DARK_MODE=true` on production. Default stays `light`.
2. Fix screens reported in feedback.

---

## Phase 6: Tools and guides

Progress:
- [x] `ToolLayout` chrome (`ToolLayout`, `ToolDrawer`, `ToolBottomBar`) on tool tokens; `ToolHeader`
  band is the same in both themes (deep accent band, white text).
- [x] DQ Status Check (`components/tools/DqStatusCheckTool.tsx`), route `/iv-tool` dark-ready.
- [x] Photo Booth (`PassportPhotoTool`, `PassportPhotoHistoryModal`) + the shared
  `app/components/wallet/CreditLaunchModal.tsx` (every priced tool opens it), route `/passport`
  dark-ready. Brand buttons there use `bg-rahvana-primary` (same `#0d7377` in both themes, white
  text passes); brand text uses `text-brand-text`.
- [x] `UpgradeModal` (`app/components/entitlements/UpgradeModal.tsx`). Its four tier palettes
  (free / basic / premium / executive) are CSS variables `--up-<tier>-<role>` in
  `app/globals.css`: light keeps the original pastels, dark turns headers, active pills and
  feature boxes into a dark wash of the tier accent with light text. Tier buttons keep their
  gradients with white text. Interview Prep mode colours use `--up-mode-<mode>` (fills) and
  `--up-mode-<mode>-ink` (text, lighter in dark).
- [x] Snap & Sign (`components/tools/SnapAndSignTool.tsx`, plus the info note in
  `pdf-editor/signature/CropTool.tsx`), route `/signature-image-processing` dark-ready. The two
  signature preview backgrounds (photo paper, transparency checkerboard) stay light on purpose:
  they show dark ink. The crop editor panel is already a fixed dark surface in both themes.
- [x] CSPA Age-Out Checker (`components/tools/CspaAgeCheckerTool.tsx`), route
  `/cspa-age-checker` dark-ready. Its old scattered `dark:slate-*` pairs were replaced by tool
  tokens; result statuses use `success` / `warning` / `danger`.
- [x] USCIS Case Status (`app/(tools)/case-status/page.tsx`), route `/case-status` dark-ready.
  Its history dialog renders in a portal, so `DialogContent` carries `tool-surface` plus the
  `uscis` accent variables (`resolveToolTheme("uscis")`) to use the same tool tokens.
- [ ] Next on `ToolLayout`, smallest first: Interview Prep, 221(g) intake, Smart Form Filler
  library, Sponsorship. PDF Toolkit last (its editor canvas stays light).
- [x] Guides (10): Passport, Police Character Certificate (PCC), CNIC, Birth Certificate, FRC,
  Marriage Registration (`nikah-nama-guide`), Polio, Step-Parent, Adoptive Parent, Child
  Citizenship. Shared shell converted first (`app/components/guides/*`: `WizardHeader`,
  `WizardSidebar`, `WizardInfoPanel`, `steps/*`), plus what every guide opens: 221(g)
  `NarrativeModal` (guide intro), `FeedbackButton`, `StandaloneAccessGate`,
  `shared/QuickAccessButton`, `shared/GuidePageOverlay`. Each `/guides/<slug>` route is
  dark-ready; the other guides stay light until converted. Kept as fixed
  bands (same in both themes): the teal `WizardHeader` band, `WhatsThisModal` (deep-teal modal),
  white `/10`-`/30` overlays on coloured cards, and the QuickAccess pin tooltip.
- [x] Explore Journeys (`/visa-category`: `journey-explorer*.tsx`) and the journey detail pages
  (`/visa-category/ir-1`, `ir-5`, `ir-2`, `cr-2`, `f-4`: `journey-detail*.tsx`). The explorer is
  listed in `DARK_READY_EXACT` (exact path only) and each detail slug separately, because
  `/visa-category/<slug>` also serves the journey dashboards (`ir1-journey`, ...), which stay
  light. Glows use `color-mix(in_srgb,var(--surface-raised)_N%,transparent)` instead of white
  rgba; photo overlays, shadows and white-on-teal CTAs are unchanged.
- [x] My Resources (`/resources`) and the standalone catalogs `/tools`, `/guides`, `/services`
  (exact paths only; the tools, guides and `/resources/[slug]` under them stay light). Shared
  `components/resources/catalog.tsx` uses tool tokens; a card carries `.catalog-palette`, which
  adds `--cat-accent-ink` (accent safe for TEXT) and darkens `--cat-accent-tint` in dark, same
  idea as `.tool-surface`. Also converted: `components/services/*RequestCard`,
  `CreditInfoTooltip`, `CreditTypeIcon`, `ResourceSectionHeader`, `shared/ConfirmationModal`
  buttons, the Services requests dialog.
- [x] About (`/about`). Its palette is scoped CSS variables on `.about-page`
  (`app/globals.css`, classes `bg-about-paper`, `text-about-ink`, `text-about-teal-ink`, ...):
  light keeps the original design exactly, dark maps them onto the global tokens. The navy
  band, teal bands and avatar colours stay the same in both themes.
- [x] `UpgradeModal`: done in Phase 3 (tier colours kept with `dark:` variants).
- [x] Interview Prep (all of `/interview-prep`), 221(g) Planner (`/221g-action-planner`; the
  exported Word / print document stays light), PDF Toolkit (`/pdf-processing`; the PDF editor
  stays light through `.theme-light`), Smart Form library (`=/visa-forms`, page only) and the
  Sponsorship calculator (`=/affidavit-support-calculator`, page only).
- [x] `MultiStepForm` (form wizard, `app/components/forms/auto-visaform-filling/*`) and the shared
  `MobileBottomSheet`: `/visa-forms` is now a prefix entry (library + wizard).
- [x] `/affidavit-support-calculator/guide`: the entry is now a prefix (calculator + guide).
- [x] Services (all four): shared `service-skin.css` (the `.svk` neutrals are variables, `.dark .svk` flips them; the left pane keeps its deep service colour, accents get dark tints), Consultation (`/book-consultation`), Medical (`/book-appointment`), PCC (`/police-verification`, the letter previews stay light via `theme-light`) and Document Translation (`/document-translation`, all sub-pages). `JourneyServiceModule` keeps its navy decision card dark in both themes.
- Owned by another developer: Snap & Sign, CSPA, Case Status.

Tools on this pass use `light-dark()` in a few inline styles (Interview Prep category cards,
Sponsorship accent text): it needs Chrome 123+, Safari 17.5+, Firefox 120+ and relies on the
`color-scheme` set per theme. Older browsers drop the whole declaration (the colour falls back to
the inherited text colour), so check those spots if older browsers matter.

**Light islands (`.theme-light`).** Put `theme-light` on an element that must stay light on a
dark route (paper-like UI: the PDF editor overlay and its portalled dialogs / menus). It re-applies
the light tokens to that subtree and switches off every `dark:` variant inside it. A portalled
child (shadcn Dialog / DropdownMenu content) leaves the island, so give its content element
`theme-light` too.

**Route entries.** `lib/theme/darkReadyRoutes.ts` takes a prefix (`"/interview-prep"` = the page
and everything under it) or an exact path (`"=/visa-forms"` = that page only). Use the exact form
when a page is done but a page under it is not.

How to convert a tool on `ToolLayout`:
- Text / surfaces: `text-tool-ink`, `text-tool-muted`, `bg-tool-card`, `border-tool-line`,
  `bg-tool-paper` (inset boxes).
- Accent: fills and borders keep `var(--tool-accent)`; accent TEXT uses
  `text-[var(--tool-accent)] dark:text-tool-accent-ink` (or `text-tool-accent-ink` where the light
  colour was accent-dark). Never `text-[var(--tool-accent-dark)]` for new text.
- Dark ink buttons (`bg-[#16302C] text-white`): `bg-tool-btn text-tool-btn-text hover:bg-tool-btn-hover`.
- Solid accent-dark buttons (e.g. `bg-[#1B2B44] text-white`): `bg-tool-accent-btn text-white
  hover:bg-tool-accent-btn/90` (accent-dark in light, the brighter accent in dark so the button
  still shows on a dark card).
- Status colours: `text-success` / `bg-success-soft` (also `warning`, `danger`); never
  `emerald-*` / `amber-*` / `rose-*`.
- A dialog or popover that portals out of `ToolLayout` loses `--tool-accent`: give its content
  `tool-surface` and the theme's accent variables (`resolveToolTheme(key)`), or use the global
  tokens (`text-strong`, `border-line`, `bg-primary`) as Photo Booth's history modal does.
- Image / document previews that show dark ink (signature, scans) keep a light backdrop.

- One tool per PR, starting with tools on `ToolLayout` (fix `ToolLayout` first).
- Guides: fix the shared wizard shell first, then each guide's steps. Guides are not on
  `ToolLayout`, so they use the GLOBAL tokens (cheat sheet below): `bg-surface` (page),
  `bg-surface-raised` (cards), `bg-surface-sunken` (insets), `text-strong/default/subtle/faint`,
  `border-line(-strong)`, `text-brand-text`, `bg-brand-soft`, status `*-soft` pairs.
  - `bg-primary` is bright teal in dark: text / icons on it use `text-primary-foreground`,
    never `text-white` (check conditionals where the bg and text sit in different strings).
  - Solid teal that must keep white text (phase circles, gradient Next buttons):
    `bg-rahvana-primary` / `from-rahvana-primary to-rahvana-primary-light` (same in both themes).
  - Dark ink buttons / tooltips / toasts (`bg-slate-900 text-white`): `bg-strong
    text-surface-raised hover:bg-default` (inverted in dark).
  - Inline-style colour constants: point them at CSS variables (`var(--brand-text)`,
    `var(--rahvana-primary)`, `var(--rv-rose)`, `color-mix(...)`), as `NarrativeModal` does.
    Then search for hex-alpha suffixes built on them (`` `${colors.x}50` ``): they are invalid
    with a `var()` and the element silently disappears; use
    `color-mix(in srgb, ${colors.x} 31%, transparent)` instead.
  - Also convert arbitrary `hsl(...)` / `rgb(...)` classes (`text-[hsl(220_20%_10%)]`,
    `bg-[linear-gradient(...hsl...)]`): `check:colors` does not count them, but they stay light
    in dark (the guide step headings and option cards used them). Pastel option-card gradients
    become `bg-*-soft` (`success` / `warning` / `info`, `--rv-purple-bg`, `--rv-rose-bg`).
  - Faint grid backgrounds use `var(--guide-grid-color)` (has a dark value).
- Add each route to the list after its PR is merged.

---

## Phase 7: Marketing and home

1. SVG / line art: use `currentColor` or CSS variables.
2. Raster images: add a dark version (render both with `dark:hidden` / `hidden dark:block`)
   or lower opacity in dark.
3. Rebuild gradients and hero sections from tokens.
4. Add marketing routes to the list page by page, home page last.

Progress:
- [x] Pricing (`/pricing`, dark-ready): neutrals to tokens; plan cards (basic / premium / executive)
  get `dark:` variants from the `--pg-*` vars in `globals.css` `.dark`; the explorer card
  (`journey-explorer-card.tsx`) is tokenised too.
- [x] Home hero (`(main)/home-page/herosection.tsx`): inline colours are CSS vars (`--hx-*` in
  `globals.css`, light values = the old literals). Neutrals use the global tokens.
- [x] Home (`/`, dark-ready): `app/page.tsx`, `components/home-page/*`, `(main)/home-page/*`, the
  contact section (`Contact/GetInTouch.tsx`) and the chapter chips in `data/home-page-data.ts`.
  Neutral literals map to the global tokens. Every other literal became a generated variable
  `--hc{b|l|f}-<hex>` (fill / line / text) in the "Home page colours" block of `globals.css`: light =
  the original hex, dark = a navy tint for light fills and lines, a lighter tint for dark text.
  Shadows, SVG `fill=` / `stroke=` attributes and light text on coloured buttons keep their hex.
  To retune a dark colour, edit its value in that `.dark` block, not the TSX.

---

## Remaining work (audit 2026-12-12)

Routes NOT yet in `darkReadyRoutes.ts`, with the rough count of hardcoded colours in each
route folder (shared components it imports are extra). Converted routes are all in the list.

- Journey dashboards (Phase 4, other dev): `/visa-category/ir5-journey`, `ir2-journey`,
  `f4-journey`, `f1`, `germany-student` (`app/components/journey-engine`, about 5000).
- Guides (other dev): `asset-document-guide` (140), `bona-marriage-guide` (111),
  `police-certificate` (72), `educational-certificates-us-visa` (50), `visa-strength-guide` (49),
  `employment-certificate-guide` (48).
- Tools: `/visa-exploration` (292), `/visa-eligibility` (88), `/visa-case-strength-checker`
  (+ `result`, `my-cases`, about 80), `/resources/[slug]` (77), `/courier-registration` (59),
  `/custom-requirements` (39), `/view-security-questions` (24), `/visa-checker` (+ `result`),
  `/passport-ocr`.
- Marketing / legal: `/blog` + `/blog/[slug]` (`components/blog` 74), `/terms`,
  `/privacy-policy`, `/cookie-policy`, `/acceptable-use` (`components/policy` 13),
  `/ir-1-roadmap`, `/home-page`.
- Skip (test / internal): `/test-option-a`, `/test-option-b`, `/progress-tree-demo`,
  `/staging-access`, `/admin-login`; `/admin/*` stays light forever.
- Phase 5: set `NEXT_PUBLIC_ENABLE_DARK_MODE=true` on Vercel production.

---

## Phase 8: Default to system

When every route except the never-dark ones is in the list, set `defaultTheme="system"`.

Never dark (always forced light): `/admin/*`, PDF editor canvas, printable pages, PDF and
form previews.

---

## Class replacement cheat sheet

| Old | New |
|---|---|
| `bg-white` (page) | `bg-background` |
| `bg-white` (card, panel, modal) | `bg-card` / `bg-surface-raised` |
| `bg-gray-50`, `bg-slate-50`, `bg-gray-100` | `bg-muted` / `bg-surface-sunken` |
| `text-gray-900`, `text-slate-900`, `text-black` | `text-foreground` / `text-strong` |
| `text-gray-700`, `text-slate-700` | `text-default` |
| `text-gray-500`, `text-gray-600`, `text-slate-500` | `text-muted-foreground` / `text-subtle` |
| `text-gray-400` | `text-faint` |
| `border-gray-200`, `border-slate-200`, `divide-gray-200` | `border-border` / `border-line` |
| `bg-teal-600`, `#0d7377`, `#0d9488` (fill) | `bg-primary` (+ `text-primary-foreground`) |
| `text-teal-700`, `text-[#0d7377]` (text) | `text-brand-text` |
| `bg-teal-50`, `#e8f6f6` | `bg-brand-soft` |
| `bg-green-50 text-green-700` | `bg-success-soft text-success` |
| `bg-amber-50 text-amber-700` | `bg-warning-soft text-warning` |
| `bg-red-50 text-red-600` | `bg-danger-soft text-danger` |
| `bg-blue-50 text-blue-700` | `bg-info-soft text-info` |
| `bg-black/50` (backdrop) | `bg-overlay` |
| `style={{ color: "#1c2b3a" }}` | `style={{ color: "var(--rv-ink)" }}` or a class |
| `<svg fill="#...">` | `fill="currentColor"` + text class |
| card `shadow-lg` | keep it, add `dark:border dark:border-line` |

Rules:
- No token for a colour? Add one in `globals.css`. Don't scatter `dark:` pairs.
- Dark mode PRs change colours only.

---

## PR checklist

- [ ] Only colour changes.
- [ ] Screenshots: light + dark, desktop + mobile.
- [ ] Hover, focus, disabled, error, empty states checked in dark.
- [ ] Modals, dropdowns, toasts checked in dark.
- [ ] Route added to `DARK_READY_PREFIXES` (only if the whole route is done).
- [ ] `npm run check:colors` went down; baseline updated.
- [ ] `npx tsc --noEmit` clean.
