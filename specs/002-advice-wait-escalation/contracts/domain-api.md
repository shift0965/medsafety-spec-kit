# Contract: Domain Functions (A4-CR-2 changes)

**Feature**: [../spec.md](../spec.md) | **Base contract**: [`specs/001-dose-safety-alerts/contracts/domain-api.md`](../../001-dose-safety-alerts/contracts/domain-api.md)

All functions are pure: `(state, …) → state` or `state → view`. The base contract's actions,
queries, alert routing and invariants 1–13 are unchanged unless listed here. Each function and
test is tagged with the FR IDs it serves (Constitution I).

## New module `src/domain/waits.ts`

| Function | Signature | Behavior | FR |
|---|---|---|---|
| `waitStart` | `(state, flag) → Instant \| null` | Wait start per [data-model.md "Wait"](../data-model.md#wait-g-45), or `null` when the flag has no wait. Doesn't compare with the clock | FR-029, FR-038 |
| `waitLimit` | `(state, flag) → Instant \| null` | `waitStart + WAIT_LIMIT_MINUTES`, or `null` | FR-030 |
| `escalateWaits` | `(state) → state` | For every open, high-risk flag with `escalation === null`, a wait start ≤ clock and a limit ≤ clock: sets `escalation { waitStartedAt, overdueSince = limit, rachelAsked = consent.rachelIsSafetyContact }`, appends the `waitReminder` alert and, if `rachelAsked`, the `waitCheckIn` alert. Returns the same object when nothing escalates. Never changes `doses`, `advice`, `consent` or other flag fields | FR-030–FR-033, FR-035, FR-037, FR-038 |

## Changed actions

| Function | Change | FR |
|---|---|---|
| `tick(state, now)` | After the V2 steps (create doses, due/held, missed flags), calls `escalateWaits` as its last step. One `tick` across any span gives at most one escalation per flag | FR-030, FR-037 |
| `raiseFlag(…)` | New flags get `escalation: null` | FR-030 |
| `giveAdvice(…)` | **No code change.** Resolving the flag ends the wait. The `escalation` record and sent alerts stay | FR-036 |
| `respondToLateCheck(…)` | **No code change.** The first "Ask" sets the wait start; repeats don't move it (R15) | FR-029 |
| `setSafetyContact(…)` | **No code change.** Doesn't affect an escalation already made | FR-033 |
| `resetDemo(day)` | **No code change.** The seed has no flags, so no waits or escalations | spec edge case |

## Changed queries

| Query | Change | FR |
|---|---|---|
| `nextEvent(state)` | Also considers `waitLimit` of open, high-risk flags with no `escalation` whose limit is after the clock | R21 |
| `haroldView(state).cards[i]` | New field `escalationLines: string[]` (see data model). All other fields compute exactly as in V2 and never read `escalation` | FR-034, FR-035 |
| `haroldView(state).alerts` | Unchanged. Harold has no wait alerts | R18 |
| `nguyenView(state).openFlags[i]` | New field `overdueSince: string \| null` ("HH:MM"). List ordered overdue-first (earliest `overdueSince` first), then V2 order. Same entries as V2 (one per open flag) | FR-032, FR-024 |
| `nguyenView(state).alerts` / `alertViews(state, "nguyen")` | Includes `waitReminder` with text `Reminder: Harold is still waiting for your advice on <Medication> — waiting since HH:MM` (HH:MM = `escalation.waitStartedAt`) | FR-031 |
| `rachelView(state).messages` | Unchanged code. `waitCheckIn` alerts appear as messages (`id`, `createdAt`, `read` only) | FR-033 |

## Invariants added (must hold after every action; covered by unit tests in `helpers.ts`)

14. *(A4)* A flag with `escalation` is high-risk, and `escalation.overdueSince` =
    `escalation.waitStartedAt + 60 min` ≤ clock (FR-030, FR-038).
15. *(A4)* Every flag with `escalation` has exactly one `waitReminder` alert, to Dr. Nguyen, urgent,
    with `createdAt = overdueSince`. A flag without `escalation` has none (FR-031, FR-037).
16. *(A4)* `waitCheckIn` alerts go only to Rachel, with `contentLevel: "checkInOnly"`, at most one per
    flag, and exist exactly when `escalation.rachelAsked` (FR-033, B5).
17. *(A4)* No alert of kind `waitReminder` or `waitCheckIn` is addressed to Harold, and no low-risk
    flag has one (FR-038, R18).
18. *(A4)* Any open, high-risk flag whose wait limit is ≤ clock has an `escalation` after `tick`
    (FR-030: escalation is not skipped).

Invariants 10 and 11 (held doses never reminded, flagged missed or made due) keep covering FR-035,
because escalation changes no dose.
