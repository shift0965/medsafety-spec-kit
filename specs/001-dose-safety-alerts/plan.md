# Implementation Plan: Dose Confirmation and Risk-Based Missed/Duplicate-Dose Alerts

**Branch**: `a4-living-jackie` (spec folder `001-dose-safety-alerts`) | **Date**: 2026-11-14, V2 revision 2026-11-15, wait escalation (A4-CR-2) 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-dose-safety-alerts/spec.md`

## Summary

Build Prototype V1 of the remind → confirm → record → flag → alert safety loop for Harold
(G-4, G-7, G-8, G-17, G-43, G-38, G-22, G-24, G-25, G-34, G-33, G-42, G-36). It is a static
single-page web app with three role views (Harold, Rachel, Dr. Nguyen), mock seed data and a
simulated clock. All safety rules (window-based missed flags with settings snapshotted when a
dose becomes due, immediate duplicate/unsure flags, the 2-hour early-dose limit and 6-hour
repeat check, confirming after "unsure", urgency-based routing, and Rachel's consent tiers) live in pure, unit-tested domain functions,
each tagged with its FR ID so that `docs/traceability.md` can point to them.

**V2** (spec "V2 changes"; goal model §6) adds G-18, G-19 and G-20 on the same stack and structure:
Dr. Nguyen sees every open flag and answers it from a fixed advice list (FR-024, FR-025), Harold
sees the advice (FR-026), the flag is resolved (FR-027), and the app gives no dosing advice of its
own (FR-028). An open duplicate or unsure flag puts the medication on hold, so its next dose gets
no reminder or missed flag until advice arrives (FR-008, FR-009). A late high-risk dose sends
Dr. Nguyen an advice request (FR-015). The new rules live in one new domain module, `advice.ts`
(research R11–R14).

**Waiting too long for advice** (User Story 7, FR-029, FR-030; G-45; change request A4-CR-2) adds,
on the same stack: when a high-risk wait (a held dose after a duplicate or unsure flag, or "Ask
Dr. Nguyen" on a missed dose) reaches 60 minutes on the simulated clock without ending, `tick`
sends Dr. Nguyen one urgent reminder, marks her existing "Flags awaiting advice" entry "Overdue
since <wait start>" and moves it to the top, sends Rachel one more check-in message if she is the
safety contact, and Harold's card says who was told. The hold, the late-dose check and the "no
dosing advice" rule are unchanged. The wait is derived from the flag and its held dose; only the
escalation is stored (`Flag.overdueSince` and `waitReminder` alerts). The rules live in one new
domain module, `waits.ts` (research R15–R16). It also fixes one V2 gap the spec now rules out:
after "Ask Dr. Nguyen" and then "I already took it", the card stops showing the waiting message
(the wait has ended; FR-028 shows only the status).

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20 LTS for tooling

**Primary Dependencies**: React 18, Vite 5 (build/dev server); no UI or state libraries

**Storage**: In-memory app state persisted to browser `localStorage`; mock seed data in a typed
module (research R2)

**Testing**: Vitest unit tests for `frontend/src/domain/`; manual walkthrough per
[quickstart.md](./quickstart.md)

**Target Platform**: Modern browsers; Harold's view designed for a tablet-sized screen

**Project Type**: Static front-end web application (single page, no backend)

**Performance Goals**: Any action or clock change updates all views without perceptible delay
(< 100 ms for the seed data size)

**Constraints**: No backend, no real notifications, no real patient data, no sign-in; must build
to static files deployable at two separate URLs (v1, v2); large-print rules for Harold (≥ 24 px
text, ≥ 64 px buttons)

**Scale/Scope**: 1 patient, 3 roles, 4 mock medications, 1 simulated day at a time, 3 views + demo bar; V2 adds 4 advice options and one Dr. Nguyen panel; wait escalation adds one flag field, one alert kind and no new screen or button

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Pre-research | Post-design |
|---|---|---|---|
| I. Stakeholder Traceability | Every FR in spec cites goal ID + evidence; domain functions and tests are tagged with FR IDs ([contracts/domain-api.md](./contracts/domain-api.md)); UI elements map to FRs ([contracts/ui-views.md](./contracts/ui-views.md)); quickstart steps map to scenarios. Wait escalation: FR-029/FR-030 cite G-45 and A4-CR-2; G-45 is in `docs/goal-model.md` §7 (T074) | PASS | PASS |
| II. Sprint Scope Discipline | V1: only the 13 sprint goals. V2: adds only G-18, G-19, G-20 from the goal model's "Added in V2" table; free-text messaging stays out of scope; team assumptions (advice list, unsure hold, release timing) recorded in spec. Wait escalation builds only G-45, allowed by the constitution's Principle II since v1.2.0 (T075) | PASS | PASS |
| III. Preserve Conflicts and Decisions | C1 → routing table; C2 → consent tiers and `checkInOnly` content (Rachel never sees advice, Dr. Nguyen's reminder or the overdue marker); C3 → window snapshot + state machine; G-26 kept as rejected in spec; the former open question "no answer from Dr. Nguyen" is now decided in the spec (FR-029, FR-030; trade-off G-45 vs. G-20/G-31 with its rejected alternatives), and the plan follows that decision without re-deciding it; consent question C2 stays open | PASS | PASS |
| IV. Specification Before Implementation | Plan derives only from spec; V2 spec revised before this plan; every requirement has acceptance scenarios (US6 for FR-024–FR-028, US7 for FR-029–FR-030); quickstart exercises all of them; V1 preserved at commit `c20caf5` / `v1` tag; V2 preserved on `main`, and the wait escalation is built on branch `a4-living-jackie` | PASS | PASS |
| V. Simple, Accessible, Mock-Data Prototype | Static Vite build, mock data, no backend/auth/real messaging; large-print rules (R7) | PASS | PASS |
| Safety, Privacy and Consent Constraints | Routing and Rachel-view invariants 1–5 in domain contract; escalation invariants 14–16 (once per wait, never before the limit, never low risk, never to Harold, Rachel only `checkInOnly`); a held dose stays held (invariants 10–11) | PASS | PASS |
| Workflow and Quality Gates | Repo layout `frontend/`, `specs/`, `docs/`; learning log left to the team; `v1-release` branch published only after the quickstart passes on the deployed URL | PASS | PASS |

No violations, so Complexity Tracking is empty. G-45 was added to the goal model (T074) and the
constitution's Principle II was amended to allow it (v1.2.0, T075, a team decision) before any
wait-escalation code was written.

## Project Structure

### Documentation (this feature)

```text
specs/001-dose-safety-alerts/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── domain-api.md    # Pure domain functions and invariants
│   └── ui-views.md      # Role views, demo bar, wording rules
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code (repository root)

