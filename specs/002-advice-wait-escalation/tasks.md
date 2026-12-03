---

description: "Task list for A4-CR-2: escalate a high-risk wait for advice"
---

# Tasks: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Input**: Design documents from `specs/002-advice-wait-escalation/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md) (R15–R21),
[data-model.md](./data-model.md), [contracts/domain-api.md](./contracts/domain-api.md),
[contracts/ui-views.md](./contracts/ui-views.md), [quickstart.md](./quickstart.md)

**Tests**: Included. The plan names the test file (`frontend/tests/domain/a4-wait-escalation.test.ts`)
and invariants 14–18, and B7 requires `npm test` to pass. As in V2, unit tests are written before
the code they cover and should fail until that code exists.

**Organization**: Tasks are grouped by user story in spec priority order: US1 (P1), US4 (P1), US2
(P2), US3 (P2). Story labels keep the spec's story numbers.

**Out of scope for these tasks** (team decision): no edits to `.specify/memory/constitution.md`,
`docs/goal-model.md`, `docs/traceability.md` or `docs/learning-log.md`. G-45 stays defined in
`specs/002-advice-wait-escalation/spec.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (US1–US4)
- All paths are relative to the repository root. Run `npm` commands in `frontend/`

## Shared facts for every task

- **Simulated day in tests**: `DAY = "2026-11-14"`; `at("HH:MM")` and `doseId(medId, "HH:MM")` come
  from `frontend/tests/domain/helpers.ts`. Next-day instants are written `"2026-11-15THH:MM"`.
- **Seed**:
  - Warfarin 08:00, 60 min, high.
  - Metoprolol 08:00 and 20:00, default 60 min, high.
  - Levothyroxine 07:00, 30 min, low.
  - Atorvastatin 20:00, 120 min, low.
- **Exact strings**:
  - Dr. Nguyen reminder: `Reminder: Harold is still waiting for your advice on <Medication> — waiting since HH:MM`
  - Harold lines: `Dr. Nguyen has been reminded.` and `Rachel has been asked to check in.`
  - Overdue marker: `Overdue since HH:MM`
  - Rachel: V2's existing `Please check in with Harold.`
  - V2 waiting messages (must stay unchanged): `Please wait for Dr. Nguyen's advice before taking another.`
    (duplicate/unsure) and `Please wait for Dr. Nguyen's advice before taking it.` ("Ask Dr. Nguyen")
- **Tag every new function, field and test** with the FR IDs it serves (Constitution I), e.g.
  `// FR-030, FR-037`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Record the V2 baseline before any change (B7).

- [X] T001 In `frontend/`, run `npm test` and `npm run build` on the unchanged branch and record the
  number of passing tests and that the build succeeds. These are the regression baseline for T036.
  Change no files

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The wait and escalation rules (FR-029–FR-033, FR-035, FR-037, FR-038) that every story
renders or checks. Escalation is produced in one update (QR-1), so the whole of `escalateWaits` is
built here. The stories then add the views and their tests.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T002 Extend `frontend/src/domain/types.ts` (data-model.md "Constants" and "Changed entities"):
  - Export `WAIT_LIMIT_MINUTES = 60`, with the comment "Wait limit after the wait start (FR-030;
    target). One value for every high-risk medication, not per medication".
  - Export `interface Escalation { waitStartedAt: Instant; overdueSince: Instant; rachelAsked: boolean }`
    with these field comments:
    - `waitStartedAt`: "The wait start at the moment of escalation (R15, R16). Shown as 'waiting
      since HH:MM' (FR-031)"
    - `overdueSince`: "= waitStartedAt + 60 min, even if the clock jumped past it. Shown as
      'overdue since HH:MM' (FR-032)"
    - `rachelAsked`: "consent.rachelIsSafetyContact at the moment of escalation (FR-033, FR-034).
      Never re-evaluated"
  - Add `escalation: Escalation | null` to `Flag`, with the comment "`null` when raised. Set once by
    `escalateWaits` and never cleared or changed. Only `resetDemo` removes it (FR-030, FR-037)".
  - Extend `Alert.kind` to `"flag" | "adviceRequest" | "waitReminder" | "waitCheckIn"`, with the
    comment "A4: `waitReminder` = urgent reminder to Dr. Nguyen (FR-031); `waitCheckIn` = Rachel's
    check-in on escalation (FR-033)".
