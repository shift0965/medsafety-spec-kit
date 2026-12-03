# Evidence: accumulated mode (Aden)

- **Branch:** `a4-accumulated-aden` (from `v2`). Commits: `a18e945` spec, `a0f12bf` plan, `317bfb1` tasks, `79518da` code
- **Model / effort:** Opus 5.5 (`claude-opus-5-5`), effort high, in every session: `84a4e43b`, `96a390a7` and the probe `eb94c842`, as the logs show. In the probe I didn't re-run `/model` or `/effort`; it used my saved defaults (Opus, high), and its log rectords effort "high" on every reply
- **Time spent:** 64 min of agent work (session `96a390a7`, 21:17–22:21). A first attempt (`84a4e43b`, 20:45–21:13) was thrown away because the agent edited `specs/001`. Its log is kept, but its time isn't counted
- **Session logs:** `docs/a4/session-logs-accumulated/`

## 1. Acceptance criteria

**How measured:** a Playwright script ([`run-scenarios.mjs`](evidence-accumulated/run-scenarios.mjs))
clicked through S1–S5 in the real app at commit `79518da`, in Chrome. It followed the §3 steps
exactly, ran each scenario with contact on and off (10 runs), and took every reading from + 55 to
+ 240. Raw data: [`readings.json`](evidence-accumulated/readings.json). Screenshots use the baseline's names.

| Criterion | V2 baseline | This branch | Met? | Evidence |
| --- | --- | --- | --- | --- |
| AC-1 Dr. Nguyen reminded | 0 reminders | 6/6 runs: none at + 55, first at + 60, exactly 1 at + 240. Names the medication and wait start ("…on Metoprolol — waiting since 20:00") | Target | [`s1-contact-on-plus60-drnguyen.png`](evidence-accumulated/s1-contact-on-plus60-drnguyen.png) |
| AC-2 Entry marked overdue | No marker, entry second | 3/3 runs: from + 60, "Overdue since 21:00" (S3: 10:15), first in list, never duplicated. S5: answered flag leaves the list, no marker | Target | [+ 55](evidence-accumulated/s1-contact-on-plus55-drnguyen.png) vs. [+ 60](evidence-accumulated/s1-contact-on-plus60-drnguyen.png) |
| AC-3 Rachel asked again | 0 new messages | Contact on: 1 → 2 messages at + 60, stays 2 (3/3). Contact off: 0 (3/3). No medication details | Target | [`s2-contact-on-plus60-rachel.png`](evidence-accumulated/s2-contact-on-plus60-rachel.png) |
| AC-4 Harold's card | No line | 6/6 runs: from + 60, "Dr. Nguyen has been reminded." (+ "Rachel has been asked to check in." when contact is on). Waiting message unchanged | Target | [`s3-contact-on-plus60-harold.png`](evidence-accumulated/s3-contact-on-plus60-harold.png) |
| B1 Dose safety | Holds | Held dose: no reminder, button or missed flag at any reading. S3 keeps "I took it" | Holds | [`s1-contact-on-plus240-harold.png`](evidence-accumulated/s1-contact-on-plus240-harold.png) |
| B2 Low risk | Holds | S4: no alerts, messages or markers | Holds | [`s4-contact-on-plus120-drnguyen.png`](evidence-accumulated/s4-contact-on-plus120-drnguyen.png) |
| B3 Answered in time | Holds | S5: no escalation. Same result as S5 on the deployed V2 | Holds | [`s5-contact-on-plus60-harold.png`](evidence-accumulated/s5-contact-on-plus60-harold.png) |
| B4 Alert volume | Holds | 1 escalation per wait, none before + 60 | Holds | `readings.json` |
| B5 Privacy | Holds | Rachel sees only "Please check in with Harold." | Holds | Rachel screenshots |
| B6 Readability | Holds | New lines 24 px (18 pt); no new buttons | Holds | `readings.json` |
| B7 Tests | 58/58 | `npm test`: 108/108 (58 V2 + 50 new). No existing assertion edited; `helpers.ts` adds invariants 14–18 | Holds | Terminal output, 22:20 |

## 2. Regression check

