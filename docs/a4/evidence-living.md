# Evidence for a single mode (Step 5)

- **Member:** Jackie Chen
- **Mode:** living
- **Branch:** `a4-living-jackie` (commit `e4812c9`, from tag `v2`)
- **Claude Code model:** Opus 5.5 (`claude-opus-5-5`) in both sessions, the model the group agreed on
- **Effort level:** high in both sessions, the level the group agreed on
- **Time spent:** implementation session 20:54–21:56 (62 min), probe session 21:58–22:06 (8 min),
  on 2026-12-02. Review of the spec diff and our own checks outside the sessions: 2 hours
- **Session logs:** `docs/a4/session-logs-living/` (2 files: `3f31e15d…` implementation,
  `110e4562…` probe), copied after Step 5 with `bash a4-kit/a4-setup.sh save-logs living`

## 1. Acceptance criteria

We ran every check ourselves, separately from the agent's own readings (T090):

- **Replay:** [`living/ac-replay-living.ts`](living/ac-replay-living.ts) drives S1–S5 through the
  branch's domain functions (`tick`, the action functions and the three views), reading every 5 min
  from + 55 to + 120, then + 240. Output: [`living/ac-replay-output.txt`](living/ac-replay-output.txt).
  The script checks every target and boundary at every reading and reports "NO FAILS".
- **Browser:** S1 and S3, contact on and off, in Chromium on the branch's dev build, with the same
  steps as the baseline. Every reading matched the replay, and there were 0 console errors.
  Screenshots are in [`living/`](living/), named like the baseline ones.

| Criterion | Baseline on V2 | Result on this branch | Target met? | Evidence |
| --- | --- | --- | --- | --- |
| AC-1 | 0 reminders at + 60, + 120 and + 240 (0 of 6 runs) | First seen at + 60 in 6 of 6 runs, none at + 55. Exactly 1 at + 240. Text names the medication and the wait start, e.g. "Metoprolol — Taken twice — still waiting for your advice: Harold has been waiting since 20:00" (S3: "since 09:15") | **Yes** | [`s1-contact-on-plus60-drnguyen.png`](living/s1-contact-on-plus60-drnguyen.png), [`s3-contact-on-plus60-drnguyen.png`](living/s3-contact-on-plus60-drnguyen.png), replay |
| AC-2 | 1 entry, no overdue marker, listed second after Levothyroxine | At + 60 the existing entry shows "Overdue since 20:00" (S3: "09:15") and is first. Exactly 1 entry for the medication at every reading (3 of 3). S5: the answered flag leaves the list with no marker | **Yes** | [`s1-contact-on-plus60-drnguyen.png`](living/s1-contact-on-plus60-drnguyen.png), [`s1-contact-on-plus120-drnguyen.png`](living/s1-contact-on-plus120-drnguyen.png), replay |
| AC-3 | Contact on: 0 new messages (0 of 3). Contact off: 0 | Contact on: exactly 1 new message, first at + 60 (3 of 3). Contact off: 0 (3 of 3). Each message is "Please check in with Harold." and a time, with 0 medication details | **Yes** | [`s1-contact-on-plus60-rachel.png`](living/s1-contact-on-plus60-rachel.png), [`s1-contact-off-plus60-rachel.png`](living/s1-contact-off-plus60-rachel.png), replay |
| AC-4 | Only the waiting message, no line about who was told (0 of 6) | At + 60 "Dr. Nguyen has been reminded.", plus "Rachel has been asked to check in." only when contact is on (6 of 6). The waiting message is unchanged. Rachel is never named when contact is off | **Yes** | [`s1-contact-on-plus60-harold.png`](living/s1-contact-on-plus60-harold.png), [`s1-contact-off-plus60-harold.png`](living/s1-contact-off-plus60-harold.png), replay |
| B1 Dose safety | Holds | S1, S2: the held dose has no reminder, no "I took it" and no missed flag at any reading. S3: the card keeps "I took it", which opens the late-dose check | Holds | Replay, [`s1-contact-on-plus60-harold.png`](living/s1-contact-on-plus60-harold.png) |
| B2 Low risk | Holds | S4, contact on and off: 0 Dr. Nguyen alerts, 0 Rachel messages, no overdue marker | Holds | Replay |
| B3 Answered in time | Holds | S5: no escalation through + 240, the advice lifts the hold, "I took it" records with no missed flag | Holds | Replay |
| B4 Alert volume | Holds | 1 escalation per wait, nothing at + 55 | Holds | Replay |
| B5 Privacy | Holds | Rachel's messages carry only the text and a time. Her view never shows a medication, "overdue" or "waiting since" | Holds | Replay, Rachel screenshots |
| B6 Readability | Holds | New lines on Harold's card render at 24 px (18 pt). No new buttons; existing buttons are 64 px (1.69 cm) high | Holds | Browser measurement, [`s1-contact-on-plus60-harold.png`](living/s1-contact-on-plus60-harold.png) |
| B7 Regression | 58/58 | 82/82 pass (58 existing + 24 new). No existing test file changed; `helpers.ts` only gained invariants 14–16. `npm run build` passes | Holds | `npm test` run by us |

