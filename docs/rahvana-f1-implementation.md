## Phase 0: Foundation (do first)

- [ ] Add the `F1` case type in `caseTypes.config.ts`: 3 chapters, 12 steps, dependency graph.
- [ ] Journey data model (Supabase): SEVIS ID, school name and code, program start and end dates, level of study, funding source, dependents flag, DS-160 application ID, interview post and date, outcome.
- [ ] Dependents as child records of the journey (each has their own I-20, DS-160, appointment). RLS tied to the owner.
- [ ] RLS review: SEVIS ID and DS-160 application ID are sensitive. Do not store passport numbers unless truly needed.
- [ ] Per-step `last_verified` date and official source URL, so stale fees and rules can be flagged.

## Phase 1: Chapter 2, Get visa-ready

- [ ] **2.1 Eligibility quiz.** Six screens with next / caution / review / stop outcomes and flags. Add flags: "social media not public" and "planning to apply outside country of residence". Save result and flags to the journey.
- [ ] **2.2 I-20 guide.** Static guide plus checklist, with scam warning.
- [ ] **2.3 I-20 checker tool.** Compare name, DOB, citizenship, school, dates and cost against passport details. Mismatch copy: "ask your DSO to correct it".
- [ ] **2.4 SEVIS fee guide.** Link to fmjfee.com only. $350, non-refundable, pay at least 3 business days before the interview. Name and SEVIS ID must match the I-20. Receipt goes to the Document Vault.
- [ ] **2.5 DS-160 prep tool.** Worksheet mirroring DS-160 section order, with a consistency check against the I-20 and passport. "Save your Application ID" prompt (the form times out).
- [ ] **Social media checklist (in 2.5).** List every platform and handle, with a "set to public" tick for each. Treat as a blocking item before booking.
- [ ] **2.6 Fees guide.** $185 MRV, $350 SEVIS, placeholder for $250 integrity fee until Pakistan collection is confirmed. Cost calculator for student plus dependents.

## Phase 2: Chapter 3, Interview and departure

> Status (Dec 2026): chapter 3 is configured in `data/visa-category/f-1.json` (chapters schema, 7 steps, `step_3_f1_*`), routed through the engine, seeded via `journeyConfig`, and covered by `__tests__/f1/`. Items marked [~] are partial and say what is missing.

- [x] **3.1 Booking guide.** Create profile, choose F-1 and post, save confirmation. Link to live travel.state.gov wait times instead of hard-coding. State plainly: no interview waiver for F-1. (`step_3_f1_booking`, guide step. Appointment-system URL is not hard-coded; it is in the verify list.)
- [~] **Booking logic.** Block "book interview" until 2.5 and 2.6 are done: enforced by the strict step order once Chapter 2 is in `f-1.json` (chapter 2 keys do not exist yet, so no block is active today). Warn when the 365-day fee window is close to expiry: pure helper `lib/journey/f1/sevisFeeWindow.ts` is done and tested; the UI warning is NOT wired yet because it needs the SEVIS fee payment date that Chapter 2 step 2.4 must save.
- [~] **3.2 Documents checklist.** Done as a gathering checklist (`step_3_f1_documents`) with the doc's document groups. NOT done: per-document missing / uploaded / checked status tied to the Document Vault. The current checklist only ticks items.

## Interview Prep Tool: F-1 mode

- [ ] New question bank: why this school and program, who pays and what they do, academic background, why the US, plans after graduating.
- [ ] Nonimmigrant-intent coaching (INA 214(b) is the most common refusal reason): home ties and a credible return plan, with feedback on vague or contradictory answers.
- [ ] Funding drills: source of funds, sponsor occupation, unexplained deposits.
- [ ] Brevity scoring: interviews last a few minutes. Check consistency with the DS-160.
- [ ] Social media prompt: "what accounts do you use".
- [~] Update the Interview Day Guide: a new F-1 guide (`step_3_f1_interview_day`) carries the originals-vs-copies list and the electronics rule as pending verification. The shared InterviewDayTool is not used for F-1.

