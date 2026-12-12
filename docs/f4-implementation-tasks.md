# F-4 (Sibling of a U.S. Citizen) - Implementation Task List

## The model (decided)

```
U.S. citizen petitioner (the account)
|
+-- Sibling 1  = candidate-1 = journey "f4"            (own I-130, own case)
|   |
|   +-- Steps done once for the case     (I-130, priority date wait, I-864, ...)
|   |
|   +-- Steps done for each person       (DS-260, visa fee, civil docs, medical, ...)
|       |
|       |   Parent step: Submit DS-260
|       |   +-- Sub-step: for Ahmed (principal)   done
|       |   +-- Sub-step: for Sara (spouse)       done
|       |   +-- Sub-step: for Ali (son)           to do
|       |
|       +-- The parent step ticks when every sub-step is done
|           (people marked "joining later" do not count)
|
+-- Sibling 2  = candidate-2 = journey "f4_candidate-2"   (same structure inside)
+-- Sibling 3  = candidate-3 = journey "f4_candidate-3"   (same structure inside)
```

- **A sibling is a candidate.** Each sibling needs their own I-130, so each one is a candidate
  with their own `journeys` row, exactly like a second parent on IR-5. This reuses all of the
  existing multi-candidate code (`F-4` is already in `MULTI_CANDIDATE_VISA_CATEGORIES`).
- **A derivative is NOT a candidate and NOT a journey.** The spouse and children have no I-130 of
  their own; they share the sibling's priority date, NVC case and (usually) interview. They live
  inside the sibling's journey as **applicants**. The principal sibling is always applicant
  `principal`; derivatives get ids like `drv-<uuid>`.
- **Steps have a scope.** Each step in `f-4.json` is either `case` (done once) or `per_applicant`
  (done once for each applicant). A per-applicant step is shown as a parent step with one
  sub-step per applicant. The parent is the real DB `steps` row; sub-steps are not rows.
- UX reference: the design canvas "F-4 family steps - journey UX" (Add family step, chapter +
  per-person step flow, dashboard "next up" by name).

---

## 0. Decisions to make before writing code

- [ ] **Step-key strategy.** Chapter 1 done: it reuses IR-2's Chapter 1 keys as-is
      (`step_1_1`..`step_1_25`, no I-130A, so every key means the same thing). Still open for
      Chapters 2 and 3.
      Original note: Same problem as IR-4: `hardLockRules.ts`, `stepFeatureMap.ts`,
      `StepView.tsx`, `step-checkers.ts` and `reminderRegistry.ts` key on the bare `step_key`.
      Recommendation (same as IR-4): reuse IR-5 keys only where the step means exactly the same
      thing (DS-261, DS-260, medical, interview, 221(g)), give F-4-only steps new keys
      (`step_1_f4_family`, `step_2_f4_pd_wait`, ...), and log category-aware maps as tech debt.
- [x] **Chapter count: 3 (decided).** Same as IR-1 / IR-5 (USCIS, NVC, Interview). The
      priority-date wait is the first part of the NVC chapter, not a chapter of its own, so the
      dashboards, `ProgressTree` and `getStepLockStatus(chapterIdx, ...)` need no change.
- [ ] **Where the derivative roster lives.** Recommendation: on the sibling's `CandidateProfile`
      (`profile_details.candidates[i].derivatives[]`), saved only through the server-side
      read-modify-write path (`POST /api/candidate/create` or a new `/api/candidate/derivatives`),
      never through the debounced profile save (that path already dropped candidates once, see
      PROJECT_KNOWLEDGE 4.7). Mirror the flags that steps need (`hasDerivativeSpouse`,
      `derivativeCount`, ...) into the journey's `case_data` so `visible_when` can read them.
      Both directions of the sync must be written (CLAUDE.md: state sync is bidirectional).
- [ ] **Where sub-step progress lives.** Recommendation: the parent step row's existing
      `steps.metadata` JSONB, as `metadata.applicants = { "<applicantId>": { status:
"todo" | "done" | "joining_later", completedAt } }`. The parent row's `status` is set to
      completed through the existing `toggleComplete` once every counted applicant is done, so
      progress cascades, dependency unlocking and reminders keep working unchanged.
- [ ] **Adding a person after a parent step is done.** Recommendation: the parent step goes back
      to in progress with a new "to do" sub-step for that person; steps it already unlocked stay
      unlocked (never re-lock a family mid-journey).
- [ ] **Progress counts.** Recommendation: My Journeys and chapter progress count parent steps
      only; per-person progress ("Sara 4 of 9") is computed from sub-step state for the dashboard.
- [x] **Multi-candidate: YES (decided).** One petitioner can sponsor several siblings, one journey
      each (section 5).
- [ ] **Pricing: NOT DECIDED YET (blocks section 7).** F-4 is special because Chapter 2 is a wait

- [x] **Family roster is NOT in Chapter 1 (decided Dec 2026, reversed the earlier Chapter 1 step).**
      The derivative count is asked at payment and the people are added in Chapter 2, which already
      has the equivalent step. `step_1_f4_family` was removed; Chapter 1 numbering is IR-2's again.
