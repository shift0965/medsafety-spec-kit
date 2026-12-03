# Contract: Domain Functions

**Feature**: [../spec.md](../spec.md) | **Data model**: [../data-model.md](../data-model.md)

Pure functions in `frontend/src/domain/`. The UI changes state only through these. Each takes the
current `AppState` and returns a new `AppState` (no mutation, no reading the device clock).

`AppState = { clock, medications, doses, flags, alerts, advice, consent }` (V2 adds `advice`)

## Actions

| Function | Input | Effect | Errors / no-ops | FR |
|---|---|---|---|---|
| `tick(state, now)` | new simulated time | Sets clock; creates today's doses; marks doses `due` and sets `reminderShownAt` once at `dueAt` (V2: `held` instead, with no reminder, if the dose is an open flag's next dose, R11); raises `missed` flags (and their alerts) for `due` doses whose window closed (never for `held` or `skipped`); then calls `escalateWaits` (R16) | `now` earlier than clock → no-op | FR-001, FR-008, FR-009, FR-012, FR-014, FR-016, FR-017, FR-021, FR-029 |
| `escalateWaits(state)` *(internal, `waits.ts`)* | state after holds and missed flags | For each `open`, high-risk flag with `waitStart ≠ null`, `overdueSince = null` and `waitStart + 60 ≤ clock` (in order of wait limit): sets `overdueSince = waitStart`; adds `{ id: "alert:" + flagId + ":waitReminder:nguyen", recipient: "nguyen", urgency: "urgent", contentLevel: "full", kind: "waitReminder", createdAt: waitStart + 60 }`; if `consent.rachelIsSafetyContact`, also `":waitReminder:rachel"` with `contentLevel: "checkInOnly"`. Changes no dose | already escalated → no-op | FR-029, FR-030, FR-021 |
| `confirmDose(state, doseId)` | dose (scheduled, due, unsure or missed) | If the dose already has a confirmation, **or** the medication's latest confirmation is less than 6 h old: returns state unchanged plus `needsDuplicateChoice: true`. V2: both checks are skipped when advice was given on that medication after its latest confirmation (FR-027, `advisedSinceLastConfirmation`). Otherwise records time, status `taken` (or `takenLate` if missed, adding the note "taken late at HH:MM" to the missed flag; an unsure dose becomes `taken` and keeps its unsure flag). A `scheduled` dose is an early dose: allowed only when `now ≥ dueAt − 120 min`, snapshots window/risk, status `taken`, no reminder later | unknown dose → error; early dose more than 120 min before `dueAt` → error | FR-002, FR-003, FR-004, FR-009, FR-015 |
| `resolveDuplicateChoice(state, doseId, choice)` | dose that triggered `needsDuplicateChoice`; `choice: "tookAnother" \| "mistake" \| "unsure"` | `tookAnother` → adds a confirmation to the medication's most recent confirmed dose, status `duplicate`, raises `duplicate` flag + alerts; `mistake` → no change; `unsure` → `markUnsure` on the most recent confirmed dose. The triggering dose is never changed (in the 6-hour case it stays `scheduled`) | dose that would not trigger the prompt → error | FR-009, FR-013 |
| `markUnsure(state, doseId)` | due, taken or takenLate dose | Sets `unsureAt`, status `unsure`, raises `unsure` flag + alerts (keeps existing confirmations) | dose already unsure → no-op | FR-007, FR-008, FR-013 |
| `setMedicationSettings(state, medId, {windowMinutes, riskLevel})` | Dr. Nguyen (pharmacist) input | Updates medication; doses still `scheduled` use the new values when they become due; doses that already left `scheduled` keep their snapshot | window outside 5–240 → error | FR-010, FR-011 |
| `setSafetyContact(state, enabled)` | Harold input | Sets `consent.rachelIsSafetyContact` | — | FR-020 |
| `setShared(state, medId, shared)` | Harold input | Sets `sharedWithRachel` | — | FR-022 |
| `markAlertRead(state, alertId)` | recipient | Sets `read` | — | — |
| `respondToLateCheck(state, doseId, choice)` *(V2)* | missed high-risk dose; `choice: "ask" \| "alreadyTook"` | `alreadyTook` → `confirmDose` (taken late). Both → set `adviceRequestedAt`/`takenBeforeRequest` on the missed flag and add one urgent `adviceRequest` alert to Dr. Nguyen. `ask` starts the flag's high-risk wait at `adviceRequestedAt`; a later `alreadyTook` records the dose, which ends that wait (FR-029), and keeps the first request time | dose not missed or not high-risk → error; repeat request → no new alert and no new wait | FR-015, FR-029 |
| `giveAdvice(state, flagId, option)` *(V2)* | open flag; option from the fixed list | Adds an `Advice`; flag → `resolved`; `skipNextDose` → skips the flag's next dose (`heldDose`, held or still scheduled); otherwise releases that dose if it is `held` and no other open flag holds it (R13) | flag not open → error | FR-025, FR-027 |
| `acknowledgeAdvice(state, adviceId)` *(V2)* | Harold | Sets `acknowledged` | — | FR-026 |
| `resetDemo()` | — | Returns seed state | — | — |

## Queries

