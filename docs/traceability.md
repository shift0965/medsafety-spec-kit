# Requirements Traceability Matrix — Prototype V1, V2 and V3

Spec: [`spec.md`](../specs/001-dose-safety-alerts/spec.md) · Goal model: [`goal-model.md`](goal-model.md)

Evidence codes: T1 Harold, T2 Rachel, T3 Dr. Nguyen, F1/F2 follow-ups. Code paths are relative to
`frontend/src/`; tests are in `frontend/tests/domain/`. The first table describes V1 (branch
`v1-release`, commit `c20caf5`); V2 rows below point at the V2 code (tag `v2`). Status is based on our V1 walkthrough
of `quickstart.md`.

The **Change request** column links each row to what introduced or modified it: the V1 sprint, the
V2 revision (Assignment 3), or an A4 change request ([`a4/analysis.md`](a4/analysis.md)). V3 is
branch [`a4-living-jackie`](https://github.com/shift0965/medsafety-spec-kit/tree/a4-living-jackie),
the branch the group selected; its spec, code and tests live on that branch.

| Requirement | Interview Evidence | Goal Model Reference | Code / Implementation | Status | Change request |
|---|---|---|---|---|---|
| FR-001 One neutral, non-repeating reminder | T1:48; F1:6, F1:12 | G-4 | `clock.ts` `tick`; `MedicationCard.tsx` | Fully | V1 sprint |
| FR-002 Reminder removed after confirm/unsure | F1:6 | G-4 | `doses.ts` `confirmDose`, `markUnsure` | Fully | V1 sprint |
| FR-003 One-tap confirm; early up to 2 h | T1:14, T1:30; F1:37; F2:36 | G-7 | `doses.ts` `confirmDose`; `MedicationCard.tsx` | Fully | V1 sprint |
| FR-004 Store confirmation time | F1:37; T2:17 | G-8 | `doses.ts` `confirmDose` | Fully | V1 sprint |
| FR-005 Show last-taken time | T1:44 | G-17 | `views.ts` `lastTakenAt` | Fully | V1 sprint |
| FR-006 Large text and buttons | F1:12, F1:41 | G-36 | `styles/app.css` (24 px text, 64 px buttons) | Fully | V1 sprint |
| FR-007 "I'm not sure" in one tap | T1:44; F2:20, F2:22 | G-43 | `doses.ts` `markUnsure` | Fully | V1 sprint |
| FR-008 After unsure: last-taken time + advise waiting | T1:44; F2:22 | G-43, G-17 | `views.ts` `unsureAdvice` | Partially: "wait" is shown even with no record, and no one can resolve the check (G-18/G-19 out of scope) | V1 sprint; revised in V2 (below) |
| FR-009 Three-choice duplicate prompt | T2:14, T2:17 | G-22, G-17 | `doses.ts` `resolveDuplicateChoice`; `ConfirmDuplicateDialog.tsx` | Partially: after "Yes, I took another" in the 6-hour case, the next reminder and a missed alert still fire | V1 sprint; revised in V2 (below) |
| FR-010 Dr. Nguyen sets window and risk | T3:39, T3:59, T3:70 | G-38 | `medications.ts` `setMedicationSettings`; `NguyenView.tsx` | Fully | V1 sprint |
| FR-011 Default 60 min / high risk, shown | T3:59 | G-38 | `medications.ts` `usesDefaults` | Fully | V1 sprint |
| FR-012 Missed flag when window closes | T2:17; T3:57, T3:70 | G-22 | `clock.ts` `tick`; `flags.ts` `raiseFlag` | Fully | V1 sprint |
| FR-013 Duplicate/unsure flagged immediately | T2:14; T3:88 | G-22 | `doses.ts` → `flags.ts` `raiseFlag` | Fully | V1 sprint |
| FR-014 No missed flag inside window | T1:46; F1:29, F1:49 | G-34 | `clock.ts` `tick` | Fully | V1 sprint |
| FR-015 Taken late; "Check with Dr. Nguyen" first | T3:55; T1:44; F2:26 | G-8, G-22 | `doses.ts` `confirmDose`; `LateDoseDialog.tsx` | Partially: Harold can't reach Dr. Nguyen and she gets no new alert, so the check can't happen | V1 sprint; revised in V2 and by [A4-CR-2](a4/analysis.md#a4-cr-2-rachel-held-blood-thinner-nobody-told) (below) |
| FR-016 High risk → urgent alert to Harold and Dr. Nguyen | T2:45; T3:59, T3:88 | G-24 | `alerts.ts` `routeFlag`; `AlertList.tsx` | Fully | V1 sprint |
| FR-017 Low risk → routine notice to Harold only | T3:59, T3:86 | G-25 | `alerts.ts` `routeFlag` | Fully | V1 sprint |
| FR-018 Alerts show medication, reason, time | T2:17 | G-22, G-24 | `views.ts` `alertViews`; `AlertList.tsx` | Fully | V1 sprint |
| FR-019 Rachel sees nothing by default | T3:33; F1:23 | G-30, G-33 | `consent.ts` `rachelView` | Fully | V1 sprint |
| FR-020 Designate/remove safety contact | T1:46; T3:33 | G-42 | `consent.ts` `setSafetyContact`; `SharingSettings.tsx` | Fully (removing it also hides Rachel's past messages; not specified) | V1 sprint |
| FR-021 "Please check in" with no details | T2:45; T3:33 | G-42, G-24 | `alerts.ts` `routeFlag`; `RachelView.tsx` | Fully (two flags at once send two identical messages) | V1 sprint; revised by [A4-CR-2](a4/analysis.md#a4-cr-2-rachel-held-blood-thinner-nobody-told) (below) |
| FR-022 Share individual medications | T1:28; F1:23 | G-33 | `consent.ts` `setShared`, `rachelView` | Fully | V1 sprint |

**Summary:** 19 Fully, 3 Partially, 0 Not satisfied. All 41 domain tests pass.

## V2 changes

V2 revises FR-008, FR-009 and FR-015 and adds FR-024–FR-028 (goals G-18, G-19, G-20). FR-023 is
retired and not reused. Rows above keep the V1 status; the V2 status comes from walking through
`quickstart.md` section F (steps 21–27) in the running app as Harold, Rachel and Dr. Nguyen. Tests: `us6-advice.test.ts` (plus the updated US2-1 and M4 tests in
`us2-unsure-duplicate.test.ts`).

| Requirement | Interview Evidence | Goal Model Reference | Code / Implementation | V2 Status | Change request |
|---|---|---|---|---|---|
| FR-008 *(revised)* After unsure: last-taken time, "Please wait for Dr. Nguyen's advice before taking another.", next dose held, advice shown | T1:44; F2:22, F2:34 | G-43, G-17, G-20, G-19 | `views.ts` `waitingMessage`; `advice.ts` `heldDose`; `clock.ts` `tick` | Fully (the wait message still says "before taking another" when nothing was recorded) | V2 revision |
| FR-009 *(revised)* After "Yes, I took another" the next dose is held: no reminder, no missed flag, "Waiting for Dr. Nguyen's advice" | T2:14, T2:17; T1:44 | G-22, G-17, G-20 (supports G-16) | `advice.ts` `heldDose`, `isHeldDose`; `clock.ts` `tick`; `views.ts` `statusLabelForHarold` | Fully | V2 revision |
| FR-015 *(revised)* "This dose is late. Ask Dr. Nguyen before taking it."; both choices send an urgent advice request | T3:55; T1:44; F2:26, F2:34 | G-8, G-22, G-19, G-20 | `advice.ts` `respondToLateCheck`; `LateDoseDialog.tsx` | Fully | V2 revision; revised by A4-CR-2 (below) |
| FR-024 Dr. Nguyen lists every open flag (low-risk without an alert) | F2:22, F2:34 (low-risk listing: team assumption) | G-19, G-18 | `views.ts` `nguyenView` `openFlags`; `AdvicePanel.tsx` | Fully (every missed low-risk dose also waits here; a dose with a missed and a duplicate flag needs two answers) | V2 revision; revised by A4-CR-2 (below) |
| FR-025 Advice from a fixed list of four options | T1:44; F2:34 (list: team assumption) | G-19 | `types.ts` `AdviceOption`; `advice.ts` `giveAdvice`; `AdvicePanel.tsx` | Fully (the same four options appear for every reason, e.g. "Take it now" on a duplicate) | V2 revision |
| FR-026 "Dr. Nguyen: <advice>" on the card and as a notice until OK | T1:44 | G-19, G-20 | `views.ts` `adviceNotices`; `advice.ts` `acknowledgeAdvice`; `MedicationCard.tsx`, `HaroldView.tsx` | Fully | V2 revision |
| FR-027 Advice resolves the flag, lifts the hold, "Skip your next dose" skips it; next confirm has no FR-009/FR-015 prompt | T1:44; F2:22 | G-18 | `advice.ts` `giveAdvice`, `advisedSinceLastConfirmation`; `doses.ts` `confirmDose` | Partially: "Please call me" lifts the hold, so Harold gets the reminder and **I took it** before any call (G-20); with no answer the dose stays held (open question) | V2 revision; open question answered by A4-CR-2 (below) |
| FR-028 No dosing advice from the app; only the waiting message while a flag awaits advice | F2:26; T1:44 | G-20, G-19 | `views.ts` `waitingMessage`; `LateDoseDialog.tsx` | Fully | V2 revision; revised by A4-CR-2 (below) |

**Summary:** V1: 19 Fully / 3 Partially / 0 Not satisfied (22 requirements) → V2: 26 Fully /
1 Partially / 0 Not satisfied (27 requirements). FR-008, FR-009 and FR-015 moved from Partially to
Fully; FR-027 is Partially.

**V2 checks:** 58 domain tests pass (41 V1, with US2-1 and M4 updated for the revised FR-008 and
FR-009, plus 17 for US6), and all 30 local walkthrough checks pass (quickstart steps 1–27).

## V3 changes (A4-CR-2, selected branch `a4-living-jackie`)

[A4-CR-2](a4/analysis.md#a4-cr-2-rachel-held-blood-thinner-nobody-told) (Rachel: a held blood
thinner waits and nobody is told) adds softgoal G-45 ([goal model §7](goal-model.md#7-a4-change-requests-packet-c11))
and FR-029 and FR-030, and revises FR-015, FR-021, FR-024 and FR-028. The quality requirement and
its acceptance criteria are in [`a4/quality-requirement.md`](a4/quality-requirement.md). Code paths
and tests point at branch `a4-living-jackie` (commit `e4812c9`). Status comes from our own
replay of S1–S5 and browser checks of S1 and S3 with the safety contact on and off
([`a4/evidence-living.md`](a4/evidence-living.md)). Tests: `us7-wait-escalation.test.ts` and
invariants 14–16 in `helpers.ts`.

| Requirement | Interview Evidence | Goal Model Reference | Code / Implementation | V3 Status | Change request |
|---|---|---|---|---|---|
| FR-029 A high-risk wait that reaches 60 min without advice: one urgent reminder to Dr. Nguyen ("Harold has been waiting since HH:MM"), her existing entry marked "Overdue since HH:MM" and moved to the top, one more check-in for Rachel if she is the safety contact, and "who was told" on Harold's card | A4-CR-2; T1:44; F2:22, F2:34; T2:45 | G-45, G-20, G-19, G-42 | `waits.ts` `waitStart`, `escalateWaits`; `clock.ts` `tick`, `nextEvent`; `views.ts` `whoWasTold`, `nguyenView` `openFlags`; `AdvicePanel.tsx`; `MedicationCard.tsx` | Fully (AC-1–AC-4 met at target, first seen at + 60 in every run) | Added by A4-CR-2 |
| FR-030 The escalation never releases a held dose or gives dosing advice; advice, or "I already took it" after "Ask Dr. Nguyen", ends the wait and removes the marker and lines; nothing sent is withdrawn | A4-CR-2; T1:44 | G-20, G-18, G-45 | `waits.ts` `isOverdue`; `views.ts` | Fully (boundaries B1–B4 hold) | Added by A4-CR-2 |
| FR-015 *(revised)* After "Ask Dr. Nguyen" the card keeps "I took it", which opens the late-dose check again | T3:55; T1:44; F2:26, F2:34 | G-8, G-22, G-19, G-20 | `views.ts` `confirmTarget`; `advice.ts` `respondToLateCheck` | Fully | Revised by A4-CR-2 |
| FR-021 *(revised)* One check-in per high-risk flag, plus one more when its wait reaches the limit; never any medication details | T2:45; T3:33; A4-CR-2 | G-42, G-24, G-45 | `alerts.ts` `routeFlag`; `waits.ts` `escalateWaits`; `consent.ts` `rachelView` | Fully (AC-3, B5) | Revised by A4-CR-2 |
| FR-024 *(revised)* One entry per open flag; overdue entries first, longest wait first | F2:22, F2:34 | G-19, G-18 | `views.ts` `nguyenView` `openFlags` | Fully (AC-2: never a second entry) | Revised by A4-CR-2 |
| FR-028 *(revised)* Only the waiting message, plus the FR-029 lines once overdue; after "Ask Dr. Nguyen" then "I already took it", only the status | F2:26; T1:44 | G-20, G-19 | `views.ts` `waitingMessage`, `whoWasTold` | Fully (fixes the V2 card that kept "Please wait… before taking it." after "I already took it") | Revised by A4-CR-2 |
| FR-008 *(revised, V2)* After unsure, the next dose is held | T1:44; F2:22, F2:34 | G-43, G-20 | `doses.ts` `resolveDuplicateChoice`; `advice.ts` `heldDose` | Partially: if Harold confirms a dose late and later answers "I'm not sure" in the duplicate prompt, the next dose is not held and a missed alert fires. Found during A4 regression checks; present since V2 and not caused by A4-CR-2 ([reproduction](a4/evidence-accumulated/regression/v2bug-output.txt), also reproduced on V3) | V2 revision; defect found in A4 |
| FR-027 Advice resolves the flag and lifts the hold | T1:44; F2:22 | G-18 | `advice.ts` `giveAdvice` | Partially: "Please call me" still lifts the hold before any call. The "no answer" case is now covered by FR-029 | V2 revision; open question answered by A4-CR-2 |

**Summary:** V2: 26 Fully / 1 Partially (27 requirements) → V3: 27 Fully / 2 Partially / 0 Not
satisfied (29 requirements). FR-029 and FR-030 are new and Fully. FR-008 moves from Fully to
Partially because of the V2 defect found during A4; FR-027 stays Partially.

**V3 checks:** 82 domain tests pass (58 from V2, none edited, plus 24 for US7). All 26 requirements
that V2 marked Fully were re-verified on V3; none regressed ([`a4/evidence-living.md`](a4/evidence-living.md) §2).
