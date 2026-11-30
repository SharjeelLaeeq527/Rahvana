# IR-4 (Orphan Adopted in the U.S.) - Implementation Task List

> Scope: add an **IR-4** journey (orphan from Pakistan, guardianship abroad, adoption finished
> in a U.S. state court) built the same way IR-5 was added. Pakistan is not a Hague country and
> its law only allows court guardianship, so **every Pakistani case is IR-4**. IR-3 and
> IH-3 / IH-4 are out of scope for now.
>
> This list was put together by tracing how IR-1, IR-2 and IR-5 are wired into the codebase
> (see "How the existing categories are configured" at the end).

---

## 0. Decisions to make before writing code

- [ ] **Step-key strategy.** `hardLockRules.ts`, `stepFeatureMap.ts`, `StepView.tsx` (54 hardcoded
      `step_x_y` refs), `step-checkers.ts` (51) and `reminderRegistry.ts` all key on the bare
      `step_key` with no category. An IR-4 `step_2_3` would inherit IR-5's `step_2_3` UI, lock and
      checker. Pick one:
      - (a) reuse IR-5 keys only where the step means the same thing (DS-260, medical, interview,
        221g), and give IR-4-only steps new keys (`step_2_pk_guardianship`, ...); or
      - (b) make those maps category-aware (`{ [category]: { [stepKey]: ... } }`).
      Recommendation: (a) now, and log (b) as tech debt.
- [ ] **Chapter count.** IR-4 needs 5 chapters (IR-1 and IR-5 have 3). Check that
      `RoadmapLayoutEngine`, `DashboardView`, `ProgressTree`, `getStepLockStatus(chapterIdx, ...)`
      and the My Journeys progress code do not assume 3 chapters.
- [x] **Multi-candidate: YES (decided).** One petitioner can adopt several children, so IR-4 is
      multi-candidate (like IR-2 / IR-5), one journey per child. See section 4.
- [ ] **Pricing: NOT DECIDED YET (blocks section 5).** Open questions: same 3 tiers and prices as
      IR-1 / IR-5 or separate ones; add-candidate price per extra child. Everything else can be
      built before this is settled; section 5 waits for it.

### Research tasks (answer before building the affected sections)

- [ ] **Research: modelling a minor child as the beneficiary.** `MasterProfile` top level = the
      beneficiary. For IR-4 that is a minor child, and the account holder is the adoptive parent
      (petitioner). Find out:
      - which profile sections apply to a child and which must be hidden (employment, marital
        history, prior visas, ...);
      - how OCR targets (`self` / `sponsor` / `beneficiary` in `lib/document-ocr/registry.ts`)
        should map when the account holder is the petitioner, not the beneficiary;
      - how DS-260 / I-864 autofill (`lib/autoFill/mapper.ts`) handles a minor beneficiary;
      - whether IR-5 / IR-2 already solved any of this (IR-2 child scenarios, candidate overrides
        in `lib/formConfig/candidateScope.ts`).
      Output: a short proposal for the profile shape. Affects sections 4, 7, 8.
- [ ] **Research: married adoptive parents.** Both spouses must sign and adopt (and for IR-3 both
      must have seen the child). Find out:
      - what I-600A / I-600 require from the second spouse (signatures, biometrics, home study);
      - whether the spouse fits in the existing `relationship.spouse` data or needs a new
        co-petitioner profile section;
      - whether the spouse needs their own document set in the vault (shared across children).
      Output: a recommendation (reuse `relationship.spouse` vs new section). Affects sections 1, 4,
      7, 8.
- [ ] **Research: IR-4 process details.** Look up these points in the USCIS form instructions
      and the State Department adoption pages before writing the step content:
      - can the I-600A and I-600 be filed online, or only on paper?
      - is the I-864 (Affidavit of Support) needed for IR-4?
      - for orphan cases, are fees and the DS-260 handled by NVC or by Embassy Islamabad?
      - when does the I-604 orphan check happen, and how long does it take?
      Output: a short note with the answers and source links. Affects sections 1, 8.

---

## 1. Journey data (source of truth)