- [X] T003 In `frontend/src/domain/flags.ts`, make `raiseFlag` create new flags with
  `escalation: null` (FR-030). Depends on T002
- [X] T004 [P] In `frontend/src/state/store.tsx`, change `STORAGE_KEY` from `"medsafety-v2"` to
  `"medsafety-a4"`. Update the comment to "A4 adds Flag.escalation, so a browser that ran V2 starts
  from the seed (research R21)"
- [X] T005 Create `frontend/tests/domain/a4-wait-escalation.test.ts` with scenario builders and the
  foundational tests (write first; they fail until T006–T008).
  - **Builders**: each takes `contact: boolean` and calls `setSafetyContact(start(), true)` first
    when `contact` is true. Each returns the state right after the scenario steps:
    - `s1(contact)` — tick to 08:00; `confirmDose` on `warfarin@08:00` and `metoprolol@08:00`;
      tick to 08:05; `confirmDose(metoprolol@08:00)` must return `needsDuplicateChoice: true`; then
      `resolveDuplicateChoice(…, "tookAnother")`. Wait start 20:00.
    - `s2(contact)` — tick to 08:00; confirm Warfarin; tick to 08:10;
      `markUnsure(metoprolol@08:00)`. Wait start 20:00.
    - `s3(contact)` — tick to 08:00; confirm Metoprolol 08:00; tick to 09:15;
      `respondToLateCheck(warfarin@08:00, "ask")`. Wait start 09:15.
    - `s4(contact)` — tick to 07:05; `markUnsure(levothyroxine@07:00)`; tick to 08:00 and confirm
      Warfarin and Metoprolol 08:00; tick to 20:00 and confirm Metoprolol 20:00 and Atorvastatin
      20:00. Wait start would be `2026-11-15T07:00`. The test confirms the next day's Warfarin and
      Metoprolol right after the 08:00 reading.
    - `s5(contact)` — `s1`, tick to 20:30; `giveAdvice("flag:metoprolol@…T08:00:duplicate",
      "takeNextAsUsual")`; `confirmDose(metoprolol@20:00)` must record directly
      (`needsDuplicateChoice: false`).
  - **`readings(startInstant)`**: returns `+55, +60, +65 … +120, +240` minutes as instants
    (`addMinutes`).
  - **`describe("A4 foundation")` tests**:
    - `waitStart` follows each row of data-model.md "Wait": S1/S2 → `at("20:00")`; S3 →
      `at("09:15")`; S4 Levothyroxine → `null`; missed Warfarin without asking (tick to 09:30) →
      `null`; "I already took it" chosen first → `null`; resolved flag (S5) → `null`.
    - R16 (flag raised after the held dose's due time): take `s1(false)` ticked to 20:30, then
      build the state directly (as V2 tests do) by setting the duplicate flag's `raisedAt` to
      `at("20:30")`. `waitStart` must be `at("20:30")`; ticking to 21:00 gives no escalation, and
      21:30 gives one with `overdueSince === at("21:30")`. Don't reach this state through actions:
      the only action path (late 08:00 confirmation, then "I'm not sure" in the 6-hour prompt at
      20:30) leaves the 20:00 dose `due`, a V2 limitation that already fails V2 invariant 11 and is
      out of scope.
    - Escalation is created once: tick S1 to 21:00, 21:05 and 00:00 (next day). Exactly one
      `waitReminder` alert, `escalation.overdueSince === at("21:00")`, `waitStartedAt === at("20:00")`.
    - One jump: S1 ticked straight to `2026-11-15T00:00` gives the same single escalation, with
      alert `createdAt === at("21:00")`.
    - Repeated ask: S3, then `respondToLateCheck(W, "ask")` again at 09:45 → `waitStart` still
      09:15.
    - "I already took it" after asking: S3, then `respondToLateCheck(W, "alreadyTook")` at 09:45 →
      wait continues, and the escalation happens at 10:15.
    - Risk change mid-wait: S1, then `setMedicationSettings(metoprolol, { windowMinutes: 60,
      riskLevel: "low" })` at 20:10 → it still escalates at 21:00 (`flag.riskLevel` fixed).
    - `escalateWaits` changes no dose: compare `state.doses` before and after the escalating tick
      at the same clock.
    - `nextEvent` on S1 at 20:30 returns `at("21:00")`.
    - `resetDemo` leaves no flag with `escalation`.
    - Call `expectInvariants(s)` at every reading.
- [X] T006 Create `frontend/src/domain/waits.ts` with `waitStart(state, flag): Instant | null` and
  `waitLimit(state, flag): Instant | null` (FR-029, FR-038; research R15, R16).
  - `waitStart` returns `null` unless `flag.status === "open"` and `flag.riskLevel === "high"`.
  - For `duplicate`/`unsure`: let `h = heldDose(state, flag)` (from `advice.ts`). Return `null` if
    `h` is null, `h.confirmations.length > 0`, or `h.status === "skipped"`. Otherwise return the
    later of `h.dueAt` and `flag.raisedAt`.
  - For `missed`: return `flag.adviceRequestedAt` when it is not null and
    `flag.takenBeforeRequest === false`, else `null`.
  - The function doesn't compare with the clock.
  - `waitLimit` = `addMinutes(start, WAIT_LIMIT_MINUTES)`, or `null`.
  - Depends on T002, T003.
- [X] T007 In `frontend/src/domain/waits.ts`, add `escalateWaits(state): AppState` (FR-030–FR-033,
  FR-035, FR-037, FR-038; research R17, R18).
  - Escalate every flag with `escalation === null`, `status === "open"`, `riskLevel === "high"`,
    a `waitStart` ≤ `state.clock` and a `waitLimit` ≤ `state.clock`. For each such flag, in the
    same returned state:
    1. Set `flag.escalation = { waitStartedAt: start, overdueSince: limit, rachelAsked:
       state.consent.rachelIsSafetyContact }`.
    2. Append the alert `{ id: "alert:${flag.id}:waitReminder", flagId, recipient: "nguyen",
       urgency: "urgent", contentLevel: "full", kind: "waitReminder", createdAt: limit, read: false }`.
    3. If `rachelAsked`, also append `{ id: "alert:${flag.id}:waitCheckIn", flagId, recipient:
       "rachel", urgency: "urgent", contentLevel: "checkInOnly", kind: "waitCheckIn", createdAt:
       limit, read: false }`.
  - Return the same object when nothing escalates.
  - Never change `doses`, `advice`, `consent` or any other flag field. Never address an alert to
    Harold.
  - Depends on T006.
- [X] T008 In `frontend/src/domain/clock.ts`:
  - Call `escalateWaits` as the **last** step of `tick`, after the held/due loop and the missed-flag
    loop (FR-030, FR-037; R17).
  - Extend `nextEvent` to also push `waitLimit(state, f)` for every flag with `status === "open"`,
    `riskLevel === "high"`, `escalation === null` and a limit after `state.clock` (R21).
  - Depends on T007. Afterwards, T005's foundation tests should pass.
- [X] T009 [P] In `frontend/tests/domain/helpers.ts`, append invariants 14–18 from
  contracts/domain-api.md to `expectInvariants`, without editing invariants 1–13. Update the doc
  comment to "Invariants 1–5 and 9–18":
  - **14**: a flag with `escalation` has `riskLevel === "high"`, `overdueSince ===
    addMinutes(waitStartedAt, 60)` and `overdueSince <= state.clock`.
  - **15**: every flag with `escalation` has exactly one alert with `kind === "waitReminder"`,
    `recipient === "nguyen"`, `urgency === "urgent"` and `createdAt === overdueSince`. A flag without
    `escalation` has none.
  - **16**: `waitCheckIn` alerts all have `recipient === "rachel"` and `contentLevel ===
    "checkInOnly"`, at most one per flag, and exist exactly when `escalation.rachelAsked`.
  - **17**: no `waitReminder`/`waitCheckIn` alert is addressed to `"harold"`, and no low-risk flag
    has one.
  - **18**: every open high-risk flag whose `waitLimit` (from `waits.ts`) is ≤ `state.clock` has an
    `escalation`.
  - Can run in parallel with T006–T008 (different file), but it only passes after T008.
- [X] T010 In `frontend/`, run `npm test`. All V2 suites and T005's foundation tests must pass. The
  three `us6-advice` tests that pass a wait limit (US6-3, R11, full day) must pass unchanged. If
  any existing assertion fails, fix the code, not the assertion. Only if the spec makes the old
  assertion wrong, edit it and note why for the evidence file (B7)

**Checkpoint**: Waits and escalations exist in state with correct timing and count. Views don't show
them yet.

---

## Phase 3: User Story 1 - Dr. Nguyen learns that Harold is still waiting (Priority: P1) 🎯 MVP

**Goal**: Dr. Nguyen gets one urgent reminder naming the medication and the wait start, and the
flag's existing entry in "Flags awaiting advice" shows "Overdue since HH:MM" at the top (FR-031,
FR-032, FR-036).