- [x] **JSON engine fields (spec, Dec 2026).** Every step carries `applicant_scope` (`"case"` |
      `"per_applicant"`) and explicit `dependencies` / `visible_when` (empty `[]` / `{}` allowed).
      Per-applicant steps add `applicant_visible_when` with only `relation`
      (`Principal|Spouse|Child`), `minAge`, `status` (`active` / `joining_later`); no key = every
      active and joining-later person. If the rule can match nobody (spouse-only, 16+ only), the
      step also needs a case-level `visible_when` on a roster flag the backend derives:
      `has_derivative_spouse`, `has_derivative_children`, `derivative_count`,
      `has_applicant_age_16_plus`. All Chapter 1 steps are `case`.
- [x] **Chapter 1 eligibility checks the petitioner, not the sponsor (decided Dec 2026).** The quest
      covers the petitioner (U.S. citizen, 21+), the sibling relationship, relationship evidence and
      beneficiary screening. I-864 / sponsor / domicile questions belong to Chapter 2 (NVC), years
      later, so they are left out of Chapter 1.
- [x] **Joining later / after-born children (rule confirmed, 9 FAM 503.3-2(D), 03-03-2023).**
      A child of a marriage that existed before the principal's admission is a derivative with the
      same priority date even if born AFTER the principal immigrates (follows to join). A spouse or
      child acquired after the principal's admission (other than a child of that existing marriage)
      is NOT a derivative; the principal needs a new F-2A petition. 22 CFR 42.53: acquired after
      visa issuance but before admission still counts. Roster rules this implies:
      - an unborn child is not added as a roster entry (no name / DOB); the parent adds the child
        after the birth, usually as `joining_later` if the principal has already immigrated;
      - after the principal's admission, the roster must refuse a new spouse, and refuse a new child
        unless the child is from the marriage that existed at admission (explain the F-2A route);
      - the roster therefore needs the principal's admission date and the marriage date of the
        spouse on file.
      Open: whether the roster tool should also offer an "expecting a baby" note (no sub-tasks).
- [x] **Free-tier preview:** not an issue for the roster any more (it moved to Chapter 2).

### Research tasks (answer before building the affected sections)

- [ ] **Research: F-4 process details.** Confirm on USCIS / State Department pages, with links: - who counts as a sibling: shared parent; half-siblings; step-siblings (stepparent marriage
      before both turned 18); adopted siblings (adoption before 16); the evidence each needs; - I-130 online filing for F-4 and the current fee; I-130A is NOT needed (spouse only); - how NVC uses the Visa Bulletin (Dates for Filing vs Final Action Dates) to open the case
      and invite documents; Pakistan is under "All Chargeability"; - fees: immigrant visa fee per applicant, Affidavit of Support fee per case; - INA 203(g): the case can be terminated if no one acts within 1 year of being told the visa
      is available; - CSPA for derivative children: the age formula, the "sought to acquire within 1 year" rule,
      and the current USCIS / State Department policy; - Pakistan police certificate: which applicants need one (age 16+?); - following-to-join derivatives: what they file, and whether they need a copy of the I-864; - what happens if the petitioner dies, the principal dies, a derivative child marries, or the
      principal divorces before immigrating.
      Output: a short note with answers and sources. Affects sections 1, 6, 8, 10.
- [ ] **Research: derivatives in the existing forms and autofill.** Find how DS-260
      (`lib/formConfig/ds260.ts`, Python `DS260GeneratorService`), I-130 Part 4 (family members) and
      I-864 household size / sponsored persons can be filled per applicant, and whether
      `lib/formConfig/candidateScope.ts` overrides can be reused for a derivative identity.
      Output: a short proposal. Affects section 9.
- [ ] **Research: visa bulletin data.** `backend/data/visa-checker-dates.json` is a monthly
      snapshot (currently `2026-11`) with no updater script in `backend/scripts/`. Find out who
      updates it and how. F-4's priority-date waiting steps depend on it being current every month.
      Affects sections 1, 10.

---

## 1. Journey data (source of truth)

- [x] **Eligibility quest branching (Dec 2026).** Quest screens support `show_if`
      (`{ "<screenId>": ["value", ...] }`, `lib/journey/questScreens.ts`); QuestRenderer skips hidden
      screens, counts progress over visible ones, and prunes answers left on screens that no longer
      apply before scoring and saving. F-4 q2 uses it: father questions only for `half_father`
      (legitimation only for a birth outside marriage), step questions only for `step`, the adoption
      question only for `adopted`, "adopted out" only for birth links. Tests:
      `__tests__/f4/f4-eligibility-quest.test.ts`.
- [ ] **F-4 risk signals are inert until `lib/case-strength/categories/f4.ts` exists.** No code reads
      `risk_signals` from any JSON (it documents the rules); the live risk rules are each category's
      `detectEligibilityRisks`. F-4 runs on GENERIC_PROFILE today, so the eligibility answers raise no
      dashboard alerts yet (section 10).

- [x] **Chapter 1 written (Dec 2026).** `data/visa-category/f-4.json` holds Chapter 1 only, built
      from IR-2's Chapter 1: the eligibility quest (`step_1_1`: petitioner, sibling relationship,
      evidence, beneficiary screening + F-4 wait) and the documents step (`step_1_2`) are new;
      child-specific copy elsewhere was rewritten for siblings; the CSPA companion tool on
      `step_1_4` was removed; the priority-date copy (`step_1_15`-`step_1_17`) now treats it as the
      key F-4 date. Not routed yet (no `JOURNEY_DATA_MAP` entry). Listed in `AWAITING_PROFILE` in
      `__tests__/case-strength/category-contract.test.ts` until `categories/f4.ts` exists.
