/**
 * Shared spacing for the journey content views (chapter step list, step view,
 * quest screens) in BOTH dashboards (journey-engine and journey-spouse).
 *
 * The breadcrumb bar already sits directly above these views, so content
 * starts close under it. Tune the gap here, never per view, so every chapter
 * and step page keeps the same distance from the breadcrumb.
 */
export const JOURNEY_VIEW_TOP = "pt-4 sm:pt-6";

/**
 * Content column for a step page (header + body) inside the step scroll
 * container. No top padding: the container already applies JOURNEY_VIEW_TOP,
 * so the step title lines up with the top of the Case Strength side panel.
 */
export const JOURNEY_STEP_SHELL = "flex w-full max-w-[680px] flex-col px-4 pb-10 sm:px-6 md:px-8";

/*
 * Responsive building blocks for every step card, tool and overlay in BOTH dashboards
 * (journey-engine renders IR-5, IR-2, F-4 and any new chapters-schema category;
 * journey-spouse renders IR-1 / CR-1). Phones get tight spacing and stacked columns,
 * tablets and desktops the roomy layout. Use these instead of a bare p-8, p-12, px-8 or
 * grid-cols-2, so a responsiveness fix made here reaches every visa category at once.
 */

/** Scrolling body of a full-screen wizard or guide overlay. */
export const JOURNEY_OVERLAY_PAD = "px-4 py-6 sm:p-8 md:p-12";

/** Inside padding of a large card or decision panel. */
export const JOURNEY_CARD_PAD = "p-5 sm:p-8";

/** Horizontal padding of a modal header, body or footer section. */
export const JOURNEY_SECTION_X = "px-5 sm:px-8";

/** One column on phones, two from sm up (forms, label + value tiles). Add your own gap. */
export const JOURNEY_GRID_2 = "grid grid-cols-1 sm:grid-cols-2";