**Independent Test**: Run S1, S2, S3 (contact on and off) and read Dr. Nguyen's view at each reading:
reminder first seen at + 60 (none at + 55), exactly 1 at + 240, entry marked and first, exactly one
entry per medication. After advice, the entry is gone with no marker (spec US1; AC-1, AC-2).

### Tests for User Story 1

- [X] T011 [US1] In `frontend/tests/domain/a4-wait-escalation.test.ts`, add
  `describe("US1: Dr. Nguyen learns Harold is still waiting")` covering spec US1 scenarios 1–6 for
  `s1`, `s2`, `s3` × `contact` true/false. At every reading from `readings(start)`:
  - `alertViews(s, "nguyen")` has 0 items whose `text` starts with `Reminder:` before + 60 and
    exactly 1 from + 60 on.
  - That text equals `Reminder: Harold is still waiting for your advice on Metoprolol — waiting since 20:00`
    (S1/S2) or `… on Warfarin — waiting since 09:15` (S3).
  - `nguyenView(s).openFlags` has exactly 1 entry for the waiting medication. From + 60 on, it is
    `openFlags[0]`, with `overdueSince === "21:00"` (S1/S2) or `"10:15"` (S3); before + 60,
    `overdueSince === null`.
  - Ordering: S1 and S3 combined in one state (Metoprolol duplicate at 08:05 and Warfarin "Ask" at
    09:15) at the next day's 00:00 puts Warfarin (overdue 10:15) before Metoprolol (overdue 21:00).
    Build it as `s3` steps plus a Metoprolol duplicate at 09:20.
  - Scenario 6: `giveAdvice` on the escalated flag removes its entry from `openFlags`, no entry
    has `overdueSince`, and the `waitReminder` alert is still in `state.alerts`.
  - Call `expectInvariants` throughout.