- [x] **Chapter 1 review fixes applied (Dec 2026)** directly in `f-4.json` (the scratchpad build
      script is retired; edit the JSON). Follow-ups that need CODE, not JSON:
      - Receipt step (`step_1_15`): the priority date must be required in the receipt tool itself.
        `registration_panel.manual_fields` (now marked `required: true`) and
        `step_1_16.tool_data.community` are not read by any component.
      - I-130 autofill: Part 1 Brother/Sister + the "related by adoption?" question, and the
        Part 4 list of the beneficiary's spouse and children prefilled from the family roster.
      - Not verified, so NOT in the copy: "documents on rupee stamp paper are not accepted"
        (no official source found). Check the State Department Pakistan reciprocity page.
- [ ] Create `data/visa-category/f-4.json` in the **chapters schema** (copy the shape of
      `ir-5.json`: `journey_type: "F4"`, `journey_name`, `journey_description`,
      `total_estimated_months`, `chapters[]`, `documents`, plus any `*_tutorial_steps` /
      `inline_guide_data`).
- [ ] Every step needs the usual fields (`step_key`, `step_number`, `step_name`,
      `step_short_description`, `step_description`, `step_type`, `who`, `where`, `dependencies`,
      `visible_when`, `estimated_duration_days`, `is_required`, `display_order`, `actions`, and
      where relevant `quest_data`, `risk_signals`, `relevant_tools`) **plus two new fields**: - `applicant_scope`: `"case"` | `"per_applicant"`; - `applicant_visible_when` (per-applicant steps only): which applicants get a sub-step, e.g.
      `{ "minAge": 16 }` for police certificates, `{ "relation": ["Spouse"] }` for the nikah
      nama, `{ "status": ["active"] }`.
- [ ] Proposed chapters (to be confirmed by the research task):
  - **Ch 1 - USCIS petition** (scope `case` unless noted)
    - Determine eligibility (quest): petitioner is a U.S. citizen and 21+; the sibling link
      (shared parent, half / step / adopted rules); screen for inadmissibility.
    - **Who is coming with you?** (new): add the spouse and unmarried children under 21; pick who
      fills in each child's forms. Editable at any time later.
    - Gather sibling relationship evidence: both siblings' birth certificates showing a shared
      parent; parents' nikah nama for half-siblings; name-change proof.
    - Prepare and file the I-130 (lists the derivatives in Part 4), biometrics if any.
    - Receipt (I-797C), case tracking, USCIS notice branches (RFE / NOID / denied): reuse the
      IR-5 `step_1_18`-`step_1_25` pattern and `uscisNoticeType`.
    - I-130 approved: note the priority date.
  - **Ch 2 - National Visa Center** (starts with the priority-date wait)
    - Waiting for your priority date (a waiting-state step, open for years): priority date vs
      this month's F4 "All Chargeability" dates, with an estimate (reuse the backend visa
      checker) - `case`.
    - Keep the family's details current during the wait: report a marriage, a birth, a divorce,
      a death, a new address (each one updates the roster, section 4) - `case`.
    - Keep documents valid during the wait: passports, CNICs - `per_applicant`.
    - Child age watch (children only): CSPA age, shown early - `per_applicant`.
    - NVC opens the case / Welcome letter: case number + invoice ID - `case`.
    - Choose an agent (DS-261) - `case`.
    - Pay the Affidavit of Support fee - `case`.
    - Pay the immigrant visa fee - `per_applicant`.
    - Submit DS-260 - `per_applicant`.
    - Collect civil documents (passport, birth certificate, police certificate 16+, nikah nama for
      the spouse, prior marriage / divorce / death documents) - `per_applicant`.
    - Affidavit of Support (I-864, plus a joint sponsor if needed), listing every applicant -
      `case`.
    - Upload to CEAC and reach "documentarily qualified" - `case`.
  - **Ch 3 - Interview**
    - Interview scheduled (Embassy Islamabad) - `case`.
    - Medical exam - `per_applicant`.
    - Photos and interview packet - `per_applicant`.
    - Interview prep - `case` (principal) with a spouse section.
    - Interview outcome - `per_applicant` (issued / 221(g) / refused per person); reuse IR-5
      `step_3_11`-`step_3_13` and `interviewOutcome`. The principal's refusal blocks the
      derivatives.
    - Travel: the principal enters first or together with the family; following-to-join
      applicants stay open.
- [ ] Any new `visible_when` key (`hasDerivativeSpouse`, `hasDerivativeChildren`,
      `derivativeCount`, `priorityDateCurrent`, ...) and the `applicant_visible_when` rules go into
      **`app/components/journey-engine/journeyHelpers.ts` first**, then the JSON. Never filter
      inline.
- [ ] `documents` block: I-130 approval, sibling evidence, each applicant's passport / birth
      certificate / police certificate / photos, spouse nikah nama, prior marriage documents,
      I-864 + financial documents, translations.
- [ ] All user-facing copy is plain ASCII (no em/en dash, curly quotes, or ellipsis character).

## 2. Per-applicant step engine (new, the core of F-4)