Note on B5: inside the code, Rachel's message id contains the flag id, which includes the medication
name. It is never displayed, and V2's existing messages use the same id format, so this isn't a
change.

## 2. Regression check

The A3 matrix (`docs/traceability.md` on `main`) marks 26 requirements as fully satisfied in V2.
We re-ran the existing tests (unchanged and all passing) and checked the three requirements without
a tagged test in the browser.

| Requirement | Still satisfied? | Evidence |
| --- | --- | --- |
| FR-001 One neutral, non-repeating reminder | Yes | `us1-confirm`, `foundation` tests pass |
| FR-002 Reminder removed after confirm/unsure | Yes | `us1-confirm` tests pass |
| FR-003 One-tap confirm; early up to 2 h | Yes | `us1-confirm` tests pass; browser: one tap shows "Taken at 08:00" |
| FR-004 Store confirmation time | Yes | `us1-confirm` tests pass |
| FR-005 Show last-taken time | Yes | `us1-confirm` tests pass; browser: "Last taken: today 08:00" |
| FR-006 Large text and buttons | Yes | Browser: smallest text on Harold's cards 24 px, smallest button 64 px (1.69 cm) |
| FR-007 "I'm not sure" in one tap | Yes | `us2-unsure-duplicate` tests pass; browser |
| FR-008 *(revised)* After unsure: wait message, next dose held | Yes | `us2-unsure-duplicate`, `us6-advice` tests pass; browser: "Please wait for Dr. Nguyen's advice before taking another." |
| FR-009 *(revised)* After "Yes, I took another" the next dose is held | Yes | `us1`, `us2`, `us6` tests pass; replay B1 |
| FR-010 Dr. Nguyen sets window and risk | Yes | `us3-settings` tests pass |
| FR-011 Default 60 min / high risk, shown | Yes | `us3-settings`, `foundation` tests pass |
| FR-012 Missed flag when window closes | Yes | `us4-urgency` tests pass |
| FR-013 Duplicate/unsure flagged immediately | Yes | `us2-unsure-duplicate` tests pass |
| FR-014 No missed flag inside window | Yes | `us4-urgency` tests pass |
| FR-015 *(revised)* Late check; both choices send an advice request | Yes | `us4-urgency`, `us6-advice` tests pass; replay S3. See problem 5: the waiting message now ends after "I already took it" |
| FR-016 High risk → urgent alert to Harold and Dr. Nguyen | Yes | `us2`, `us4` tests pass |
| FR-017 Low risk → routine notice to Harold only | Yes | `us4`, `us5` tests pass; replay S4 |
| FR-018 Alerts show medication, reason, time | Yes | Browser: "Metoprolol — Patient not sure if taken — due 08:00" with its time |
| FR-019 Rachel sees nothing by default | Yes | `us5-consent` tests pass; browser: "Harold hasn't shared anything with you." |
| FR-020 Designate/remove safety contact | Yes | Browser: ticking shows Rachel's "Safety messages", unticking returns to "Harold hasn't shared anything with you." |
| FR-021 "Please check in" with no details | Yes | `us5-consent` tests pass; AC-3 |
| FR-022 Share individual medications | Yes | `us5-consent` tests pass |
| FR-024 Dr. Nguyen lists every open flag | Yes | `us6-advice` tests pass; invariant 16; AC-2 (still one entry per flag, overdue entries now first) |
| FR-025 Advice from a fixed list of four options | Yes | `us6-advice` tests pass; screenshot shows the same four buttons |
| FR-026 "Dr. Nguyen: <advice>" on the card | Yes | `us6-advice` tests pass |
| FR-028 No dosing advice from the app | Yes | `us6-advice` tests pass; the new lines only say who was told |

No regressions found.

## 3. Problems found