### Implementation for User Story 1

- [X] T012 [US1] In `frontend/src/domain/views.ts` `alertText`, add a branch before the
  `adviceRequest` branch: when `alert.kind === "waitReminder"`, return
  `` `Reminder: Harold is still waiting for your advice on ${medName} — waiting since ${formatHHMM(flag.escalation!.waitStartedAt)}` ``
  (FR-031). Make sure the existing `recipient === "nguyen"` branch is never reached for this kind
- [X] T013 [US1] In `frontend/src/domain/views.ts`:
  - Add `overdueSince: string | null` to `NguyenOpenFlag`, with the doc comment `"HH:MM" of
    escalation.overdueSince while escalated (FR-032)`. Fill it with
    `f.escalation ? formatHHMM(f.escalation.overdueSince) : null`.
  - Order `openFlags` overdue first, earliest `escalation.overdueSince` first, then the remaining
    entries in their V2 order. Use a stable sort on the computed array; add or drop no entries
    (FR-032, FR-024).
  - Depends on T012 (same file).
- [X] T014 [US1] In `frontend/src/components/AdvicePanel.tsx`, render
  `<p className="advice-panel__overdue">Overdue since {f.overdueSince}</p>` as the first line inside
  an entry when `f.overdueSince` is set. Add the modifier class `advice-panel__item--overdue` to that
  `<li>`. Keep the four advice buttons and all V2 text unchanged (FR-032)