- [ ] Types: `ApplicantScope`, `JourneyApplicant` (`id`, `relation` `Principal|Spouse|Child`,
      names, DOB, `formsFilledBy` applicant id for minors, `status`
      `active|joining_later|removed`) in `types/journey-support.ts` or a new
      `types/applicant.ts`; `applicant_scope` / `applicant_visible_when` on the step type
      (`RoadmapStepV3`).
- [ ] `journeyHelpers.ts`: add `getApplicantsForStep(step, applicants, metadata)` (applies
      `applicant_visible_when`) and `getStepApplicantProgress(step, stepMetadata, applicants)`
      (done / counted / joining later). Keep `getActiveStepsForStage` returning parent steps
      only, so its ~all callers keep working.
- [ ] `useWizard.ts`: load each step row's `metadata.applicants` into state; add
      `setApplicantStepStatus(stepKey, applicantId, status)` (optimistic + `PATCH /api/steps/{uuid}`
      with the metadata), which calls the existing `toggleComplete(stepKey)` when the last counted
      applicant is done, and un-completes the parent when a sub-step is reopened or a person is
      added (decision in section 0).
- [ ] `app/api/steps/[id]/route.ts`: confirm a PATCH can write `metadata` (merge, not replace)
      and that RLS allows it; add a test.
- [ ] `lib/journey/service.ts` / `StepCompletionEngine`: make sure a server-side completion does
      not overwrite `metadata.applicants`.
- [ ] Tool data per applicant: every StepView tool on a per-applicant step that writes journey
      metadata (DS-260 confirmation number, fee receipts, medical date, PCC status, interview
      outcome, ...) must write under `applicants.<id>.*` instead of a single key. List every such
      key before starting; this is the largest audit item.
- [ ] `lib/journey/journeyProgressService.ts`: parent steps only (decision in section 0); add a
      helper for per-person counts used by the dashboard.

## 3. Journey UI (engine dashboard)

> F-4 uses `RoadmapLayoutEngine`. The spouse UI (`journey-spouse/`) is not affected.