## Phase 3: Decision, departure, engines

- [x] **3.4 Outcome tool.** Reuses `InterviewOutcomeTool` (`step_3_f1_outcome`) with three outcomes: approved, 221(g), refused (INA 214(b)). The congressional-inquiry text is in `APTrackingTool`, which F-1 does not render (no administrative-processing step yet), so no F-1 card shows it. For 214(b): reapply copy and the 12-month SEVIS note are in the outcome text, marked to confirm with the DSO. NOT done: F-1 next steps after a 221(g) (no `followup_221g` options yet).
- [ ] `narrativeEngine.ts`: F-1 copy for each step, including the `INTERVIEW_SCHEDULED` action text pointing to the Interview Prep Tool.
- [~] `timelineEstimator.ts`: back-plan from the I-20 start date (latest safe booking date, issuance buffer, 30-day pre-start entry window). Add a "start date at risk" state. Logic DONE as a separate pure helper, `lib/journey/f1/startDateTimeline.ts` (`f1StartDateTimeline`, tests `__tests__/f1/start-date-timeline.test.ts`); the IR-1 `lib/ir1-engine/timelineEstimator.ts` is unchanged. Formula: latest interview = start - (passport return 14 + travel prep 7); latest SAFE interview = that - the 221(g) risk buffer (60, configurable, not a processing time); each booking date = its interview date - the appointment wait (caller passes the current travel.state.gov wait, else 45-day fallback). Statuses: no_start_date, too_early, on_track, tight, start_date_at_risk, start_date_passed, visa_approved, refused. UI DONE on the booking step only: JSON block `guide_data.f1_start_date_timeline` on `step_3_f1_booking` renders `F1StartDateTimelineNotice` (`app/components/journey-engine/components/`), which reads and saves the EXISTING `f1_journey_details.program_start_date` through `/api/journeys/[id]/f1-details` (no new date field; a journey with no saved row previews the date on screen only) and renders nothing outside an F-1 journey. NOT done: dashboard Case details, a per-post wait source, and a chapter 2 I-20 checker writing the same column (the checker is still `planned`; when built it must write `f1_journey_details.program_start_date`, not a new key).
- [ ] `caseAdapter.ts`: map F-1 rows to both engines. Dashboard Case details: SEVIS ID, school, program start, interview date, post. Hide NVC, invoice and medical fields.
- [x] **3.5 and 3.6.** Passport-return guide (`step_3_f1_passport_return`) and flight-prep checklist (`step_3_f1_flight_prep`: hand luggage, school immunization form, insurance enrollment). Courier fee and polio rule are marked as pending verification in the copy.

## Cross-cutting

- [ ] Notifications: SEVIS at least 3 business days before the interview, social media public, fee window expiring, interview tomorrow, documents missing. Keep the non-blocking `.catch()` pattern.
- [ ] Admin notifications for any new request types.
- [ ] Extend the error message audit to the new F-1 forms.
- [ ] Remove IR-1 leftovers (affidavit, NVC, medical) from shared components when `case_type = F1`.

---

## Verify before launch (blocking)

Do not ship these until confirmed from an official source (US Mission Pakistan, travel.state.gov, or the appointment system):

1. Appointment system URL and booking screens
2. Visa fee payment methods and receipt flow
3. Whether the $250 Visa Integrity Fee is collected in Pakistan, and how
4. Any issuance (reciprocity) fee for Pakistani applicants
5. How passport return works, and any courier fee
6. Pakistan's polio certificate rule at departure
7. Whether Lahore processes student visas

## Suggested order

1. Phase 0 (case type, data model, RLS)
2. 2.1 quiz, 2.3 I-20 checker, 2.5 DS-160 prep
3. Interview Prep update
4. Booking logic and timeline estimator
5. Outcome tool and notifications
6. Resolve the verify list, then launch