- [ ] Create `data/visa-category/ir-4.json` in the **chapters schema** (copy the shape of
      `ir-5.json`: `journey_type: "IR4"`, `journey_name`, `journey_description`,
      `total_estimated_months`, `chapters[]`, `documents`, plus any `*_tutorial_steps` /
      `inline_guide_data` the steps need).
- [ ] Every step needs: `step_key`, `step_number`, `step_name`, `step_short_description`,
      `step_description`, `step_type` (`quest|docs|filing|tool|action|guide`), `who`, `where`,
      `dependencies`, `visible_when`, `estimated_duration_days`, `is_required`, `display_order`,
      `actions`, and where relevant `quest_data`, `risk_signals`, `relevant_tools`.
- [ ] Proposed chapters (from the adoption explainer, to be confirmed in section 0):
  - **Ch 1 - Eligibility and advance approval (USCIS)**
    - Determine eligibility (quest): petitioner is a U.S. citizen; if married, both spouses
      adopt; if single, at least 24 to file I-600A and 25 to file I-600; is the child an orphan
      under U.S. law (no parents, or a sole / surviving parent who cannot care for the child and
      released them in writing). Two living parents placing for money reasons = stop.
    - Pakistan screen (quest): same-faith guardian rule (non-Muslims cannot be guardians of
      Muslim children; a child from an Islamic orphanage is presumed Muslim); informal or
      notarized "adoptions" do not count; a relative's child with living parents usually does
      not qualify.
    - Choose an accredited U.S. adoption provider (must be named on the I-600).
    - Home study (Convention-standard) + background checks for every adult in the home.
    - File I-600A (optional by law, recommended for Pakistan), biometrics.
    - USCIS notice branches (RFE / NOID / denied / other): reuse IR-5 `step_1_18`-`step_1_25`
      pattern and `uscisNoticeType` `visible_when`.
    - I-600A approval (valid 15 months). Add a step / reminder for Supplement 3 extension, which
      can be requested up to 90 days before expiry.
  - **Ch 2 - Guardianship in Pakistan**
    - Confirm procedures with Embassy Islamabad + USCIS before guardianship.
    - Licensed orphanage: letter on the child's identity and history.
    - Family Court guardianship order that **allows emigration and adoption in the U.S.**
      (the step that makes this IR-4, not IR-3).
    - NADRA: new Form B and CRC; Pakistani passport for the child.
  - **Ch 3 - I-600 petition**
    - File I-600 (in the U.S. or at Embassy Islamabad) **before the child turns 16** (18 for a
      birth sibling). Add an age `risk_signal`.
    - Receipt, case tracking, notice branches, approval.
  - **Ch 4 - Consular processing**
    - DS-260, fees, civil documents, Affidavit of Support (confirm I-864 rules for IR-4).
    - Medical exam; DS-1981 vaccine waiver option for a child aged 10 or under (vaccinate within
      30 days of arrival).
    - I-604 orphan determination + interview (can take 6+ months; the officer must see the child).
    - Visa issued / 221(g) branches (reuse IR-5 `step_3_11`-`step_3_13` and `interviewOutcome`).
  - **Ch 5 - After arrival**
    - Child enters on IR-4 and gets a green card.
    - Finish (re)adoption under the state's law (rules differ by state).
    - Child becomes a U.S. citizen once the adoption is final; get proof of citizenship.
- [ ] Any new `visible_when` key (e.g. `isMarriedPetitioner`, `childAge`, `i600aFiled`) goes into
      **`getActiveStepsForStage` in `app/components/journey-engine/journeyHelpers.ts` first**, then
      the JSON. Never filter inline.
- [ ] `documents` block: I-600A / I-600 approval notices, home study, guardianship order,
      orphanage letter, death certificates or parent release, Form B / CRC, child passport,
      petitioner citizenship proof, marriage certificate of adoptive parents, background checks,
      financial docs, translations, photos.
- [ ] All user-facing copy is plain ASCII (no em/en dash, curly quotes, or ellipsis character).

## 2. Journey engine and seeding