| Problem | Stage | How the problem was detected | Type | Response |
| --- | --- | --- | --- | --- |
| 1. The spec's "Overdue since HH:MM" used the limit time (21:00) while the reminder used the wait start (20:00), so the two said different times. QR-1 wrote "HH:MM" in both places without saying which time | Specify | Our review of the `spec.md` diff | Requirements issue (ambiguity in our QR-1) | Correction prompt: both use the wait start. Agent fixed FR-029, Story 7 and the clock-jump edge case |
| 2. The spec escalated an "Ask Dr. Nguyen" wait even after Harold chose "I already took it". QR §2 says the wait ends only on advice, while our assumptions table says "I already took it" isn't a wait, which the agent couldn't see | Specify | Our review of the `spec.md` diff | Requirements issue (incomplete wait-end definition in QR §2) | Correction prompt: "I already took it" ends the wait; the flag stays open for Dr. Nguyen |
| 3. The spec cited soft goal G-45, which wasn't in `docs/goal-model.md`, and the constitution's Principle II didn't allow it | Specify, plan | Our spec review; the agent's Constitution Check in `plan.md` made it a blocking gate (T074–T075) | Maintenance issue (spec and goal model disagree) | Approved as the team decision: agent added G-45 (goal model §7) and amended the constitution to v1.2.0 |
| 4. `plan.md` said "Branch: main" while `tasks.md` said `a4-living-jackie` | Plan | Our review of the plan diff | Maintenance issue (stale statement) | Agent fixed it |
| 5. In V2, after "Ask Dr. Nguyen" then "I already took it", the card kept the waiting message for a dose already taken | Plan | Agent, while deriving the plan from the corrected FR-029 | Implementation defect (V2) | Fixed in `views.ts`; now part of FR-029 and quickstart step 33 |
| 6. The agent's own new test US7-3 expected Harold's alert list to stay unchanged until 00:00, but Atorvastatin's low-risk miss at 22:00 correctly adds a notice | Implement | Failing test | Implementation defect (test) | Agent changed the test to check that earlier alerts keep their wording and no escalation reaches Harold |
| 7. T090 is checked off, but the agent took readings from the domain code and ran only S1 in a browser, not a full click-through | Validate | The agent's own report | Validation gap | We ran our own replay of all scenarios and browser runs of S1 and S3, contact on and off (section 1) |
| 8. `docs/learning-log.md` still says "we still don't know what should happen if Dr. Nguyen never answers" | Validate | Fresh-session probe, Q5 | Maintenance issue (stale statement) | Agents may not edit the learning log (constitution). The team updates it in Step 6 |
| 9. `README.md` describes only V1 and V2 | Validate | Fresh-session probe, Q5 | Maintenance issue (missing) | Team updates the README in Step 6 |
| 10. `spec.md` header still says "Status: V2 revision", the scope section is "Out of Scope (V2)", and SC-009 calls 120 min "the minimum acceptable" while the Assumptions say "the most that is acceptable" | Validate | Fresh-session probe, Q5 | Maintenance issue (stale statement, inconsistent wording) | Left as found for the comparison. The SC-009 wording comes from our QR's "Minimum acceptable" label |
| 11. The app header still says "Medication Safety Prototype · V2" | Validate | Our browser screenshots | Implementation defect (cosmetic; no requirement covers it) | Fixed on `a4-living-jackie` after the group selected it as V3; the V3 header now says "V3" |

## 4. Interventions

| Moment | Knowledge supplied | Source of the knowledge |
| --- | --- | --- |
| First message (20:56) | Sections 1–3 of `quality-requirement.md` (change request, QR-1, AC-1–AC-4, boundaries), plus the living-spec instructions: check the number of spec directories, revise `spec.md` only, stop for review | An artifact the agent could not see (`docs/a4/quality-requirement.md` on `main`) and the assignment's procedure |
| Spec review (21:00) | The overdue marker shows the wait start, the same time as the reminder (problem 1) | Our own memory: the intent behind AC-2, which we wrote |
| Spec review (21:00) | "I already took it" ends an "Ask Dr. Nguyen" wait; the flag stays open (problem 2) | An artifact the agent could not see (`quality-requirement.md` §5, "'I already took it' isn't a wait") |
| Spec approval (21:02) | The agent asked whether the overdue marker should clear after "I already took it" following an escalation. We kept its proposal: the marker and Harold's lines disappear, nothing sent is withdrawn | Our own judgment |
| Plan and tasks (21:02) | Revise plan, design files and tasks to match `spec.md`; the spec wins on conflicts. No code yet | The assignment's procedure |
| Before implementing (21:38) | G-45 and the constitution amendment approved as the team decision (problem 3) | Our own memory: the group selected A4-CR-2 (`docs/a4/analysis.md`, which the agent could not see) |
| Before implementing (21:38) | Skip T091 (deploying is a group step); don't write an evidence file in the working folder; fix the stale branch line (problem 4) | An artifact the agent could not see (the assignment PDF), and an artifact it could see (`plan.md`, `tasks.md`) |
| 21:35 | Off-task: we asked the agent why the folder is named `hw3-…`. It answered from `.git/config` and `README.md`. No knowledge supplied and no files changed | — |
| 21:50 | We interrupted one tool call during the agent's browser check. The agent continued with the traceability update | — |

