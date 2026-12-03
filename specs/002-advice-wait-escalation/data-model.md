# Data Model: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

This file lists only what changes. Every other entity, field, rule, the dose state machine and the
seed data are as in [`specs/001-dose-safety-alerts/data-model.md`](../001-dose-safety-alerts/data-model.md).
The seed is unchanged: Warfarin (08:00, 60 min, high) and Metoprolol (08:00 and 20:00, default
60 min, high) are the high-risk medications. Levothyroxine (07:00, 30 min) and Atorvastatin
(20:00, 120 min) are low risk.

## Constants

| Name | Value | Rule |
|---|---|---|
| `WAIT_LIMIT_MINUTES` | 60 | Wait limit after the wait start (FR-030; target). One value for every high-risk medication, not per medication (spec assumption) |

## Changed entities

### Flag (G-22; A4 adds G-45)

New field:

| Field | Type | Rules |
|---|---|---|
| escalation | `Escalation \| null` | `null` when raised. Set once by `escalateWaits` and never cleared or changed. Only `resetDemo` removes it (FR-030, FR-037) |

#### Escalation (value stored on a Flag)

| Field | Type | Rules |
|---|---|---|
| waitStartedAt | datetime | The wait start at the moment of escalation (R15, R16). Shown as "waiting since HH:MM" (FR-031) |
| overdueSince | datetime | = `waitStartedAt + 60 min`, even if the clock jumped past it. Shown as "overdue since HH:MM" (FR-032) |
| rachelAsked | boolean | `consent.rachelIsSafetyContact` at the moment of escalation (FR-033, FR-034). Never re-evaluated |

Rules:

- `escalation !== null` ⇒ `flag.riskLevel === "high"` (FR-038).
- `escalation !== null` ⇒ `clock >= escalation.overdueSince` (FR-030).
- A resolved flag keeps its `escalation` as history. Views ignore it once the flag is resolved
  (FR-036).

### Alert (G-24, G-42; A4 adds G-45)

`kind` gains two values:

| kind | recipient | urgency | contentLevel | createdAt | id |
|---|---|---|---|---|---|
| `"waitReminder"` | `"nguyen"` | `"urgent"` | `"full"` | `escalation.overdueSince` | `alert:${flagId}:waitReminder` |
| `"waitCheckIn"` | `"rachel"` | `"urgent"` | `"checkInOnly"` | `escalation.overdueSince` | `alert:${flagId}:waitCheckIn` |

Rules:

- At most one of each kind per flag. `waitCheckIn` exists if and only if `escalation.rachelAsked`
  (FR-033, FR-037).
- Both are created in the same update as the `escalation` record (QR-1).
- Like all alerts, they are never withdrawn, including after advice (FR-036; V2 invariant 7).
- No new alert kind is ever addressed to Harold (R18).

## Derived (not stored)

### Wait (G-45)

Computed by `waitStart(state, flag)` (R15, R16):

| Flag | Condition | Wait start |
|---|---|---|
| `duplicate` or `unsure`, open, high risk | held dose (V2 `heldDose`) exists, has no confirmation and is not `skipped` | `max(heldDose.dueAt, flag.raisedAt)` |
| `missed`, open, high risk | `adviceRequestedAt !== null` and `takenBeforeRequest === false` ("Ask Dr. Nguyen") | `adviceRequestedAt` |
| any other flag (low risk, resolved, missed without asking, "I already took it" first) | — | none (`null`) |

- **Active** while `start <= clock` and the flag is open.
- **Limit** = `start + WAIT_LIMIT_MINUTES`.
- **Ends** when advice resolves the flag (V2 `giveAdvice`). Nothing else ends it.

### Harold card line set (FR-034)

`escalationLines` for a medication: for each **open** flag of that medication with an
`escalation`, "Dr. Nguyen has been reminded.", plus "Rachel has been asked to check in." when
`rachelAsked`. Duplicate lines are removed. The set is empty otherwise.

### Overdue marker (FR-032)

`overdueSince` on an open-flag entry = `formatHHMM(escalation.overdueSince)` or `null`. Order of
`openFlags`: entries with `overdueSince` first (earliest first), then the others in V2 order.

## State of a wait

```text
             flag raised (high risk)                      advice given (V2 giveAdvice)
                     │                                                ▲
                     ▼                                                │
  [no wait] ── held dose due / "Ask Dr. Nguyen" ──▶ [waiting] ──────────┤
                                                      │               │
                                    clock ≥ start+60, │               │
                                    escalateWaits     ▼               │
                                                 [escalated] ──────────┘
                                                      │
                          (stays escalated; no second escalation; dose state untouched)

  [waiting] or [escalated] ──advice──▶ [ended]: flag resolved, marker and Harold's lines gone,
                                       sent alerts kept
```

Transitions never touch a `Dose`. The V2 dose state machine is unchanged (FR-035).

## Validation rules added

| Rule | Source |
|---|---|
| Low-risk flags never have a wait, an `escalation` or wait alerts | FR-029, FR-038 |
| No escalation before `start + 60` | FR-030, FR-037, B4 |
| Exactly one `escalation` per flag, with exactly one `waitReminder` | FR-030, FR-031, FR-037 |
| `waitCheckIn` only with `rachelAsked`, and only as `checkInOnly` | FR-033, B5 |
| Escalation changes no dose field | FR-035, B1 |