- [ ] `lib/journey/config-loader.ts`: `extractCaseDataKeys` (add IR4 keys: `filing_method`,
      `visa_category`, `beneficiary_age`, `child_dob`, `guardianship_status`, `i600a_status`,
      `petitioner_marital_status`, ...) and `extractVisaCategoryFromType` (`IR4` -> `IR-4`).
- [ ] `lib/journey/journeyProgressService.ts`: import `ir-4.json` and add an `ir4` entry using
      `getAllActiveStepsEngine` (My Journeys counts come from the JSON).
- [ ] `app/api/journeys/initialize/route.ts`: check candidate / base-category matching works for
      `ir4` and `ir4_candidate-2`.
- [ ] `lib/candidate/candidateProvisioningService.ts`: seed path for `data/visa-category/ir-4.json`
      (it currently picks between ir-1 and ir-5 only).

## 3. Routing, slugs and feature flag

- [ ] `lib/feature-flags.ts`: add `IR4_ENABLED` / `NEXT_PUBLIC_ENABLE_IR4` copying the IR-5 pattern
      (on in staging, off in production until launch).
- [ ] `app/(tools)/(visa)/visa-category/[visa-journey]/page.tsx`: import `ir-4.json`, add to
      `JOURNEY_DATA_MAP`, the `startsWith("ir4")` resolver, the slug map (`ir4-journey` -> `ir-4`),
      and the production redirect when `!IR4_ENABLED`.
- [ ] `app/context/JourneyEnvironmentContext.tsx`: add `ir4-journey` / `ir-4` to
      `SLUG_TO_DATA_KEY` (must match `page.tsx`).
- [ ] `[visa-journey]/layout.tsx`: SEO metadata + HowTo structured data for `ir-4`, hidden when
      the flag is off.
- [ ] `lib/constants/routes.ts`: `IR4_JOURNEY` route + `getJourneyHrefByType` branch.
- [ ] `app/(tools)/(visa)/visa-category/data/journeys.ts`: add `ir-4` to `JOURNEY_SLUGS`, the
      explorer card and `JOURNEY_DETAILS` (marketing detail page). Image in `public/assets/images/`
      and an icon in `public/icons/`.
- [ ] Navigation / footer / sitemap / `app/translations/{en,ur}.json` entries (flag-gated).

## 4. Candidates (multi-child)

- [ ] `lib/candidate/candidateSyncService.ts`: add `IR-4` to `MULTI_CANDIDATE_VISA_CATEGORIES`;
      `getBaseVisaCategory` (`ir4` -> `IR-4`); defaults in `getDefaultCandidatesForVisa`; a new
      relation (e.g. `AdoptedChild`) in `getVisaCategoryForRelation`.
- [ ] `types/candidate.ts`: add the relation type.
- [ ] `app/components/candidate/AddCandidateModal.tsx`: "Adopted child (orphan)" option with an
      `IR-4` badge. Keep it separate from IR-5's existing `AdoptiveParent` relation (that is the
      reverse case: an adopted U.S. citizen sponsoring their adoptive parent).
- [ ] `CandidateContext.tsx`, `CandidateSwitcherTray`, `CandidateProfileLauncherModal` (My
      Journeys): check IR-4 candidates show and switch correctly.
- [ ] Decide `SHARED_PETITIONER_FIELDS` vs `CANDIDATE_SPECIFIC_FIELDS` for IR-4 (home study and
      I-600A approval are shared across children; guardianship, orphan docs and I-600 are per child).

## 5. Entitlements, pricing and Stripe

> Blocked on the pricing decision (section 0). The Stripe bug fixes below (`includes("5")`,
> `journeyTypeForVisaCategory`) can be done right away, since they don't depend on prices.

- [ ] `lib/entitlements/hardLockRules.ts` and `stepFeatureMap.ts`: add rules for the new IR-4 step
      keys (and check what reused keys inherit; see section 0).
- [ ] `app/(main)/pricing/data/pricing.ts` + `pricing/page.tsx`: add IR-4 to the visa list
      (flag-gated) and `AVAILABLE_VISA_IDS`. **Fix the `includes("5")` checks** (e.g. the
      `catKey` line), which would treat IR-4 as IR-1.