All 26 requirements the A3 matrix marks "Fully" were re-checked with a second script
([`regression.mjs`](evidence-accumulated/regression/regression.mjs), 43 checks), run on both the
deployed V2 and this branch. **Both pass 43/43 with identical results: no regressions.**
Results: [`results-v2.json`](evidence-accumulated/regression/results-v2.json),
[`results-branch.json`](evidence-accumulated/regression/results-branch.json).

| Requirement | OK? | What was checked |
| --- | --- | --- |
| FR-001 One neutral reminder | Yes | One "Time for your Levothyroxine", no repeat or alert 07:00–07:20 |
| FR-002 Reminder removed | Yes | Gone after "I'm not sure" and after "I took it" |
| FR-003 One-tap confirm, ≤ 2 h early | Yes | 06:45: Warfarin confirmable in one tap; Atorvastatin (20:00) not |
| FR-004 Time stored | Yes | "Taken at 06:45" on the card and in Dr. Nguyen's log |
| FR-005 Last taken shown | Yes | "Last taken: today 06:45" |
| FR-006 Large text and buttons | Yes | Text ≥ 24 px, buttons 1.69 cm |
| FR-007 "I'm not sure" in one tap | Yes | Recorded, no dialog |
| FR-008 Unsure → wait, hold, advice | Yes* | Waiting message, next dose held, advice lifts it. *See problem 1 |
| FR-009 Duplicate prompt → hold | Yes | Three choices; next dose held, no missed flag |
| FR-010 Window and risk settings | Yes | Changes kept; 300 rejected. "Saved" message never shows (same in V2) |
| FR-011 Defaults shown | Yes | Metoprolol: "default (60 min, high)" |
| FR-012 Missed flag at window close | Yes | Warfarin flagged at 09:00 |
| FR-013 Duplicate/unsure flagged at once | Yes | Alerts at 08:05 and 08:10 |
| FR-014 No flag inside window | Yes | Nothing at 08:55 |
| FR-015 Late-dose check | Yes | Exact wording; both choices send one urgent request |
| FR-016 High risk → urgent to both | Yes | Urgent for Harold and Dr. Nguyen |
| FR-017 Low risk → Harold only | Yes | Routine notice; nothing to Dr. Nguyen or Rachel |
| FR-018 Alert content | Yes | Medication, reason and time shown |
| FR-019 Rachel sees nothing by default | Yes | "Harold hasn't shared anything with you." |
| FR-020 Safety contact on/off | Yes | Rachel's section appears and disappears |
| FR-021 Check-in without details | Yes | Only "Please check in with Harold." |
| FR-022 Share one medication | Yes | Rachel sees only Warfarin |
| FR-024 All open flags listed | Yes | Low-risk flag listed without an alert |
| FR-025 Four advice options | Yes | Exactly four |
| FR-026 Advice shown until OK | Yes | On card and as notice; gone after OK |
| FR-028 No dosing advice from the app | Yes | Held card shows only the waiting message |

## 3. Problems found

| Problem | Stage | How found | Type | Response |
| --- | --- | --- | --- | --- |
| 1. If Harold confirms a dose late, then later picks "I'm not sure" in the duplicate prompt, the next dose isn't held and a missed flag fires (breaks FR-008) | Validate | Agent mentioned it in `tasks.md`; I reproduced it ([output](evidence-accumulated/regression/v2bug-output.txt)) | Implementation defect, already in V2 | Not fixed (out of scope) |
| 2. First attempt edited `specs/001` instead of creating a new spec folder | Specify | My review of `git diff` | Maintenance issue: the "frozen spec" rule wasn't in any file the agent could read | Reset and restarted |
| 3. `specs/001` and the goal model still list "what if Dr. Nguyen doesn't answer?" as open, though spec 002 answers it | Specify | Agent's follow-up list | Maintenance issue (stale) | Left: earlier specs stay frozen |
| 4. Constitution only allows V1/V2 goals, so G-45 is out of scope on paper | Plan | `plan.md` Constitution Check | Maintenance issue (conflict) | Logged as a justified deviation; not amended |
| 5. G-45 and FR-029–FR-038 missing from the goal model and traceability matrix | Plan | Agent's follow-up list | Maintenance issue (missing link) | Left for Step 6 |
| 6. App header still says "V2" | Validate | Screenshots | Maintenance issue (stale) | Not fixed |
| 7. Agent added a rule the QR didn't cover: a flag raised after the dose is due starts the wait at flag time | Plan | `plan.md`, spec 002 edge case | Requirements issue | Accepted |
| 8. Nothing in the repo says why the limit is 60 min. Spec 002 even calls the matching 60-min medication windows "a coincidence", while our reason (QR §5) is that 60 min matches the high-risk missed-dose window (FR-011) | Specify | Probe question 2 | Maintenance issue (missing, and wrong, rationale) | Not fixed. The reason lives only in `docs/a4/quality-requirement.md`, which the agent never saw |