| Function | Returns | FR |
|---|---|---|
| `lastTakenAt(state, medId)` | latest confirmation time or `null` | FR-005 |
| `waitStart(state, flag)` / `isOverdue(state, flag)` *(`waits.ts`)* | wait start per data-model.md (R15), or `null`; `isOverdue` = `waitStart ≠ null` and `overdueSince ≠ null` | FR-029, FR-030 |
| `nextEvent(state)` | next due time, window close or wait limit (`waitStart + 60` of a running, not yet escalated wait) after the clock | FR-029 (demo bar) |
| `haroldView(state)` | medication cards (name, next/current dose, status, last taken, reminder?, `confirmTargetId` for **I took it** — the next `scheduled` dose if it is within 2 h, else the current dose (the latest of today's doses with dueAt ≤ now, in any status, including taken), else none; `needsLateCheck` when the target is missed and high-risk and its missed flag is still open — V2: false once advice resolved it, FR-027), routine notices, urgent alerts. **I took it** stays available on an unsure dose. V2: `waitingForAdvice` (the only instruction while a flag on that medication is open; after "Ask Dr. Nguyen" only while the dose is still `missed`), `onHold`, and unacknowledged `advice` ("Dr. Nguyen: …") per card and as notices. `whoWasTold: string[]`: "Dr. Nguyen has been reminded." while a flag of that medication `isOverdue`, plus "Rachel has been asked to check in." when that flag has a Rachel `waitReminder` alert; each line at most once; empty otherwise | FR-001–FR-009, FR-015, FR-017, FR-026, FR-028, FR-029, FR-030 |
| `nguyenView(state)` | all medications with effective window/risk and `usesDefaults`; urgent alerts with full details (a `waitReminder` reads "<medication> — <reason> — still waiting for your advice: Harold has been waiting since HH:MM", with HH:MM = wait start). V2: `openFlags` (every open flag, any reason and risk, one entry per flag: medication, reason, dose time, risk, dose record, advice request) and resolved flags with their advice in the dose log. `openFlags` entries add `overdueSince: "Overdue since HH:MM" \| null` (only while `isOverdue`); overdue entries come first, earliest `overdueSince` first, the rest keep their V2 order | FR-010, FR-011, FR-016, FR-018, FR-024, FR-027, FR-029 |
| `rachelView(state)` | shared medications only (name, due time, status); her alerts (`checkInOnly` content, including `waitReminder` ones, shown exactly like the first message); `nothingShared` flag | FR-019, FR-021, FR-022 |

## Alert routing (internal, `routeFlag(state, flag)`)

```text
flag.riskLevel = high → urgent/full → Harold, Dr. Nguyen
                       + urgent/checkInOnly → Rachel   (only if consent.rachelIsSafetyContact)
flag.riskLevel = low  → routine/full → Harold only

wait reaches its limit (escalateWaits, high risk only, once per flag)
                      → urgent/full waitReminder → Dr. Nguyen
                      + urgent/checkInOnly waitReminder → Rachel   (only if consent.rachelIsSafetyContact)
                      (never Harold; never a low-risk flag)
```

## Invariants (must hold after every action; covered by unit tests)

1. No flag exists for a dose with `now < windowClosesAt` unless its reason is `unsure` or
   `duplicate` (FR-014).
2. Every high-risk flag has exactly one urgent alert for Harold and one for Dr. Nguyen (FR-016).
3. No alert for Dr. Nguyen or Rachel exists for a low-risk flag (FR-017).
4. Every alert to Rachel has `contentLevel: checkInOnly` (FR-021).
5. `rachelView` never includes a medication with `sharedWithRachel = false` (FR-019, FR-022).
6. `reminderShownAt` is set at most once per dose (FR-001).
7. Alerts are never removed except by `resetDemo` (FR-015).
8. A dose never gains a second confirmation, and no dose is confirmed within 6 h of the
   medication's previous confirmation, except through `resolveDuplicateChoice` (FR-009) or after
   advice given since that confirmation (V2, FR-027).
9. A dose's `windowMinutes`/`riskLevel` never change after it leaves `scheduled` (spec edge case).
10. *(V2)* No `held` or `skipped` dose has a missed flag, and no dose gets `reminderShownAt` while
    `held` (FR-009, FR-027).
11. *(V2)* While a `duplicate`/`unsure` flag is open, the medication's next dose after the flagged
    one is never `due` once its due time is reached (it is `held`); no other dose is `held`
    (FR-008, FR-009).
12. *(V2)* Every `resolved` flag has exactly one `Advice`, and every `Advice` belongs to a flag that
    was open when it was given (FR-025, FR-027).
13. *(V2)* Rachel never receives an `adviceRequest` alert and `rachelView` contains no advice (C2).
14. Each flag has at most one `waitReminder` alert to Dr. Nguyen and at most one to Rachel, none to
    Harold. They exist only if `overdueSince` is set, and Dr. Nguyen's exists whenever it is set.
    A low-risk flag never has `overdueSince` or a `waitReminder` alert (FR-029, FR-017).
15. Every `waitReminder` alert has `createdAt = overdueSince + 60 ≤ clock`, so nothing is escalated
    before the wait limit (FR-029).
16. `nguyenView.openFlags` has exactly one entry per open flag, and every overdue entry comes
    before every entry that is not overdue (FR-024, FR-029). Invariants 4, 7, 10 and 11 still hold
    after an escalation: Rachel's messages are `checkInOnly`, nothing is withdrawn, and a held dose
    stays held (FR-030).