- [ ] **ChapterView** (`app/components/journey-engine/ChapterView.tsx`): a per-applicant step shows
      "For each person, 2 of 3 done" and opens into one line per applicant (name, role, "Sara fills
      this in" for minors, status "Done / To do / Joining later"). Case steps show who does them
      ("by Yasir (petitioner)"). Families with no derivatives see today's single row.
- [ ] **Step navigation** (`RoadmapLayoutEngine.tsx`): `view: "step"` gains an `applicantId`;
      breadcrumb shows the person; the top-bar Complete button marks that applicant's sub-step.
- [ ] **StepView / StepHeader**: title "Submit Sara's DS-260" ("your" for the principal), an
      identity card under the title, and after marking done a "Next: Ali's DS-260" button; "Ali
      will join later" as a secondary action. Pass `applicantId` to every tool rendered there.
- [ ]
- [ ] **Dashboard, both skins**: classic `DashboardView.tsx` AND the redesign
      `app/(main)/Jdashboard/*` (`useJourneyDashboardBridge.ts`, `dashboard-engine.ts`): "next up"
      lists open items by person name; a "People on this case" card with per-person progress and
      Edit; a waiting-state card while the priority-date wait step is open (`WaitingStateCard`). Add `f4-journey` to the label
      map.
- [ ] Copy: en + ur strings in `app/translations/{en,ur}.json`; plain ASCII.
- [ ] Mobile: tap targets 44px+, the sub-step list and step page work at 390px.

## 4. Applicant roster (derivatives)

- [ ] `types/candidate.ts`: `derivatives?: JourneyApplicant[]` on `CandidateProfile`; add a
      `"Sibling"` relation to `CandidateRelation`.
- [ ] Server route for roster writes (read-modify-write into `profile_details.candidates`,
      validated: one spouse, children must be unmarried; age is warned, not blocked), plus the
      `case_data` mirror (section 0).
- [ ] `CandidateContext.tsx`: expose `activeApplicants` (principal + derivatives) for the active
      candidate.
- [ ] `lib/candidate/candidateSyncService.ts`: derivative fields are candidate-specific, never
      shared across siblings.
- [ ] Removing a derivative: soft remove (`status: "removed"` + reason) so history and uploaded
      documents are kept; their sub-steps disappear.
- [x] **Portal logins are per sibling case, not per person (decided Dec 2026).** CEAC is one login per
      NVC case (the spouse and children share it; each has their own DS-260 / fee inside it); a
      following-to-join derivative stays on the same CEAC case with status "Follow-to-join" (CEAC
      FAQ). The USCIS account is the petitioner's only. Portal Wallet keeps its per-candidate scoping;
      no per-derivative credential entries.
- [x] **Courier registration, Islamabad (working assumption, Dec 2026; source: team notes, no link).**
      ONE courier account per case (the principal sibling's login, stored once in Portal Wallet),
      with each person added as a dependent. Registration itself is PER PERSON: every applicant,
      infants included, needs their own passport details, DS-260 confirmation number and pickup /
      delivery choice. Courier partner AEG: free pickup at AEG offices (Islamabad, Karachi, Lahore,
      Multan, Sialkot) or paid home delivery, chosen per applicant. One family member may collect
      all passports with a signed authorization letter listing every applicant plus ID copies.
      Implications: the Chapter 3 courier step is `per_applicant` (`applicant_visible_when:
      { "status": ["active"] }`; joining-later people register when they interview), and its tool
      stores per-person delivery details, not per-person logins.
- [ ] **Confirm before launch:** the current portal name (USTravelDocs vs usvisascheduling.com was
      reported) and the rules above, on the Islamabad IV supplement (official pages blocked
      automated access).
- [x] `NvcFeeModal` (both `PortalWalletManager.tsx` copies): with no `applicants` passed it now
      shows only the journey's own (active) candidate, not every candidate on the account (which
      mixed in other siblings / the other parent / the IR-1 spouse).
- [ ] `NvcFeeModal`, still open: list the F-4 family (principal + spouse + children) from the
      Chapter 2 roster, and store the immigrant visa fee PER PERSON. Today the applicant picker is
      cosmetic: the IV fee is one field per journey whoever is selected.
- [ ] Original note: `PortalWalletManager.tsx` (`NvcFeeModal`): pass the F-4 applicants explicitly. Today it falls
      back to `candidateCtx.candidates`, which for F-4 would list the other SIBLINGS as if they were
      family members on this case.

## 5. Candidates (multi-sibling), routing, slugs and feature flag

- [x] **Routing foundation done (Dec 2026):** `F4_ENABLED` / `NEXT_PUBLIC_ENABLE_F4`; `f-4.json` in
      `JOURNEY_DATA_MAP` + `f4-journey` slug (page.tsx and `JourneyEnvironmentContext`) + hidden-route
      gate (page + layout); `ROUTES.F4_JOURNEY` / `getJourneyHrefByType`; `getBaseVisaCategory` handles
      `f4-journey`; `"F-4"` added to `VisaCategory`; `journeyConfig` seeds `f-4.json`; config-loader
      category map; vault names / labels ("Sibling"). Tests: `__tests__/f4/f4-routing.test.ts`.
      Still open below: `AddCandidateModal`, launcher modal, explorer card / nav, `routes.ts` SEO.
- [x] **My Journeys + Sibling relation (Dec 2026):** `"Sibling"` added to `CandidateRelation`
      (icons in `ActiveCandidateBadge` / `CandidateSwitcherTray`, `getVisaCategoryForRelation` ->
      F-4, accepted by `candidate/create` only while `F4_ENABLED`); provisioning gives an F-4
      purchase a `Sibling` candidate (it fell through to `Spouse`). My Journeys: F-4 card entry
      (`hero-journey.jpg` until an F-4 cover image exists), aliases, multi-candidate branch with
      "Sibling" labels (an `Other` relation showed as "Parent"), sort order;
      `journeyProgressService` counts F-4 steps from `f-4.json`. The launcher modal is commented
      out on My Journeys, so nothing to change there.
- [x] **Portal Wallet case list (Dec 2026):** F-4 journeys and Sibling candidates get their own
      branch (journey "F-4", label "Sibling"; they showed as IR-2 "Child" / IR-5 "Parent"). Names come
      from the candidate who owns the journey key (`findCandidateForJourneyKey`), not "any candidate
      of the category". The credential key (`candidateId`, derived from the journey key) is unchanged
      so saved credentials keep showing; switching the app's active candidate now uses the owning
      roster candidate (`rosterCandidateId`). Applies to IR-2 / IR-5 too.
- [x] **AddCandidateModal:** "Brother or Sister (F-4 Sibling)" option while `F4_ENABLED`, default when
      opened from an F-4 journey.
- [ ] Stripe / pricing for F-4 (section 7) is owned by another developer.

- [ ] `lib/candidate/candidateSyncService.ts`: - `getBaseVisaCategory`: add an explicit `f4` branch. Today `"f4-journey"` falls through to
      the uppercase fallback and returns `"F4-JOURNEY"`, and a bare `"f4"` sits next to the
      `"f1"` student special case; - `getDefaultCandidatesForVisa` and `getVisaCategoryForRelation("Sibling")` -> `F-4`; - `SHARED_PETITIONER_FIELDS` vs `CANDIDATE_SPECIFIC_FIELDS` for F-4.
- [ ] Sibling-specific sharing: the petitioner's own birth certificate and the parents' documents
      (parents' nikah nama, parents' CNICs / death certificates) prove the link for EVERY sibling,
      so mark them `shareableAcrossCandidates` for F-4 (section 8).
- [ ] `AddCandidateModal.tsx`: "Brother or sister (F-4)" option. `CandidateSwitcherTray`,
      `CandidateProfileLauncherModal` (My Journeys; written for IR-5) must work for F-4.
- [ ] `lib/feature-flags.ts`: `F4_ENABLED` / `NEXT_PUBLIC_ENABLE_F4`, copying the IR-5 pattern
      (on in staging, off in production until launch).
- [ ] `[visa-journey]/page.tsx`: import `f-4.json`, `JOURNEY_DATA_MAP`, a `startsWith("f4")`
      resolver, slug map `f4-journey` -> `f-4`, production redirect when `!F4_ENABLED`. Use
      `f4-journey` (not `f4`) for the slug so it never collides with the F-1 student `f1` slug.
- [ ] `app/context/JourneyEnvironmentContext.tsx`: `f4-journey` / `f-4` in `SLUG_TO_DATA_KEY`
      (must match `page.tsx`).
- [ ] `[visa-journey]/layout.tsx`: SEO metadata + HowTo data for `f-4` (flag-gated).
- [ ] `lib/constants/routes.ts`: `F4_JOURNEY` + `getJourneyHrefByType` branch.
- [ ] `app/(tools)/(visa)/visa-category/data/journeys.ts`: add `f-4` to `JOURNEY_SLUGS`, the
      explorer card and `JOURNEY_DETAILS`. Link the existing `ExploreJourneys.tsx` "F-4 Sibling"
      card, the nav entry (`navigationData.tsx`, icon `/icons/f-4.svg` already exists) and the
      Visa Eligibility "F4" result to the live journey (all flag-gated).

## 6. Journey engine and seeding

- [ ] `lib/journey/config-loader.ts`: `extractCaseDataKeys` (F-4 keys: `priority_date`,
      `derivative_count`, `has_derivative_spouse`, `nvc_case_number`, ...) and
      `extractVisaCategoryFromType` (`F4` -> `F-4`); keep `applicant_scope` /
      `applicant_visible_when` when transforming steps (`transformStepsInput`).
- [ ] `lib/journey/journeyProgressService.ts`: import `f-4.json` and add an `f4` entry.
- [ ] `app/api/journeys/initialize/route.ts`: confirm `f4` / `f4_candidate-2` match, and that
      `syncStepsBackground` copes with the new step fields.
- [ ] `lib/candidate/candidateProvisioningService.ts`: seed path for `data/visa-category/f-4.json`
      (it picks between ir-1 and ir-5 only, lines ~121 and ~234).

## 7. Entitlements, pricing and Stripe

- [ ] **No F-4 journey row (and so no My Journeys card) until F-4 can be bought.**
      `journeys/initialize` creates rows only for paid journeys; a free visit gets an in-memory
      journey and an empty free row is deleted. To test on staging before checkout works, insert a
      paid row by hand in the Supabase SQL editor (`journey_type 'f4'`, `subscription_tier
      'premium'`), then open `/visa-category/f4-journey` once to seed the steps.

> Blocked on the pricing decision (section 0). The Stripe and pricing bug fixes below can be done
> right away.

- [x] `lib/stripe/subscriptionCleanup.ts`: **`journeyTypeForVisaCategory` returns `"IR5"` when the
      category contains a "5", else `"IR1"`**, so an F-4 purchase is treated as IR-1: buying F-4
      could cancel an IR-1 plan, or an IR-1 plan could block an F-4 checkout. Add `F4` (and fix it
      properly for IR-4 at the same time).
- [x] `app/(main)/pricing/page.tsx`: add F-4 to `AVAILABLE_VISA_IDS` (flag-gated) and fix every
      `includes("5")` / `ir5` check (lines ~755, 779, 1080, 1131, 1417, 1430, 1443) that decides
      the category or multi-candidate behaviour; F-4 must get the beneficiary step (siblings count,
      Upgrade vs Add candidate).
- [x] `app/api/stripe/checkout`, `verify-session`, `webhook`: `selectedJourneyType`, per-journey
      cancellation and add-candidate paths for F-4; derivatives never create a purchase. Extend
      `__tests__/stripe/{checkout,webhook,subscriptionCleanup}.test.ts`.
- [ ] `app/context/PlanContext.tsx`: `journeyTiers` resolves `f4`; an unpurchased F-4 stays `free`.
- [ ] `lib/entitlements/hardLockRules.ts` + `stepFeatureMap.ts`: rules for the new F-4 step keys
      (and check what reused keys inherit).
- [ ] Waiting-mode billing, if chosen (section 0): plan state during the priority-date wait and
      how the user is brought back to pay for the rest of NVC and the interview.
- [ ] Stripe price IDs / env vars if pricing differs.
- [ ] **Real F-4 prices.** Done with placeholders (Dec 2026): `F4_PLAN_PRICES` in
      `app/(main)/pricing/data/pricing.ts` copies the default prices. When prices are decided:
      set them there, set `pricePending: false` for F-4 in `lib/pricing/journeyCategories.ts`,
      and set `NEXT_PUBLIC_ENABLE_F4_SALES=true` in production. A price different from the
      default is charged as a dynamic monthly price (annual / 12), like CR-2.

## 8. Document vault and OCR

- [ ] **Migration** (`supabase/migrations/`): `documents.applicant_id TEXT NULL` (null =
      principal, so every existing row stays correct) + an index on `(journey_id, applicant_id)`.
      The `documents` table has no person column today; `personName` only lives in the
      standardized filename (`lib/document-vault/file-utils.ts`).
- [ ] `app/api/documents/upload/route.ts`: accept `applicantId`, validate it server-side against
      the journey's roster (never trust the client), store it; uploads made from a sub-step are
      tagged automatically.
- [ ] `lib/document-vault/types.ts`: add `"F-4"` to `VisaCategory` (the `"F4"` line is commented
      out today); re-enable F-4 in `ConfigurationWizard.tsx` / `LiveConfigPanel.tsx`
      (`"F4"` commented out).
- [ ] `document-definitions.ts`: F-4 docs (`applicableVisas: ["F-4"]`), add F-4 to shared ones;
      sibling evidence shareable across siblings (section 5); derivative docs never shareable.
- [ ] `personalization-engine.ts`: per-applicant required lists (each person: passport, birth
      certificate, photos, medical; police certificate 16+; spouse: nikah nama; prior marriage
      docs), F-4 label.
- [ ] `journey-mapping.ts`: `f4` -> `F-4`, `mapDocumentNameToId` entries; the vault page's
      `journeyTypeToVisaCategory` must return exactly `"F-4"` (non-canonical values empty the
      Required tab).
- [ ] Vault UI: person tabs inside an F-4 journey (All / Ahmed / Sara / Ali).
- [ ] `lib/journey/document-checklist/*`: per-applicant checklist rows.
- [ ] OCR: `registry.ts` target for a derivative (`derivative:<id>` -> that applicant on the
      candidate); `crossCheck.ts` compares a passport with the applicant it is being uploaded for
      and warns on a mismatch ("This passport looks like Ahmed's").

## 9. Forms (Smart Form Filler)

- [ ] DS-260 per applicant: draft key `getCandidateJourneyKey(category, candidateId) + ":" +
applicantId` (`visa_forms_draft.journey_key` is free text, so no migration); beneficiary
      fields overridden from the applicant (extend `candidateScope.ts`).
- [ ] I-130: prefill Part 4 family members from the roster; the relationship already defaults to
      `BrotherSister` for F-4 in `MultiStepForm.tsx` / `FormStep.tsx`.
- [ ] I-864 / I-864A: household size and sponsored persons from the roster (including
      following-to-join); confirm the copy rule for following-to-join applicants.
- [ ] No new USCIS form is needed for F-4 (I-130, DS-260, I-864, I-864A already exist).

## 10. Case strength, evidence, reminders, tools, guides, services

- [x] **Sponsorship calculator (Dec 2026)**, rules moved to `lib/tools/sponsorship/affidavitOfSupport.ts`:
      the applicant's spouse can be counted again for non-IR-1 cases; "Brother or sister (F-4)"
      relationship + F-4 auto-detect; I-864EZ blocked when more than one person immigrates; joint
      sponsors tested on their own (at most two); asset multiplier fixed (parents were 3x, now 5x).
      The last two also change IR-1 / IR-2 / IR-5 results.
- [ ] Sponsorship, still open: prefill spouse / children from the family roster (Chapter 2); split
      the family between two joint sponsors; separate I-864 for anyone coming more than 6 months
      after the principal; an F-4 note that the calculation is only a rough guide until NVC.

- [ ] `lib/case-strength/categories/f4.ts`: `CaseStrengthProfile` (`COMMON_STEP_CHECKERS` + F-4
      overrides, `stepRefs`, `baselineFields`, `caseScore: { model: "weighted" }`).
      `detectEligibilityRisks`: petitioner not a citizen or under 21; no shared-parent proof;
      name / DOB mismatches across NADRA documents (late birth registration); child age-out
      (CSPA); a derivative child who married; spouse married after filing (bona fide evidence);
      documents expiring during the wait; the 1-year 203(g) window. Register in
      `categories/index.ts`.
- [ ] `lib/journey/evidence-gap/engine.ts`: `F4_EVIDENCE_REQUIREMENTS` with new categories
      `SIBLING_RELATIONSHIP` and `DERIVATIVE_RELATIONSHIP` (+ `IDENTITY`); evaluated per applicant
      where it applies. New categories need `types.ts` changes.
- [ ] `consistency` / `consistency-intelligence`: names and DOBs across both siblings' birth
      certificates, the I-130, and each DS-260; parents' names must match on both siblings'
      documents.
- [ ] `lib/questionnaire/f4-questionnaire.ts` + register in `lib/questionnaire/index.ts`.
- [x] **Reminders, Chapter 1 (Dec 2026):** engine StepView treats F-4 as the no-I-130A layout with
      IR-2's milestone map (it used IR-1's keys, so the USCIS-account card, file pre-check,
      pre-submission snapshot and `submissionDate` / `uscisAccountCreated` fired on the wrong steps);
      `c1_case_status_check` stops at I-130 approval OR the NVC number (new `any` suppress condition),
      all categories, and no longer says "6-24 months"; `ReminderEngine` has an `f-4` document
      config; fixed "[object Object]" in the missing-documents reminder body (all categories).
