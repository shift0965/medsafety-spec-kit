# Quickstart & Validation: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Contracts**: [domain](./contracts/domain-api.md), [UI](./contracts/ui-views.md)

This guide checks QR-1 against AC-1 to AC-4 and the shared boundaries B1 to B7. Base behavior
(reminders, holds, advice) is validated by
[`specs/001-dose-safety-alerts/quickstart.md`](../001-dose-safety-alerts/quickstart.md).

## Prerequisites

- Node.js 20 or later, and a desktop browser.
- If this browser ran V2 before, nothing to do: A4 uses a new storage key and starts from the seed
  (research R21).

## Run locally

```bash
cd frontend
npm install
npm run dev        # open the printed local URL
npm test           # domain unit tests (B7)
npm run build      # static site in frontend/dist
```

## How to run a scenario

1. Click **Reset demo** (clock 06:45).
2. **Contact on**: in Harold's view, tick **Rachel is my safety contact** right away. **Contact off**:
   leave it unticked.
3. Do the scenario's steps (below), using **Go to**, **+5 min** and **+1 h**.
4. Take **readings** from wait start + 55 min, stepping **+5 min** to + 120 min, then **Go to**
   + 240 min. At each reading, check all three views (role buttons at the top).
5. Write down the **first-seen time** of each behavior and the counts asked for.

Ignore the low-risk missed entries for Levothyroxine (07:30) and Atorvastatin (22:00). They are
background.

## Scenarios and expected readings

### S1 — Held after duplicate (wait start 20:00)

**Steps**: Go to 08:00. Tap **I took it** on Warfarin and on Metoprolol. **+5 min**. Tap **I took it**
on Metoprolol and choose **Yes, I took another**.

| Reading | Dr. Nguyen | "Flags awaiting advice" | Rachel (contact on / off) | Harold's Metoprolol card |
|---|---|---|---|---|
| 20:55 | No reminder. Only the 08:05 duplicate alert | 1 Metoprolol entry, no marker | 1 message (08:05) / none | "Waiting for Dr. Nguyen's advice" + V2 waiting message; no "I took it"; no added line |
| 21:00 | **1 urgent reminder**: "…on Metoprolol — waiting since 20:00" | Metoprolol entry **first**, "Overdue since 21:00", still 1 entry | **2 messages** (new one 21:00) / none | Adds "Dr. Nguyen has been reminded." (+ "Rachel has been asked to check in." when on); no "I took it", no reminder, no missed flag |
| 21:05 … 22:00 | Still 1 reminder | Same single entry, still first | Still 2 / none | Same as 21:00 |
| 00:00 (+ 240) | **Exactly 1 reminder** | Same single entry | Still 2 / none | Same lines; still held |

### S2 — Held after unsure (wait start 20:00)

**Steps**: Go to 08:00. Tap **I took it** on Warfarin. Go to 08:10. Tap **I'm not sure** on
Metoprolol.

Same readings as S1. Dr. Nguyen's earlier alert is the 08:10 "not sure" alert, and Rachel's first
message (contact on) is at 08:10.

### S3 — Ask Dr. Nguyen (wait start 09:15)

**Steps**: Go to 08:00. Tap **I took it** on Metoprolol. Go to 09:15. Tap **I took it** on Warfarin,
then **Ask Dr. Nguyen**.

| Reading | Dr. Nguyen | "Flags awaiting advice" | Rachel (contact on / off) | Harold's Warfarin card |
|---|---|---|---|---|
| 10:10 | Missed alert (09:00) + advice request (09:15); no reminder | Warfarin entry "Harold asked for advice (already taken: no)", no marker | 1 message (09:00) / none | "Please wait for Dr. Nguyen's advice before taking it."; **"I took it" still shown**; no added line |
| 10:15 | **1 urgent reminder**: "…on Warfarin — waiting since 09:15" | Warfarin entry first, "Overdue since 10:15", still 1 entry | **2 messages** / none | Adds the line(s) as in S1; "I took it" still opens the late-dose check |
| 13:15 (+ 240) | Exactly 1 reminder | Same single entry | Still 2 / none | Same |

### S4 — Low risk (wait start would be 07:00 next day) — boundary B2

