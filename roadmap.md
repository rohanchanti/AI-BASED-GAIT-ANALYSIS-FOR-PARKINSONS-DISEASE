# Roadmap

- [x] Measure pose timestamp FPS, persist recording/run provenance, and gate timing reliability; 68 regression tests pass and a browser-decoded 30 fps clock measures 30.0003 fps. Interval filtering unchanged. Fresh authenticated analysis/database read-back not exercised.

- [x] Remove simulated facial processing and disable facial uploads; 45 regression tests pass, image selection does not start processing, gait videos still open the existing form, and desktop/mobile browser checks pass. Gait pipeline unchanged.
- [x] Confirm the requested account's admin role and show its saved user_roles row using a read-only query.

- [x] Measure database/run usage and inspect query plans/indexes: Oct 16–29 requested Run credits 0.472459274 (34 worker-days, 1.71 pico hours); removed an identical non-unique audit index, narrowed heartbeat/retry reads (five existing rows: 5,559→2,457 serialized bytes), preserved refresh timing and history; 35 tests/build passed, signed-in jobs/manual refresh/dashboard reload checked. No pg_cron extension; published activity logs unavailable. Query statistics since Sep 22 are cumulative, not a representative traffic window; no credit savings or resize claimed.

- [x] Create four reference-data tables after SQL approval and insert the supplied PhysioNet metadata; database rollback checks verified researcher reads, blocked researcher/clinician writes, admin writes/deletes, anonymous read restriction and feature status validation. Existing tables and UI unchanged.

- [x] Dashboard only: database-backed user subjects, visits and analyses, empty states and saved-result restoration; signed-in browser verified 10 subjects, 6 visits, 5 runs and legacy saved results surviving refresh and sign-out/re-login.

- [x] Pipeline only: ankle-event timing, stride variability and symmetry with saved units/methods; calibration-gated spatial measures; synthetic ankle-to-storage regression checks passed. Real-video processing and a fresh database insert were not exercised.

- [x] Pipeline only: preserve missing landmarks and reject failed visibility, confidence, duration and gait-cycle checks with needs_better_video and reasons; 67 automated checks passed. Real-video end-to-end processing not exercised in this task.

- [x] Complete and verify the existing dashboard presentation improvements.
- [x] Improve only the Reports section with a representative multimodal sample report, clear DEMO DATA labels, existing visualizations, interpretation, disclaimer, and existing view/export actions.
- [x] Verify the affected dashboard and reports experiences.

- [x] Final integration: clinical CSV/JSON exports, consent/review defects fixed, E2E clinical/research/isolation/regression checks
- [ ] Assign real clinician/researcher/admin roles (waiting on user)
- [x] Remove listed mock gait values and verify missing-value handling; 53 automated checks and signed-in report checks passed.
- [x] Connect the existing Subject Information form, optional Notes, age 18–110, inline validation and duplicate-ID rejection.
- [x] Add required versioned consent to the same form; verified disabled analysis without consent, saved consent text/version, optional Notes and duplicate-ID errors; 61 tests passed.
- [x] Add analysis metadata and normalized gait features with owner-only access and immutable reanalysis history; no UI changes. Verified 49 tests and rolled-back database persistence/history checks.

- [x] Wording only: 15 s minimum for every walking protocol, side-view guidance, "research and assessment support" on the home page and meta descriptions, About motivation without the early-flagging claim, facial card "not available yet".
- [ ] Pages that will not open: published site is on the 21 Nov build, which crashes when the browser blocks site storage; current version already handles it. Waiting on user to approve publishing.