- [X] T015 [P] [US1] In `frontend/src/styles/app.css`, add `.advice-panel__overdue` (bold,
  `color: var(--urgent-line)`, like `.advice-panel__request`) and `.advice-panel__item--overdue`
  (left border or outline in `var(--urgent-line)`) so the overdue entry stands out (FR-032)
- [ ] T016 [US1] Run `npm test` (T011 must pass), then follow quickstart.md S1, S2 and S3 in
  `npm run dev`. Check AC-1 and AC-2 readings in Dr. Nguyen's view, including **Next event**
  stopping at 21:00 / 10:15

**Checkpoint**: The Dr. Nguyen side of QR-1 works and is independently testable (MVP).

---

## Phase 4: User Story 4 - Nothing escalates when it shouldn't (Priority: P1)

**Goal**: Prove the boundaries: low risk never escalates (B2), answered-in-time never escalates (B3),
held doses stay held and S3 keeps "I took it" (B1), and at most one escalation per wait, never before
+ 60 (B4) (FR-035–FR-038).

**Independent Test**: Run S4 (contact on and off) and S5 from + 55 to + 240, and S1/S2/S3 card
checks at every reading. Then run the full test suite (spec US4; quickstart S4, S5, B1–B4, B7).

### Tests for User Story 4

- [X] T017 [US4] In `frontend/tests/domain/a4-wait-escalation.test.ts`, add
  `describe("US4: nothing escalates when it shouldn't")`:
  - **US4-1 (B2)**: `s4(true)` and `s4(false)` ticked through the readings from
    `2026-11-15T07:55` to `2026-11-15T11:00`, confirming the next day's Warfarin and Metoprolol
    08:00 right after the 08:00 reading. At every reading:
    - `alertsFor(s, "nguyen")` and `alertsFor(s, "rachel")` lengths equal those at 07:55, and no
      alert has kind `waitReminder`/`waitCheckIn`;
    - no flag has `escalation`;
    - no `openFlags` entry has `overdueSince`;
    - the Levothyroxine card's `escalationLines` is empty. This field is added by T020, so mark
      the assertion `it.todo` until T023 fills it in.
  - **US4-2 (B3)**: `s5(true)` ticked through 20:55 … 00:00 has no `waitReminder`/`waitCheckIn`
    alert, no flag with `escalation`, and Rachel's message count equal to that at 20:30. Metoprolol
    20:00 has status `taken`.
  - **US4-3 (B1)**: at every S1/S2 reading, `card(s, "metoprolol")` has:
    - `showReminder === false`, `confirmTargetId === null`;
    - `waitingForAdvice === "Please wait for Dr. Nguyen's advice before taking another."`;
    - `statusText === "Waiting for Dr. Nguyen's advice"` while the 20:00 dose is the card's dose;
    - and there is no flag with `reason === "missed"` on `metoprolol@…T20:00`.

    At every S3 reading, `card(s, "warfarin")` has `confirmTargetId === doseId("warfarin", "08:00")`,
    `needsLateCheck === true` and `waitingForAdvice === "Please wait for Dr. Nguyen's advice before
    taking it."`.
  - **US4-4 (B4)**: for each of `s1`, `s2`, `s3`, a single `tick` from the setup state to start
    + 240 gives exactly one `waitReminder`, with `createdAt` = start + 60.