- [ ] `lib/stripe/subscriptionCleanup.ts`: **`journeyTypeForVisaCategory` returns only
      `IR1 | IR5`**, so an IR-4 purchase is treated as IR-1. Without a fix, buying IR-4 could cancel
      an IR-1 plan, or an IR-1 plan could block an IR-4 checkout. Add `IR4`.
- [ ] `app/api/stripe/checkout`, `verify-session`, `webhook`: check `selectedJourneyType`, the
      per-journey cancellation and add-candidate paths for IR-4. Extend
      `__tests__/stripe/{checkout,webhook,subscriptionCleanup}.test.ts`.
- [ ] `app/context/PlanContext.tsx`: `journeyTiers` keyed by base category; check `ir4` resolves
      and an unpurchased IR-4 stays `free`.
- [ ] Stripe price IDs / env vars if pricing differs.

## 6. Case strength and evidence

- [ ] `lib/case-strength/categories/ir4.ts`: new `CaseStrengthProfile` (`COMMON_STEP_CHECKERS` +
      IR-4 overrides, `stepRefs`, `baselineFields`, `detectEligibilityRisks` for the orphan
      definition, child age vs 16, single petitioner under 25, faith rule, I-600A expiry;
      `caseScore: { model: "weighted" }`). Register in `categories/index.ts`.
- [ ] `lib/journey/evidence-gap/engine.ts`: `IR4_EVIDENCE_REQUIREMENTS` (e.g. IDENTITY,
      ORPHAN_STATUS, GUARDIANSHIP, HOME_STUDY / PETITIONER_SUITABILITY, FINANCIAL). New categories
      need `types.ts` changes. Add the IR-4 doc-id mapping like the IR-5 block.
- [ ] `consistency` / `consistency-intelligence`: child name and DOB across Form B, CRC, passport,
      guardianship order, orphanage letter.
- [ ] `lib/questionnaire/ir4-questionnaire.ts` + register in `lib/questionnaire/index.ts`.
- [ ] Tests: extend `__tests__/case-strength/categories.test.ts`; add an ir4 questionnaire test.

## 7. Document vault and OCR

- [ ] `lib/document-vault/types.ts`: add `"IR-4"` to `VisaCategory`.
- [ ] `lib/document-vault/document-definitions.ts`: new docs (`applicableVisas: ["IR-4"]`) and add
      IR-4 to shared ones (petitioner passport / naturalization, financial docs, ...). Mark
      `shareableAcrossCandidates` on home study / I-600A approval.
- [ ] `lib/document-vault/personalization-engine.ts`: IR-4 label + custom names.
- [ ] `lib/document-vault/journey-mapping.ts`: name maps (`ir4` -> `IR-4`), `mapDocumentNameToId`
      entries, and hide spouse-only categories for IR-4.
- [ ] Vault page `journeyTypeToVisaCategory` must return the exact `"IR-4"` string (non-canonical
      values empty the Required tab).
- [ ] OCR: `birth` / `cnic` parsers likely cover Form B and CRC; decide whether a guardianship
      order needs a new `OcrDocType`.

## 8. Forms (Smart Form Filler)

- [ ] I-600A, I-600 (and Supplements 1 / 3) are not supported today. Add
      `lib/formConfig/i600a.ts`, `i600.ts` + `backend/app/core/form_configs/i600a_config.py`,
      `i600_config.py` + `lib/autoFill/mapper.ts` mappings + register in `lib/formConfig/index.ts`.
- [ ] Add the codes to `SMART_FORM_CODES` in `lib/wallet/catalog.ts` (kept equal to `lib/formConfig`
      by `__tests__/wallet/smartFormUnlock.test.ts`).
- [ ] Reuse DS-260, I-864 and I-864A configs; check the beneficiary-is-a-minor case.

## 9. Tools, guides, services, reminders

- [ ] Interview prep: `data/interview-categories/ir-4-orphan/` (questions for adoptive parents),
      `lib/interview-prep/journey-category-map.ts` (`IR4` -> slug, multi-candidate check),
      `data/interview-categories/index.ts`, `category-loader.ts`; flag-gate like IR-5.
