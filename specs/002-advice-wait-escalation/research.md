# Phase 0 Research: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-12-02

Decisions R1–R14 in [`specs/001-dose-safety-alerts/research.md`](../001-dose-safety-alerts/research.md)
still apply: stack (R1), `localStorage` persistence (R2), simulated clock as the only time source
(R3), domain rules separate from React (R4), alerts shown in role views (R5), large print (R7),
alerts in the same update as their cause (R10), derived holds (R11), advice records (R12), release
of held doses (R13) and advice requests (R14). The decisions below continue that numbering.

The Technical Context had no NEEDS CLARIFICATION items. Each decision below settles a design choice
the spec leaves to the plan.

## R15. Wait: derived, not stored

- **Decision**: A wait is computed from its flag by `waitStart(state, flag)`. It returns an instant
  only for an **open, high-risk** flag that is either:
  - a `duplicate` or `unsure` flag whose held dose (V2 `heldDose`) exists, has no confirmation and
    is not `skipped` → start = later of the held dose's `dueAt` and `flag.raisedAt` (R16); or
  - a `missed` flag with `adviceRequestedAt` set and `takenBeforeRequest === false` ("Ask
    Dr. Nguyen") → start = `adviceRequestedAt`.

  The wait is **active** when `start <= clock`. The wait limit is `start + WAIT_LIMIT_MINUTES` (60).
- **Rationale**: Mirrors R11. The flag is the single source of truth, so a wait can't outlive its
  flag. Advice resolves the flag (V2 `giveAdvice`), which ends the wait with no extra code (FR-036).
  `flag.riskLevel` is fixed when the flag is raised, so a later risk change by Dr. Nguyen doesn't
  cancel a wait (spec edge case).
- **Effects of V2 behavior on the start**:
  - A repeated "Ask Dr. Nguyen" doesn't restart the wait: V2's `respondToLateCheck` leaves
    `adviceRequestedAt` unchanged after the first request.
  - "I already took it" after asking doesn't end the wait: `takenBeforeRequest` stays `false`.
  - "I already took it" chosen first (no ask) gives `takenBeforeRequest === true`, so there is no
    wait (Harold didn't ask to wait).
- **Alternatives considered**:
  - A stored `waits` list: two things to keep in sync with flags.
  - Starting every wait at `flag.raisedAt`: contradicts the spec, where S1 and S2 wait from 20:00,
    not from 08:05 or 08:10.

## R16. Flag raised after the held dose's due time

- **Decision**: For held-dose waits, the start is `max(heldDose.dueAt, flag.raisedAt)`.
- **Rationale**: In V2, Harold can choose "Yes, I took another" after the next dose is already due
  (e.g. via the 6-hour prompt on the 20:00 dose). Starting at the due time could then escalate in
  the same update as the flag itself, with "waiting since" earlier than the problem existed. That
  would break B4 ("nothing before + 60 min") in spirit. Using the later time keeps every
  escalation at least 60 minutes after Harold actually started waiting. Because of this rule, no
  action can create a wait that has already passed its limit, so `escalateWaits` only needs to run
  in `tick`.
- **Spec**: this edge case was added to the spec's Edge Cases before the design used it
  (Constitution IV). In S1–S5 the flag always comes before the due time, so the rule changes no
  acceptance reading.
- **Alternatives considered**:
  - Due time only: can escalate at once.
  - Raise time only: contradicts S1/S2.

## R17. Escalation: stored once on the flag

- **Decision**: `Flag.escalation: { waitStartedAt, overdueSince, rachelAsked } | null`.
  `escalateWaits(state)` runs as the **last** step of `tick`, after holds and missed flags. For each
  flag with an active wait, no escalation yet, and `overdueSince = start + 60 <= clock`, it sets:
  - the `escalation` record;
  - one `waitReminder` alert to Dr. Nguyen;
  - one `waitCheckIn` alert to Rachel when she is the safety contact.

  All of these are created in the same returned state (QR-1 "in the same update"). Alert IDs are
  `alert:${flagId}:waitReminder` and `alert:${flagId}:waitCheckIn`, and the function skips any flag
  whose `escalation` is already set. So "once per wait" (FR-037) holds however often or far the
  clock moves.
- **Times**:
  - `overdueSince` and both alerts' `createdAt` = wait start + 60, not the clock time of the jump,
    like missed flags raised at `closesAt` (R10, spec "Clock jumps" edge case).
  - `waitStartedAt` is stored so the reminder text stays correct even if the held dose later
    changes.
- **Why stored**:
  - Escalation must happen exactly once.
  - Whether Rachel was messaged depends on consent *at that moment* (spec edge case). It can't be
    re-derived later if Harold toggles the setting.
- **Running last in `tick`**: a jump from 08:05 to 21:00 first makes the 20:00 dose `held` and
  only then sees the wait, so S1–S3 escalate even when reached in one jump.
- **Alternatives considered**:
  - Deriving the escalation from the clock: Rachel's line would flip when Harold toggles consent,
    and a sent message can't be "un-sent".
  - Escalating in each action handler: the limit is reached only by time passing.

## R18. Who hears about the escalation, and how

- **Decision**:
  - **Dr. Nguyen**: `waitReminder`, `urgency: "urgent"`, `contentLevel: "full"`. Text: "Reminder:
    Harold is still waiting for your advice on <Medication> — waiting since HH:MM". It appears in
    her existing "Urgent alerts" list and unread count.
  - **Rachel**: `waitCheckIn`, `urgency: "urgent"`, `contentLevel: "checkInOnly"`. It renders
    through V2's existing check-in path ("Please check in with Harold." + time), so the wording is
    identical to V2's and has no medication details.
  - **Harold**: **no alert**. Only `HaroldCard.escalationLines` on the medication's card (R19).
- **Rationale**:
  - FR-031 asks for an urgent reminder to Dr. Nguyen.
  - FR-033 and B5 forbid medication details for Rachel. Reusing `checkInOnly` means
    `rachelView`, `AlertList` and invariant 4 cover the new message unchanged.
  - Not alerting Harold keeps his alert volume as in V2 (G-31, B4), and his existing alerts keep
    their wording (AC-4).
  - `alertViews(…)` excludes `checkInOnly`, so Rachel's message never appears with medication
    text anywhere.
- **Alternatives considered**:
  - Reusing kind `"flag"` for the reminder: it would break invariants 2–3, which count `"flag"`
    alerts per recipient.
  - Different wording for Rachel's second message: not requested.

## R19. Harold's card and dose safety

- **Decision**: `HaroldCard.escalationLines: string[]` is built from the medication's open flags
  that have an `escalation`:
  - "Dr. Nguyen has been reminded.";
  - "Rachel has been asked to check in." when `escalation.rachelAsked`.

  Lines are de-duplicated if two flags on one medication escalate. `MedicationCard` renders them
  directly under `waitingForAdvice` with the same large-print class. **No** existing card field
  (`showReminder`, `confirmTargetId`, `needsLateCheck`, `waitingForAdvice`, `statusText`,
  `onHold`) reads the escalation.
- **Rationale**:
  - FR-035 / B1 hold by construction: escalation touches no dose and no input to `confirmTarget`.
  - In S3, V2's "I took it" stays and still opens the late-dose check.
  - Lines come from open flags only, so they disappear when advice resolves the flag (FR-036).
  - The card is per medication, so the lines appear even when the card shows another dose, e.g. at
    00:00 in S1, after midnight.
- **Alternatives considered**: Appending the lines to `waitingForAdvice`. Rejected because AC-4 says
  the waiting message is unchanged, and existing V2 tests compare it as exact text.

## R20. Overdue marker and ordering in "Flags awaiting advice"

- **Decision**: `NguyenOpenFlag.overdueSince: string | null` ("HH:MM" from
  `escalation.overdueSince`, or null). `nguyenView.openFlags` is ordered with overdue entries first
  (earliest `overdueSince` first), then the rest in V2 order (a stable sort). `AdvicePanel` shows
  "Overdue since HH:MM" on the entry. No entry is added or removed.
- **Rationale**:
  - FR-032 / AC-2: the existing entry is marked and moved to the top, and the count stays one per
    open flag (FR-024).
  - Resolved flags already leave `openFlags` in V2, so S5 needs no special case.
  - "Overdue since" is the wait limit time (spec assumption).
- **Alternatives considered**:
  - A separate "Overdue" section: it would duplicate entries (A4-CR-1 effort).
  - Sorting by wait start: AC-2 asks for the overdue entry first, and two overdue entries are
    ordered by how long they have been overdue.

## R21. Persistence and the demo bar

- **Decision**:
  - `STORAGE_KEY` becomes `"medsafety-a4"`, so a browser holding V2 state (flags without
    `escalation`) starts from the seed, as V2 did for V1 (T053).
  - `nextEvent` also returns the limit of any open high-risk wait that has a known start and hasn't
    escalated. This includes held doses whose due time is still ahead, so **Next event** stops at
    the escalation time.
  - **Reset demo** recreates the seed, which clears all waits and escalations (spec edge case).
- **Rationale**: avoids `undefined` fields from older saved state. The evaluators' readings use
  **+5 min** and **Go to**, which already work. **Next event** is a convenience that should not
  skip past the escalation.
- **Alternatives considered**: Migrating saved V2 state (more code for a demo prototype;
  Constitution V).

## Testing approach (extends R8)

- **New file** `tests/domain/a4-wait-escalation.test.ts` covers:
  - S1–S5 as unit tests, with readings at + 55, + 60, + 120 and + 240 (contact on and off);
  - a single jump from the scenario setup to + 240;
  - R16 (flag raised after the due time);
  - repeated "Ask";
  - "I already took it" after asking;
  - consent toggled after escalation;
  - two simultaneous waits;
  - a risk change during a wait.
- **`helpers.ts`**: invariants 14–18 ([contracts/domain-api.md](./contracts/domain-api.md)) are
  added to `expectInvariants`. Existing assertions are not edited, so B7 needs no explanation
  unless a V2 test turns out to depend on the storage key or the order of `openFlags`. If one
  does, the evidence file must record it. Three `us6-advice` tests (US6-3, R11, full day) already
  tick past a wait limit. They will now contain an escalation, but they assert nothing that it
  changes.
- **Readability (B6)**: checked manually. The new classes inherit `--harold-text` (24 px ≈ 18 pt)
  inside `.harold`, and no new buttons are added.