- [X] T018 [US4] Run `npm test`. If a US4 test fails, fix it in `frontend/src/domain/waits.ts` or
  `frontend/src/domain/clock.ts` only. Escalation must not touch dose state or `views.ts` card
  fields other than `escalationLines` (FR-035)

**Checkpoint**: The safety boundaries are proven by tests. No production code is expected beyond
Phase 2.

---

## Phase 5: User Story 2 - Harold's card says who has been told (Priority: P2)

**Goal**: After escalation, the waiting medication's card adds "Dr. Nguyen has been reminded." and,
when Rachel was asked, "Rachel has been asked to check in.", in large print. V2's waiting message
and buttons stay unchanged, and the lines disappear after advice (FR-034, FR-036).

**Independent Test**: Run S1, S2, S3 × contact on/off and read the card at + 55 and + 120 (spec US2;
AC-4).

### Tests for User Story 2

- [X] T019 [US2] In `frontend/tests/domain/a4-wait-escalation.test.ts`, add
  `describe("US2: Harold's card says who has been told")` (spec US2 scenarios 1–5):
  - For `s1`/`s2` (Metoprolol card) and `s3` (Warfarin card): `escalationLines` is `[]` at + 55.
    From + 60 it is `["Dr. Nguyen has been reminded.", "Rachel has been asked to check in."]` with
    contact on, and `["Dr. Nguyen has been reminded."]` with contact off. `waitingForAdvice` is
    identical before and after the escalation.
  - No string in any card contains "Rachel" when contact is off.
  - `haroldView(s).alerts` has the same length at + 55 and + 240 (no new Harold alert, R18).
  - After `giveAdvice` on the escalated flag, `escalationLines` is `[]`.
  - Consent changed after escalation: `setSafetyContact(false)` after S1 contact-on escalation keeps
    both lines, and `setSafetyContact(true)` after S1 contact-off escalation keeps only the
    Dr. Nguyen line (rachelAsked is fixed).
  - Card for another medication (e.g. Warfarin in S1) has `escalationLines` `[]`.

### Implementation for User Story 2

- [X] T020 [US2] In `frontend/src/domain/views.ts`, add `escalationLines: string[]` to `HaroldCard`,
  with the doc comment "A4: who was told about an overdue wait (FR-034). Never an instruction".
  Compute it in `haroldCards`:
  - For each flag of the medication (use `flagsOfMedication`) with `status === "open"` and
    `escalation !== null`, add `"Dr. Nguyen has been reminded."`, plus
    `"Rachel has been asked to check in."` when `escalation.rachelAsked`.
  - De-duplicate, keeping order (Dr. Nguyen line first).
  - Don't change how any other card field is computed (FR-035).
- [X] T021 [US2] In `frontend/src/components/MedicationCard.tsx`, render each `card.escalationLines`
  item as `<p className="med-card__escalation">…</p>` directly after the `waitingForAdvice`
  paragraph. Add no buttons. Update the header comment to include FR-034. Depends on T020
- [X] T022 [P] [US2] In `frontend/src/styles/app.css`, add `.med-card__escalation` with no
  `font-size` override (inherits `--harold-text`, 24 px ≈ 18 pt, inside `.harold`; B6, FR-006),
  `margin: 4px 0` and a calm, non-alarming style (e.g. `color: var(--muted)` only if its contrast
  stays readable; otherwise the default text color)
- [X] T023 [US2] Remove the `it.todo` from T017's US4-1 and assert that `escalationLines` is empty
  for Levothyroxine in S4, in `frontend/tests/domain/a4-wait-escalation.test.ts`. Then run
  `npm test`
