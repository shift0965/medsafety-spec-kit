# Implementation Plan: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Branch**: `a4-accumulated-aden` (spec folder `002-advice-wait-escalation`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-advice-wait-escalation/spec.md`, building on the V2
design in `specs/001-dose-safety-alerts/` (plan, research R1–R14, data model, contracts).

## Summary

A4-CR-2 (Rachel): when Harold waits too long for Dr. Nguyen's advice on a high-risk medication,
nobody is told that he is still waiting. QR-1 adds one **escalation** per high-risk wait, 60
minutes after the wait starts. In a single update it sends Dr. Nguyen one urgent reminder ("waiting
since HH:MM"), marks the flag's existing entry in "Flags awaiting advice" as overdue and moves it to
the top, sends Rachel one more "Please check in with Harold." when she is the safety contact, and
adds "Dr. Nguyen has been reminded." (plus the Rachel line) to the medication's card in Harold's
view. Escalation never changes dose state.

**Technical approach** (research R15–R21): keep the V2 stack and structure. The wait is **derived**
from the flag (like R11's hold): its start is the held dose's due time, or the moment of "Ask
Dr. Nguyen". The escalation is **stored** on the flag (`escalation` record) because it must happen
exactly once and must remember whether Rachel was messaged. A new `escalateWaits` step runs at the
end of `tick`, after the hold and missed-flag steps, so a single clock jump past the limit gives
exactly one escalation with times taken from the wait, not from the jump. Two new alert kinds,
`waitReminder` (Dr. Nguyen) and `waitCheckIn` (Rachel), reuse the V2 alert list, unread badges and
Rachel's check-in rendering. Queries gain `HaroldCard.escalationLines` and
`NguyenOpenFlag.overdueSince` with overdue-first ordering. Giving advice resolves the flag as in V2,
so the marker and Harold's lines disappear without new code in `giveAdvice`.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20 LTS for tooling (unchanged from V2)

**Primary Dependencies**: React 18, Vite 5; no UI or state libraries (unchanged)

**Storage**: In-memory app state persisted to browser `localStorage`. The storage key changes to
`medsafety-a4` because `Flag` gains a field, so a browser that ran V2 starts from the seed (R21)

**Testing**: Vitest unit tests for `frontend/src/domain/` (new file
`tests/domain/a4-wait-escalation.test.ts`, new invariants 14–18 in `helpers.ts`); manual
walkthrough of S1–S5 per [quickstart.md](./quickstart.md)

**Target Platform**: Modern desktop browsers for the evaluation; Harold's view sized for a tablet

**Project Type**: Static front-end web application (single page, no backend)

**Performance Goals**: Any clock move, including a jump of several hours, updates all three views
in the same update (QR-1 "in the same update")

**Constraints**: No backend, no real notifications, no real patient data (Constitution V). No
change to V2 wording for existing alerts and messages. New Harold text ≥ 18 pt (24 px), buttons
≥ 1.5 cm (64 px) (FR-006, B6). All times from the simulated clock

**Scale/Scope**: 1 patient, 3 roles, 4 mock medications. Two of them (Warfarin, Metoprolol) are
high-risk and can have a wait. Adds 2 alert kinds, 1 stored record on `Flag`, 2 query fields, and
small rendering changes in 2 components

No NEEDS CLARIFICATION items remain: the spec's definitions and the V2 code settle every technical
question. Remaining choices are recorded as decisions in [research.md](./research.md).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Pre-research | Post-design |
|---|---|---|---|
| I. Stakeholder Traceability | FR-029–FR-038 cite goals and evidence (A4-CR-2; T1:44; F2:22, F2:34; T3:33). New domain functions, query fields and tests are tagged with FR IDs ([contracts/domain-api.md](./contracts/domain-api.md)); UI elements map to FRs ([contracts/ui-views.md](./contracts/ui-views.md)); quickstart readings map to AC-1–AC-4 and B1–B7. G-45 is defined in this feature's spec (Change summary, FR-029–FR-038), which is the trace source for this change. The team updates `docs/goal-model.md` and `docs/traceability.md` outside this change, so no gate or task here depends on them | PASS | PASS |
| II. Sprint Scope Discipline | A4 builds one approved change request (A4-CR-2) and its new softgoal G-45. The constitution's scope list names V1 and V2 goals only, so G-45 is **not listed**. Recorded as a justified deviation in Complexity Tracking. The constitution is not amended in this change. Repeated or graduated escalation, automatic release and app-written advice are out of scope (spec) and not designed | PASS with justified deviation | PASS with justified deviation |
| III. Preserve Conflicts and Decisions | Spec's conflict table (A4-CR-2 vs. G-31, G-20, C2, A4-CR-1) carried into design: one escalation per wait (R17), no dose-state change (R19), `checkInOnly` for Rachel (R18), mark-and-move rather than a new entry (R20). The V2 open question "no answer from Dr. Nguyen" is answered by the change request, not by this plan; the new open question (what after the escalation) stays open | PASS | PASS |
| IV. Specification Before Implementation | Spec written first. The one edge case found in planning (flag raised after the held dose's due time) was added to the spec before this design used it (R16). Every FR has acceptance scenarios; quickstart exercises S1–S5. V2 preserved on `main` / `v2` deployment | PASS | PASS |
| V. Simple, Accessible, Mock-Data Prototype | Same static build and mock data; no new dependencies; new text uses the existing large-print tokens (24 px / 64 px) | PASS | PASS |
| Safety, Privacy and Consent Constraints | Harold and Dr. Nguyen alerts unchanged; Rachel gets only `checkInOnly`, only as safety contact (invariant 16); low-risk flags produce no wait (invariant 17); wording stays neutral, and Harold gets no new alert (R18) | PASS | PASS |
| Workflow and Quality Gates | Same repo layout; `docs/learning-log.md` untouched by agents; tasks include a quickstart run on the deployed build; the RTM is updated by the team outside this change | PASS | PASS |

**Gate result**: passes, with one justified deviation (Principle II) recorded in Complexity Tracking.
No gate depends on changes to the constitution, `docs/goal-model.md` or `docs/traceability.md`.

## Project Structure

### Documentation (this feature)

```text
specs/002-advice-wait-escalation/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0: R15–R21 (continues 001's R1–R14)
├── data-model.md        # Phase 1: changes to Flag and Alert, derived Wait, state of a wait
├── quickstart.md        # Phase 1: S1–S5 walkthrough with expected readings
├── contracts/
│   ├── domain-api.md    # New/changed domain functions, queries and invariants 14–18
│   └── ui-views.md      # Changes to the three role views and the demo bar
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code (repository root)

Only the files this feature touches are listed. Everything else stays as in the V2 plan.

```text
frontend/
├── src/
│   ├── domain/
│   │   ├── types.ts            # Flag.escalation, Alert.kind += waitReminder | waitCheckIn, WAIT_LIMIT_MINUTES
│   │   ├── waits.ts            # NEW: waitStart, waitLimit, escalateWaits (FR-029–FR-033, FR-037, FR-038)
│   │   ├── clock.ts            # tick calls escalateWaits last; nextEvent includes wait limits
│   │   ├── views.ts            # HaroldCard.escalationLines, NguyenOpenFlag.overdueSince + ordering,
│   │   │                       # alertText for waitReminder (FR-031, FR-032, FR-034)
│   │   └── flags.ts            # raiseFlag initialises escalation: null
│   ├── state/
│   │   └── store.tsx           # STORAGE_KEY "medsafety-a4" (R21)
│   ├── components/
│   │   ├── MedicationCard.tsx  # renders escalationLines under the waiting message (FR-034)
│   │   └── AdvicePanel.tsx     # renders "Overdue since HH:MM" on the entry (FR-032)
│   └── styles/
│       └── app.css             # .med-card__escalation, .advice-panel__overdue
└── tests/
    └── domain/
        ├── helpers.ts          # invariants 14–18 added (no existing assertion edited)
        └── a4-wait-escalation.test.ts   # NEW: S1–S5 as unit tests, edge cases
```

`docs/goal-model.md`, `docs/traceability.md` and `.specify/memory/constitution.md` are not changed by
this feature (the team handles the goal model and traceability matrix separately).

`RachelView.tsx`, `AlertList.tsx`, `consent.ts`, `advice.ts` and `doses.ts` need no change: Rachel's
new message is an ordinary `checkInOnly` alert, and V2's `giveAdvice` already resolves the flag,
which ends the wait.

**Structure Decision**: Same single static front-end project in `frontend/`. The new wait rules go
in their own module, `src/domain/waits.ts`, so FR-029–FR-038 trace to one file and V2 modules
change only where they call or render it.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Principle II: G-45 is not in the constitution's V1/V2 scope list | A4 is a course-mandated change request (A4-CR-2) whose refinement introduces softgoal G-45. QR-1 cannot be built without it | Leaving the requirement unbuilt defeats the assignment step. Re-labelling the work as an existing goal (e.g. G-20) would hide the change of intent that A4-CR-2 is classified as. The deviation stands for this change: G-45 is defined in `specs/002-advice-wait-escalation/spec.md`, and the constitution is not amended |