**Steps**: Go to 07:05. Tap **I'm not sure** on Levothyroxine. Go to 08:00 and confirm Warfarin and
Metoprolol. Go to 20:00 and confirm Metoprolol and Atorvastatin. Use **+1 h** to reach 07:00 the
next day. Right after the 08:00 reading, confirm that day's Warfarin and Metoprolol.

**Expected from 07:55 to 11:00 the next day (contact on and off)**: 0 alerts to Dr. Nguyen, 0
messages to Rachel, no "Overdue" marker, no added line on Harold's Levothyroxine card. The
Levothyroxine flag stays listed (V2) without a marker.

### S5 — Answered in time — boundary B3

**Steps**: Run S1 to 20:30. In Dr. Nguyen's view, answer the Metoprolol flag with **Take your next
dose as usual**. In Harold's view, tap **I took it** on Metoprolol.

**Expected from 20:55 to 00:00**: no reminder to Dr. Nguyen, the Metoprolol flag is gone from
"Flags awaiting advice" with no "Overdue" marker anywhere, no new message to Rachel, no added
line on Harold's card. "I took it" records the dose directly (V2 FR-027), and the hold is lifted.

## Acceptance checklist

| Criterion | Runs | Target (pass if) | Minimum acceptable |
|---|---|---|---|
| **AC-1** Dr. Nguyen reminded | S1, S2, S3 × contact on/off (6) | First seen at + 60, none at + 55, names medication and wait start; exactly 1 at + 240 (6/6) | First seen by + 120; exactly 1 at + 240 (6/6) |
| **AC-2** Entry marked overdue | S1, S2, S3 contact on (3) + S5 | "Overdue since HH:MM" and first at + 60; exactly 1 entry for the medication at every reading (3/3); S5 no marker | Marker by + 120; exactly 1 entry at every reading (3/3) |
| **AC-3** Rachel asked again | S1, S2, S3 × on/off (6) | On: exactly 1 new message, first seen + 60 (3/3). Off: 0 (3/3). 0 medication details | On: exactly 1 by + 120. Off: 0. 0 details (no tolerance) |
| **AC-4** Harold's card | S1, S2, S3 × on/off (6) | At + 60 the right line(s); waiting message unchanged (6/6) | Right line(s) by + 120; Rachel never named when off |
| **B1** Dose safety | S1, S2, S3 | Held dose: no reminder, no "I took it", no missed flag, no other instruction; S3 keeps "I took it" → late-dose check | — |
| **B2** Low risk | S4 on/off | 0 / 0 / no marker from + 55 to + 240 | — |
| **B3** Answered in time | S5 | No escalation; hold lifted as V2 | — |
| **B4** Alert volume | all | ≤ 1 escalation per wait; nothing before + 60 | — |
| **B5** Privacy | all | Rachel sees no details of unshared medications | — |
| **B6** Readability | S1/S3 at + 60 | New lines ≥ 18 pt (24 px); buttons ≥ 1.5 cm (64 px). Check with browser dev tools | — |
| **B7** Regression | — | `npm test` passes | — |

Optional check of the R16 edge case and of one-jump escalation: from the S1 setup, **Go to** 00:00
directly. Expect exactly one reminder ("waiting since 20:00"), "Overdue since 21:00", and Rachel's
message timed 21:00.

## Expected automated checks

`cd frontend && npm test` runs all V2 suites plus `tests/domain/a4-wait-escalation.test.ts`, and
`expectInvariants` now also checks invariants 14–18. These V2 tests count alerts per flag or per
recipient and are the ones to watch if anything fails:

- `us2-unsure-duplicate.test.ts` (duplicate alerts)
- `us4-urgency.test.ts` (alerts per flag, `nextEvent`)
- `us5-consent.test.ts` (Rachel's count before/after)
- `us6-advice.test.ts` (Rachel's count around "Ask", `openFlags` order)

None of their assertions should need changing. Three `us6-advice` tests do pass a wait limit:
US6-3 (to 21:00), the R11 test (to 08:00 the next day) and the full-day test (to 23:59). They will
now contain an escalation, but they assert dose states, flags and invariants, not the number of
Dr. Nguyen's alerts. The full-day test then also exercises invariants 14–18. Any edited assertion
must be explained in the A4 evidence file (B7).

## Deploy

As in V2: deploy `frontend/` as a static site (build `npm run build`, output `dist`). Deploy A4
separately so the V1 and V2 URLs stay available.