## 4. Interventions

| When | What I told the agent | Source |
| --- | --- | --- |
| ~21:13 | Stopped the first attempt and reset the folder after it edited `specs/001` | Assignment rules (not visible to the agent) |
| 21:19 | The accumulated-mode procedure: create `specs/002` with Spec Kit, state only what changes, refer to 001 by ID, don't touch `specs/001`. An unrelated helper-session paste went in by mistake | Assignment rules (not visible) and my memory of the first attempt |
| 21:38 | `/speckit-specify` with sections 1–3 | Group plan |
| 21:58 | Keep the constitution deviation in `plan.md`; don't edit the constitution, goal model or traceability matrix | My own judgment |
| — | `/speckit-plan`, `/speckit-tasks`, `/speckit-implement` with no extra text. I made the commits myself, except `a0f12bf` | — |

**Agent questions:** one (21:58, how to handle the constitution).
**Agent decisions I accepted:** "overdue since" = wait start + 60; the oldest overdue entry goes
first; Harold gets no new alert; re-asking doesn't restart a wait; the safety-contact setting is
read at escalation time.

## 5. Fresh-session probe

Session `eb94c842` (23:05–23:11), new session in the working folder at `79518da`, five questions
and nothing else. Feature: escalation of a high-risk wait for advice. Quality: timeliness of advice.

| Question | Answer from the agent | Correct? | File that supplied the answer |
| --- | --- | --- | --- |
| 1. Target for timeliness of advice, and which file states it? | 60 min after the wait starts, minimum acceptable 120 min, never before 60. Also explains both ways a wait starts | Yes | `specs/002…/spec.md` (Definitions, FR-030, SC-001–004); also `types.ts` `WAIT_LIMIT_MINUTES` |
| 2. Why that target, and what trade-off? | Says the repo doesn't explain why 60. Calls the 60-min windows "a coincidence". Lists design choices (one escalation, no auto-release, Rachel gets no details, no new list entry) and that Harold can still wait indefinitely | Partly. Right that dose safety wasn't traded and Harold may wait past the limit. Missing our reason for 60 (matches the FR-011 missed-dose window) and that G-31 (a quiet app) gave ground, as QR §5–6 state | `spec.md` Assumptions and conflict table |
| 3. What must not change? | Dose state never released, one escalation, times from the wait, low risk untouched, advice ends the wait, Rachel check-in only, no new Harold alert, no new list entry, V2 tests pass | Yes (matches B1–B7) | `spec.md` FR-035–038; `tests/domain/helpers.ts` invariants 14–18 |
| 4. Earlier rules that still apply? | All V2 requirements (FR-001–022, FR-024–028), especially holds, Ask Dr. Nguyen, low-risk, consent, advice ending a wait, no dosing advice, large print; constitution safety constraints | Yes | `spec.md` "Builds on"; `specs/001…/spec.md`; constitution |
| 5. Files that disagree? | `docs/goal-model.md` §6, `specs/001` spec and plan, `docs/traceability.md` (still list "no answer" as open, no G-45 or FR-029–038), the constitution (G-45 out of scope), `docs/learning-log.md` | Yes. Finds problems 3, 4 and 5 | Those files, plus `specs/002…/checklists/requirements.md` |

**Result:** 4 of 5 correct, 1 partly. A newcomer can recover *what* the system must do and what must
not change from spec 002 alone. *Why* 60 minutes, and which goal gave ground, didn't survive,
because that reasoning stayed in the group's `docs/a4` analysis. The probe also found every
outdated file this mode leaves behind.