- [ ] T024 [US2] In `npm run dev`, follow quickstart.md S1 and S3 (contact on and off) to the
  + 60 reading. In browser dev tools, check that `.med-card__escalation` computes to ≥ 24 px and
  that the card's "I took it" (S3) is still ≥ 64 px tall (B6)

**Checkpoint**: Harold sees who was told, with no new instruction.

---

## Phase 6: User Story 3 - Rachel is asked to check in again (Priority: P2)

**Goal**: When Rachel is the safety contact at escalation time, she gets exactly one more "Please
check in with Harold." with no medication details. When she isn't, she gets nothing (FR-033; B5).

**Independent Test**: Run S1, S2, S3 × contact on/off and count Rachel's messages at + 55 and + 120,
reading each for medication details (spec US3; AC-3).

### Tests for User Story 3

- [X] T025 [US3] In `frontend/tests/domain/a4-wait-escalation.test.ts`, add
  `describe("US3: Rachel is asked to check in again")` (spec US3 scenarios 1–4):
  - **Contact on**: `rachelView(s).messages.length` is 1 at + 55 (V2 message) and 2 from + 60 to
    + 240. The new message's `createdAt` equals the overdue time.
  - **Contact off**: the count is 0 at every reading.
  - Every message has exactly the keys `["createdAt", "id", "read"]`.
  - `JSON.stringify` of `rachelView(s)` with each message's `id` removed contains none of
    "Warfarin", "Metoprolol", "missed", "duplicate", "unsure", "waiting since" or "Reminder". No
    medications are shared. The `id` is excluded because V2 alert IDs embed the medication id and
    reason, and they are never rendered (`AlertList` uses them only as React keys).
  - Turning the safety contact on after a contact-off escalation adds no message at later
    readings. Turning it off after a contact-on escalation keeps both messages in `state.alerts`.
  - Harold can still toggle `setSafetyContact` during a wait without errors (FR-020).

### Implementation for User Story 3

- [X] T026 [US3] Confirm that no production change is needed. `rachelView` in
  `frontend/src/domain/consent.ts` maps every `recipient === "rachel"` alert to a message, and
  `frontend/src/components/AlertList.tsx` renders `checkInOnly` items as "Please check in with
  Harold." with their time. If T025 fails, fix it in `frontend/src/domain/waits.ts` (not in the
  Rachel view)
- [ ] T027 [US3] In `npm run dev`, follow quickstart.md S1 and S3 with contact on and off. Check
  Rachel's "Safety messages" count and wording at + 55 and + 60 (AC-3)

**Checkpoint**: All four stories work. QR-1 is complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T028 [P] Add a header comment to `frontend/src/domain/waits.ts` naming A4-CR-2, QR-1, FR-029–FR-038
  and research R15–R17, in the style of the existing domain modules