```text
frontend/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── src/
│   ├── main.tsx
│   ├── App.tsx                 # role switcher + demo bar + active view
│   ├── domain/
│   │   ├── types.ts            # entities from data-model.md
│   │   ├── seed.ts             # mock medications, start clock
│   │   ├── clock.ts            # tick / next-event helpers
│   │   ├── doses.ts            # confirm, duplicate, unsure, status transitions
│   │   ├── flags.ts            # missed / duplicate / unsure flag rules
│   │   ├── alerts.ts           # routeFlag: urgency + recipients + content level
│   │   ├── consent.ts          # safety contact, sharing, rachelView filter
│   │   ├── advice.ts           # V2: holds, advice requests, giveAdvice, acknowledgeAdvice
│   │   ├── waits.ts            # high-risk waits: waitStart, escalateWaits (FR-029, FR-030)
│   │   └── views.ts            # haroldView, nguyenView, rachelView queries
│   ├── state/
│   │   └── store.tsx           # React context + reducer calling domain functions, localStorage
│   ├── views/
│   │   ├── HaroldView.tsx
│   │   ├── NguyenView.tsx
│   │   └── RachelView.tsx
│   ├── components/
│   │   ├── DemoBar.tsx
│   │   ├── RoleSwitcher.tsx
│   │   ├── MedicationCard.tsx
│   │   ├── AlertList.tsx
│   │   ├── ConfirmDuplicateDialog.tsx
│   │   ├── LateDoseDialog.tsx  # V2: "Ask Dr. Nguyen" / "I already took it"
│   │   └── AdvicePanel.tsx     # V2: Dr. Nguyen's flags awaiting advice + advice buttons; overdue marker
│   └── styles/
│       └── app.css             # large-print tokens for Harold's view
└── tests/
    └── domain/                 # Vitest, one file per user story (V2 adds us6-advice.test.ts; US7 adds us7-wait-escalation.test.ts)

docs/
├── goal-model.md               # existing
├── traceability.md             # RTM (filled during evaluation)
└── learning-log.md             # team-authored, no AI (constitution)

README.md                       # links to v1/v2, deployments, learning log, roles
```

**Structure Decision**: Single static front-end project in `frontend/`, matching the
assignment's recommended layout and Constitution V. Domain rules are kept separate from React in
`src/domain/` so they can be unit-tested and traced to FR IDs; views only render query results.

## Complexity Tracking

No constitution violations to justify.