- [ ] Reminders (`lib/notifications/reminderRegistry.ts`, `lib/reminders/ReminderEngine.ts`):
      monthly priority-date check; 203(g) one-year window; per-child CSPA age watch; passport
      expiry per applicant during the wait; police certificate and medical validity; tax-year
      freshness of the I-864. Reminder copy names the person and goes to the right task.
- [ ] Visa bulletin: monthly refresh of `visa-checker-dates.json` (research task) and, if wanted,
      a cron that notifies F-4 users when their priority date is close or current.
- [ ] Interview prep: `data/interview-categories/f-4-sibling/` (principal questions + a spouse
      section), `lib/interview-prep/journey-category-map.ts`, `data/interview-categories/index.ts`,
      `category-loader.ts`; flag-gated.
- [ ] Guides: `lib/guides/guideRegistry.ts` add `F-4` to the general guides that apply; new
      guides (proving a sibling relationship, the F-4 wait, following to join). Each toolbox guide
      needs an `AppGroup` item + `TOOL_FEATURE_MAP` + `OVERLAY_PAGE_ROUTES` + `GUIDE_PRELOADERS`
      entry in `lib/constants/journey-app-groups.ts`.
- [ ] Services per applicant: - Medical and PCC are per person. `lib/journey/toolModeGuards.ts` locks "one active request
      per journey"; for F-4 it must be one per applicant; - store the applicant on the request (migration: `applicant_id` on the medical
      `appointments` and `police_verification_requests` rows, or a metadata tag; decide); - `services-status`, `useJourneyServiceStatus.ts`, `serviceRequestDirectory.ts` and admin
      views show which person a request is for; - included counts in `journeyServiceAccess.ts` follow the pricing decision.