- [ ] `lib/guides/guideRegistry.ts`: add `IR-4` to the general guides that apply; new IR-4 guides
      (Pakistan guardianship, home study, I-600A / I-600). Each toolbox guide also needs an
      `AppGroup` item + `TOOL_FEATURE_MAP` + `OVERLAY_PAGE_ROUTES` + `GUIDE_PRELOADERS` entry in
      `lib/constants/journey-app-groups.ts`.
- [ ] `lib/notifications/reminderRegistry.ts` (step-keyed): I-600A 15-month expiry, Supplement 3
      window, age-16 deadline, 30-day vaccine deadline after a DS-1981 entry.
- [ ] `lib/reminders/ReminderEngine.ts`: `ir-4` doc-id config.
- [ ] Services (Medical, PCC, Consultation, Translation): check `services-status`,
      `serviceRequestDirectory.ts` and `journeyServiceAccess.ts` resolve IR-4. PCC may not apply
      to a young child; hide or adjust.
- [ ] `StepView.tsx` (engine): walk every `step_x_y` branch and the `isIr5Journey` checks; add IR-4
      where needed. Default `journeyCategory: "IR-5"` fallbacks must not mislabel IR-4.
- [ ] `DashboardView.tsx` (engine): add `ir4-journey` to the label map.
- [ ] CEAC / receipt registration: check `lib/register-receipt` accepts I-600A / I-600 receipt
      numbers (likely NBC-handled).

## 10. Database

- [ ] No schema change expected (`journeys.journey_type` is free text; candidate rows use
      `ir4_candidate-2`). Confirm any CHECK constraints or enum columns on `journey_type`,
      `visa_category`, or interview-prep categories; if one blocks IR-4, add a migration in
      `supabase/migrations/`.
- [ ] Re-seed check: open an IR-4 journey on a fresh account and confirm the rows match the JSON.

## 11. Testing and launch

- [ ] Unit tests: `__tests__/journeyHelpers.test.ts` (IR-4 visibility), candidate sync,
      entitlements, Stripe, case strength, vault sharing, interview-prep category map.
- [ ] `NODE_OPTIONS="--max-old-space-size=8192" npx tsc --noEmit` and `npm run lint` (the build
      hides both).
- [ ] Manual QA on staging: buy IR-4 alone; buy IR-4 on an account with IR-1 / IR-5 (no plan
      cancelled); add a second child; switch candidates; free-tier locks; vault Required tab;
      reload persistence.
- [ ] Update `docs/PROJECT_KNOWLEDGE.md` (categories list, routing, candidates, case-strength).
- [ ] Launch: set `NEXT_PUBLIC_ENABLE_IR4=true` on production.

---

## How the existing categories are configured (reference)

| | IR-1 / CR-1 | IR-5 | IR-2 |
|---|---|---|---|
| JSON schema | chapters (3 ch, 51 steps) | chapters (3 ch, 50 steps, IR-1 step keys reused) | **legacy `stages`** (scenarios bio / step / adopted) |
| Dashboard | `RoadmapLayoutSpouse` (journey-spouse) | `RoadmapLayoutEngine` (journey-engine) | not in `JOURNEY_DATA_MAP`, no live dashboard |
| Feature flag | none | `IR5_ENABLED` | n/a |
| Multi-candidate | no (one spouse) | yes (parents) | yes (children) |
| Case-strength profile | `IR1_PROFILE` | `IR5_PROFILE` (overrides 5 checkers) | none (falls back to IR-1) |
| Evidence requirements | 7 categories | IDENTITY + FAMILY_INTEGRATION | none |
| Questionnaire | `ir1-questionnaire.ts` | `ir5-questionnaire.ts` | none |
| Interview prep | `ir-1-spouse` | `ir-5-parent` | `ir-2-child` |
| Pricing / Stripe | yes | yes (+ add-candidate / upgrade) | no |

IR-5 is the template to copy for IR-4: it is the only category added on top of IR-1 through the
generic engine, and its git history shows the order: JSON + engine routing, then per-journey
monetization, then candidates / multi-buy, then embedded services (medical, PCC, consultation).
IR-2 is only partly integrated (helper maps and guides, no live journey), so it is not a good model.
