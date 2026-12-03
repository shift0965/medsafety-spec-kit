# Contract: User Interface Views (A4-CR-2 changes)

**Feature**: [../spec.md](../spec.md) | **Base contract**: [`specs/001-dose-safety-alerts/contracts/ui-views.md`](../../001-dose-safety-alerts/contracts/ui-views.md)

Only the changes are listed. Every other element, label and interaction is as in V2.

## Harold's view (patient, large print)

| Element | Change | Interaction | FR |
|---|---|---|---|
| Medication card | Under V2's waiting message, one line per item in `escalationLines`: "Dr. Nguyen has been reminded." and, when Rachel was asked, "Rachel has been asked to check in." Same large-print size as the waiting message (≥ 24 px ≈ 18 pt). Lines disappear once Dr. Nguyen's advice resolves the flag | none (status text only; no new buttons) | FR-034, FR-036, FR-006 |
| Medication card (held dose, S1/S2) | Unchanged. Still no reminder, no "I took it", no missed flag, and only the waiting message as an instruction | — | FR-035 |
| Medication card (asked, S3) | Unchanged. Still "I took it", which opens the late-dose check ("Ask Dr. Nguyen" / "I already took it") | as V2 | FR-035, FR-015 |
| Alerts | Unchanged. No new alert for Harold, and existing alerts keep their V2 wording | as V2 | R18 |

## Dr. Nguyen's view (community pharmacist)

| Element | Change | Interaction | FR |
|---|---|---|---|
| Urgent alerts | New urgent alert: "Reminder: Harold is still waiting for your advice on <Medication> — waiting since HH:MM", time = overdue time | mark read (as V2) | FR-031 |
| Flags awaiting advice | Escalated entry shows "Overdue since HH:MM" (visually emphasized) and is listed first. Several overdue entries are ordered earliest first. No entry is added. Every open flag is still listed once. Answering works exactly as in V2 and removes the entry | four advice buttons (as V2) | FR-032, FR-024, FR-025 |

## Rachel's view (family)

| Element | Change | Interaction | FR |
|---|---|---|---|
| Safety messages | When she is the safety contact at escalation time: one more "Please check in with Harold." with its time, identical in wording and content to V2's message (no medication name, dose, time or reason). Nothing when she is not the safety contact | mark read (as V2) | FR-033, FR-021 |
| Shared medications | Unchanged. A held dose still shows "On hold (HH:MM)" only if Harold shared that medication | — | FR-022 |

## Demo bar

| Element | Change | FR |
|---|---|---|
| **Next event** | Also stops at a pending wait limit, so the escalation time can be reached in one click | R21 |
| **Reset demo** | Unchanged. Also clears waits and escalations, and starts at 06:45 | spec edge case |

## Wording rules (added)

- The app still never tells Harold to take, skip or double a dose. The escalation lines say only
  who was told (FR-035, FR-028).
- Rachel's escalation message uses V2's exact check-in wording, with no medication words (B5).
- Times are shown as HH:MM of the simulated clock, also across midnight.