- [ ] CEAC / interview: one case number for the family; per-person visa result; 221(g) per person.
- [ ] `lib/journey-lock.ts` (14 days after `ceacIssuedAt`): do not lock while an applicant is still
      open (following to join).
- [ ] `StepView.tsx` (engine): walk every `step_x_y` branch and the `isIr5Journey` checks; default
      `journeyCategory: "IR-5"` fallbacks must not mislabel F-4.

## 11. Database (summary)

- [ ] `documents.applicant_id` + index (section 8).
- [ ] Applicant tag on medical / PCC requests if a column is chosen (section 10).
- [ ] No change for `journeys.journey_type` (free text, no CHECK constraint found),
      `steps.metadata` (already JSONB) or `visa_forms_draft.journey_key` (free text). Confirm the
      `visa_forms_draft` unique constraint includes `journey_key`.
- [ ] RLS: new columns follow the existing own-row policies; all changes go through
      `supabase/migrations/` only.
- [ ] Re-seed check: open an F-4 journey on a fresh account and confirm rows match the JSON.

## 12. Testing and launch

- [ ] Unit tests: `__tests__/journeyHelpers.test.ts` (per-applicant visibility: police
      certificate only for 16+; spouse-only steps; no derivatives = today's behaviour); sub-step ->
      parent completion; "joining later" excluded; adding a person reopens the parent; candidate
      sync and `getBaseVisaCategory("f4-journey")`; Stripe (F-4 does not touch IR-1 / IR-5 plans);
      upload route rejects an applicant id from another journey; case strength and evidence gap;
      interview-prep category map.
- [ ] `NODE_OPTIONS="--max-old-space-size=8192" npx tsc --noEmit` and `npm run lint` (the build
      hides both).
- [ ] Manual QA on staging: buy F-4 alone; buy F-4 on an account with IR-1 / IR-5 (no plan
      cancelled); add a second sibling; add a spouse and two children; mark DS-260 for each person
      and see the parent tick; mark a child "joining later"; add a baby mid-journey; remove a child
      who married; vault person tabs and Required tab; a medical booking per person; reload
      persistence on every step; free-tier locks; phone width.
- [ ] Update `docs/PROJECT_KNOWLEDGE.md`: categories list, routing, candidates, the applicant /
      derivative model, `applicant_scope`, `documents.applicant_id`, case strength.
- [ ] Launch: set `NEXT_PUBLIC_ENABLE_F4=true` on production.

---

## Suggested build order

Follows the IR-5 history (JSON + routing, then monetization, then candidates, then services),
with the new per-applicant layer early because everything else hangs off it.

1. Decisions and research (section 0).
2. `f-4.json` + routing + flag + seeding (sections 1, 5 routing part, 6). Ships an F-4 journey for
   a single applicant behind the flag.
3. Per-applicant engine + roster + UI (sections 2, 3, 4). The F-4-only work; test it hardest.
4. Vault, forms, services per applicant (sections 8, 9, 10 services part).
5. Pricing, Stripe, multi-sibling purchase (sections 5 candidates part, 7).
6. Case strength, reminders, interview prep, guides (section 10).
7. Testing, docs, launch (section 12).

---

## How F-4 differs from IR-5 (reference)

|                               | IR-5                                           | F-4                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who is the beneficiary        | Parent of a U.S. citizen                       | Brother or sister of a U.S. citizen                                                                                                                                             |
| Multi-candidate               | yes, one journey per parent                    | yes, one journey per sibling                                                                                                                                                    |
| Derivatives                   | none (a parent's spouse needs their own I-130) | spouse + unmarried children under 21 ride on the sibling's petition                                                                                                             |
| Steps per person              | no                                             | yes (`applicant_scope: "per_applicant"`, parent + sub-steps)                                                                                                                    |
| Wait for a visa number        | none (immediate relative)                      | 15+ years (visa bulletin, F4 "All Chargeability")                                                                                                                               |
| Chapters                      | 3                                              | 3 (same; the priority-date wait is the first part of the NVC chapter)                                                                                                           |
| Vault                         | per journey                                    | per journey AND per applicant (`documents.applicant_id`)                                                                                                                        |
| Shared docs across candidates | petitioner docs                                | petitioner docs + the parents' docs that prove the sibling link                                                                                                                 |
| Age risk                      | none                                           | derivative children aging out (CSPA)                                                                                                                                            |
| Services                      | one active request per journey                 | one active request per applicant (medical, PCC)                                                                                                                                 |
| Existing code                 | live                                           | marketing card, nav entry, eligibility result, bulletin data, I-130 `BrotherSister` default, `F-4` in `MULTI_CANDIDATE_VISA_CATEGORIES`; vault and 221(g) entries commented out |