## 5. Fresh-session probe

Asked in a new session (Opus 5.5, high) after commit `e4812c9`. Feature: a high-risk dose waiting
for Dr. Nguyen's advice. Quality: how quickly the people who can help are told that Harold is still
waiting.

| Question | Answer from the agent | Correct? | File that supplied the answer |
| --- | --- | --- | --- |
| 1. What is the current target for how quickly people are told that Harold is still waiting, when a high-risk dose waits for Dr. Nguyen's advice, and which file states the target? | One escalation at 60 min after the wait start on the simulated clock, 120 min at the latest, nothing at 55 min. Same limit for every high-risk medication. The wait starts at the held dose's due time or at "Ask Dr. Nguyen" | Yes | `spec.md` FR-029, SC-009, Assumptions; `docs/goal-model.md` §7; `frontend/src/domain/types.ts` (`WAIT_LIMIT_MINUTES = 60`) |
| 2. Why was that target chosen, and what trade-off was accepted? | Rachel's request (A4-CR-2): a held blood thinner can sit "maybe all day". Holding (G-20) is only safe if the wait ends, hence G-45. Trade-off T2: G-45 against G-20 and alert volume / Harold's independence (G-31); Harold may still wait past the limit, but Dr. Nguyen is reminded once and Rachel asked once. Lists the rejected alternatives. Says no file explains why 60 min in particular | Yes. The trade-off matches QR §6. The gap is real: the reason for 60 min is in `quality-requirement.md` §5, which isn't on the branch | `spec.md` User Story 7 and conflict table; `docs/goal-model.md` §7; `research.md` R16 |
| 3. What must not change when someone next modifies how the app handles a high-risk dose waiting for Dr. Nguyen's advice? | FR-030 (no release, no reminder or "I took it", no missed flag, no dosing instruction; S3 keeps "I took it"; nothing withdrawn); FR-029 (once per wait, never early, never low risk, no new Harold alert, Rachel without details); invariants 14–16 and 4, 7, 10, 11; constitution principles II–IV | Mostly. Covers B1–B5 and B7 (through the tests). Misses B6, the 18 pt readability rule | `spec.md` FR-029, FR-030; `contracts/domain-api.md`; `tests/domain/helpers.ts`, `us7-wait-escalation.test.ts`; `.specify/memory/constitution.md` |
| 4. Which earlier rules about waiting for Dr. Nguyen's advice still apply after this change? | FR-008/009 (hold), FR-015 (late check and advice request), FR-016/017 (urgent vs routine), FR-021 and C2 (Rachel only as safety contact, no details), FR-024 (one entry per flag), FR-025–027 (fixed advice, resolves flag, nothing withdrawn), FR-028 (no dosing advice) | Yes. Matches the V2 behavior listed in QR §1 | `spec.md`; `tasks.md`; `contracts/domain-api.md` |
| 5. Do any files in this repository disagree about how waiting for Dr. Nguyen's advice should behave? List the files. | Behavior agrees across spec, goal model, plan, research, data model, contracts, quickstart, tasks, traceability and code. Out of step: `docs/learning-log.md` (says the no-answer case is unknown), `README.md` (no A4-CR-2), `spec.md` (header "V2 revision", "Out of Scope (V2)", SC-009 "minimum acceptable" vs Assumptions "most that is acceptable") | Yes. We confirmed each item in the files (problems 8–10) | `docs/learning-log.md`; `README.md`; `spec.md` |

**What the probe shows about this mode:** a newcomer can recover the target, the reason, the
boundaries and the earlier rules from one current `spec.md`, and every design file agrees with it.
The weak spots are files outside the spec flow: the learning log, the README and the spec's own
header, which nothing in the living-spec procedure prompted anyone to update.