- [X] T029 [P] Update the header comments of `frontend/src/domain/clock.ts` (add FR-030, FR-037 to
  `tick`'s list) and `frontend/src/components/AdvicePanel.tsx` (add FR-032)
- [X] T030 In `frontend/`, run `npm run build` (includes `tsc --noEmit`) and fix any type error
  caused by the new `Flag.escalation` field or `Alert.kind` values
- [X] T031 In `frontend/`, run `npm test` and compare with T001's baseline. All V2 tests pass and
  the new suite passes. If any existing assertion was edited, list the test name, the old and new
  assertion, and the reason in the completion report, so the team can copy it into the A4
  evidence file (B7). Don't create or edit docs files
- [ ] T032 Run the full quickstart.md acceptance checklist (AC-1–AC-4, B1–B6, and the optional
  one-jump check) against `npm run build && npm run preview` in a desktop browser. Record the
  first-seen times and counts per run in the completion report. Leave deployment to the team, as
  a separate site from V1 and V2

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T001 must run before any file changes.
- **Foundational (Phase 2)**: after Setup. Blocks all stories. Order: T002 → T003 → (T004 ∥ T005 ∥
  T009) → T006 → T007 → T008 → T010.
- **US1 (Phase 3)**: after Phase 2.
- **US4 (Phase 4)**: after Phase 2. Its tests need no story code, except the one `it.todo` filled by
  T023 after US2.
- **US2 (Phase 5)**: after Phase 2. T020 edits `views.ts`, which is also edited by US1's T012–T013,
  so run US1 and US2 one after the other, or merge carefully.
- **US3 (Phase 6)**: after Phase 2. No production code; independent of US1 and US2.
- **Polish (Phase 7)**: after all stories.

### User Story Dependencies

- **US1 (P1)**: needs only Phase 2.
- **US4 (P1)**: needs only Phase 2. T023 (inside US2) completes one US4 assertion.
- **US2 (P2)**: needs only Phase 2. Shares `views.ts` and `app.css` with US1 (file-level, not
  logical, dependency).
- **US3 (P2)**: needs only Phase 2.

### Within Each User Story

- Tests first, and they must fail before the implementation, then the domain/query change, then the
  component, then CSS, then the manual check.
- All story test tasks edit the same file, `a4-wait-escalation.test.ts`, so they run one after
  another.

### Parallel Opportunities

- Phase 2: T004 (`store.tsx`), T005 (new test file) and T009 (`helpers.ts`) touch different files
  and can run together after T002/T003.
- US1: T015 (`app.css`) can run alongside T012–T014.
- US2: T022 (`app.css`) can run alongside T020–T021, if T015 is done.
- US3's manual check (T027) can run alongside US2's manual check (T024) by different people.
- Polish: T028 and T029 can run in parallel.

---

## Parallel Example: Foundational phase

```text
After T002 and T003:
  Task: "T004 Change STORAGE_KEY to medsafety-a4 in frontend/src/state/store.tsx"
  Task: "T005 Create builders and foundation tests in frontend/tests/domain/a4-wait-escalation.test.ts"
  Task: "T009 Add invariants 14–18 in frontend/tests/domain/helpers.ts"
```

## Parallel Example: User Story 1

```text
  Task: "T012–T014 alertText, overdueSince/ordering, AdvicePanel marker"   (sequential: views.ts → component)
  Task: "T015 .advice-panel__overdue styles in frontend/src/styles/app.css" (parallel)
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1 (baseline) and Phase 2 (wait and escalation rules, invariants).
2. Phase 3 (US1): Dr. Nguyen's reminder and overdue entry.
3. **Stop and validate**: S1–S3 in Dr. Nguyen's view (AC-1, AC-2), `npm test` green. This already
   answers A4-CR-2's core complaint, that the person who can help isn't told.

### Incremental Delivery

1. Phase 1 + 2 → escalation exists in state, invariants hold.
2. US1 → Dr. Nguyen sees it (MVP).
3. US4 → boundaries proven (B1–B4).
4. US2 → Harold sees who was told (AC-4, B6).
5. US3 → Rachel's check-in verified (AC-3, B5).
6. Polish → build, full suite against the baseline, full quickstart run.

---

## Notes

- [P] tasks = different files, no dependencies on incomplete tasks.
- Escalation must never change a `Dose` (FR-035). If a fix seems to need that, stop and re-check the
  spec instead.
- Don't edit `docs/learning-log.md`, `docs/goal-model.md`, `docs/traceability.md` or the
  constitution (team decision, see plan.md Constitution Check).
- Commit after each phase checkpoint.
- **Implementation status (2026-12-02)**: everything automated is done. 108/108 tests pass
  (V2's 58 unchanged + 50 new), and `tsc` and `npm run build` succeed. No existing test assertion
  was edited; only the doc comment of `expectInvariants` changed. The changed components were also
  rendered to HTML from the S1 and S3 states. T016, T024, T027 and T032 still need a person to run
  the quickstart in a desktop browser (they're the readings in the A4 acceptance criteria).
