# Quality requirement (Step 3)

Each member pastes sections 1 to 3 as the first message of the Claude Code session. They stand
alone, because in the discarded-spec mode the agent can't see the spec or the goal model.

## 1. Selected change request

| Field | Value |
| --- | --- |
| ID | A4-CR-2 |
| From | Rachel, Harold's daughter and safety contact |
| Request | "If Dr. Nguyen doesn't get back to Dad, his blood thinner just sits on hold and he waits, maybe all day. Nobody gets told that he is still waiting." |
| Stated reason | An important dose that stays on hold with no answer can leave Harold without his medication for hours while everyone assumes someone else is handling the problem. |
| Classification | Change of intent. V2 holds the dose "until Dr. Nguyen's advice arrives" and doesn't say what happens if she never answers. |

**V2 behavior the change builds on (keep it unless this file says otherwise):**

- After "Yes, I took another" or "I'm not sure", the medication's **next dose is held**: no
  reminder, no "I took it" button, no missed flag, and only a waiting message on Harold's card
  (FR-008, FR-009).
- For a missed high-risk dose, "I took it" opens the late-dose check. **Ask Dr. Nguyen** records
  nothing and sends her one urgent "advice requested" alert. The card keeps "I took it", which
  opens the check again (FR-015).
- A high-risk flag sends **one** urgent alert to Harold and to Dr. Nguyen. If Rachel is the safety
  contact, she gets **one** "Please check in with Harold." message with no medication details
  (FR-016, FR-021). Low-risk flags only notify Harold (FR-017).
- Dr. Nguyen's "Flags awaiting advice" list has one entry per open flag (FR-024). Only her advice
  resolves a flag and lifts a hold (FR-027). The app never gives dosing advice (FR-028).
- After those first alerts, nothing else happens, however long Harold waits.

## 2. Requirement

**Refinement:**

1. *Stakeholder:* "His blood thinner just sits on hold and he waits, maybe all day. Nobody gets
   told that he is still waiting."
2. *Softgoal:* minimize the time Harold waits for advice (G-45).
3. *Behavior:* when a high-risk wait goes on too long, the people who can help learn that Harold
   is **still** waiting. The app doesn't decide for them.
4. *Testable:* after **60 minutes** without advice, Dr. Nguyen is reminded once and her entry is
   marked overdue. Rachel is asked to check in once, as safety contact only. Harold's card says who
   was told. The dose stays held.

**Definitions:**

- A **high-risk wait** applies to high-risk medications only. It starts at:
  - (a) the **due time** of a dose held by an open duplicate or unsure flag, or
  - (b) the moment Harold chooses **Ask Dr. Nguyen**.
- The wait ends when Dr. Nguyen gives advice on that flag.
- The **wait limit** is 60 min after the start (target), and at most 120 min (minimum acceptable).
- All times use the simulated clock in the demo bar.

**QR-1 (A4-CR-2):**

> WHEN a high-risk wait reaches the wait limit with no advice from Dr. Nguyen,
> THE SYSTEM SHALL, once per wait and in the same update:
> 1. send Dr. Nguyen one urgent reminder naming the medication and saying Harold has been waiting
>    since HH:MM;
> 2. mark the flag's **existing** entry in "Flags awaiting advice" as overdue since HH:MM and move
>    it to the top, without adding an entry;
> 3. if Rachel is the safety contact, send her one more "Please check in with Harold." message with
>    no medication details;
> 4. add "Dr. Nguyen has been reminded." to that medication's card in Harold's view, plus "Rachel
>    has been asked to check in." when she is the safety contact.
>
> The escalation SHALL NOT release a held dose, show a reminder or "I took it" for it, raise a
> missed flag for it, or give any dosing instruction. Once Dr. Nguyen answers, the wait ends as in
> V2, and the overdue marker and Harold's line disappear.

## 3. Acceptance criteria

**Setup (manual).** Run the app (deployed build, or `cd frontend && npm run dev`) in a desktop
browser. Switch views with the role buttons and move time with the demo bar. Start every scenario
with **Reset demo** (06:45). For "contact on" runs, tick **Rachel is my safety contact** in
Harold's view straight after the reset. For "contact off" runs, leave it unticked. Each scenario
confirms the other high-risk doses, so that their missed-dose alerts don't add noise.

| Scenario | Steps | Wait start |
| --- | --- | --- |
| **S1** Held after duplicate | Go to 08:00. Tap **I took it** on Warfarin and on Metoprolol. +5 min. Tap **I took it** on Metoprolol and choose **Yes, I took another**. | 20:00 (Metoprolol held) |
| **S2** Held after unsure | Go to 08:00. Tap **I took it** on Warfarin. Go to 08:10. Tap **I'm not sure** on Metoprolol. | 20:00 (Metoprolol held) |
| **S3** Ask Dr. Nguyen | Go to 08:00. Tap **I took it** on Metoprolol. Go to 09:15. Tap **I took it** on Warfarin, then **Ask Dr. Nguyen**. | 09:15 |
| **S4** Low risk | Go to 07:05. Tap **I'm not sure** on Levothyroxine. Go to 08:00 and confirm Warfarin and Metoprolol. Go to 20:00 and confirm Metoprolol and Atorvastatin. Use **+1 h** to reach 07:00 the next day. Right after the 08:00 reading, confirm that day's Warfarin and Metoprolol. | 07:00 next day |
| **S5** Answered in time | Run S1 to 20:30. In Dr. Nguyen's view, answer the Metoprolol flag with **Take your next dose as usual**. In Harold's view, tap **I took it** on Metoprolol. | 20:00 |

**Readings:** from wait start + 55 min, step **+5 min** to + 120 min, then go to + 240 min. The
**first-seen time** is the first reading at which the behavior appears. Low-risk missed entries
for Levothyroxine (07:30) and Atorvastatin (22:00) are background, and the criteria ignore them.

**Shared boundaries.** Every criterion must keep all of these:

- **B1 Dose safety (FR-008, FR-009, FR-015, FR-028):**
  - In S1 and S2, the held dose stays held: no reminder, no "I took it", no missed flag, and no
    instruction other than the V2 waiting message.
  - In S3, the card keeps V2's "I took it" button, which opens the late-dose check again.
- **B2 Low risk unchanged (FR-017):** in S4, contact on and off, there are 0 Dr. Nguyen alerts, 0
  Rachel messages and no overdue marker from + 55 to + 240 min.
- **B3 Answered in time (FR-027):** in S5 there's no escalation of any kind, and the advice lifts
  the hold as in V2.
- **B4 Alert volume (G-31):** at most one escalation per wait, and nothing before + 60 min.
- **B5 Privacy (FR-019, FR-021, FR-022):** Rachel never sees medication details except for
  medications Harold shared.
- **B6 Readability (FR-006):** new text in Harold's view is at least 18 pt, and buttons are at
  least 1.5 cm high.
- **B7 Regression:** `cd frontend && npm test` passes. Any edited assertion in an existing test is
  explained in the evidence file.

### AC-1: Dr. Nguyen is reminded

- **What is measured:** urgent alerts in Dr. Nguyen's view, created by the system on its own for a
  high-risk wait. The seed data gives Warfarin and Metoprolol 60-min windows.
- **How:** **manual.** Run S1, S2 and S3 with contact on and off (6 runs). Record the first-seen
  time of the reminder and the number of reminders at + 240 min.
- **Target:** in 6 of 6 runs, first seen at + 60 min (none at + 55), naming the medication and the
  wait start, with exactly 1 reminder at + 240.
- **Minimum acceptable:** in 6 of 6 runs, first seen by + 120 min, with exactly 1 at + 240.
- **Boundary:** B1–B4 and B7. The quality that must not get worse is alert volume (B4).

### AC-2: The existing entry is marked overdue

- **What is measured:** the waiting flag's entry in Dr. Nguyen's "Flags awaiting advice" list.
- **How:** **manual.** Run S1, S2 and S3 with contact on. At each reading, count the entries for the
  waiting medication and note the first entry. In S5, check that the answered flag leaves the list
  as in V2 and has no overdue marker anywhere.
- **Target:** at + 60 min, the entry shows "overdue since HH:MM" and is first in the list, with
  exactly 1 entry for that medication at every reading (3 of 3 runs).
- **Minimum acceptable:** the marker appears by + 120 min, with exactly 1 entry at every reading
  (3 of 3 runs).
- **Boundary:** B1–B4. The quality that must not get worse is Dr. Nguyen's effort to answer flags
  (A4-CR-1): no new or duplicate entry, and every open flag is still listed as in V2 (FR-024).

### AC-3: Rachel is asked to check in again

- **What is measured:** "Safety messages" in Rachel's view.
- **How:** **manual.** Run S1, S2 and S3 with contact on and off (6 runs). Count Rachel's messages
  at + 55 and + 120 min, and read every new message for medication name, dose, time or reason.
- **Target:** contact on: exactly 1 new message, first seen at + 60 min (3 of 3 runs). Contact off:
  0 (3 of 3). 0 medication details.
- **Minimum acceptable:** contact on: exactly 1 new message by + 120 min (3 of 3). Contact off: 0
  (3 of 3). 0 medication details. There is no tolerance on privacy.
- **Boundary:** B2, B4 and B5. The quality that must not get worse is privacy (B5). Harold can
  still switch the safety contact on and off (FR-020).

### AC-4: Harold's card says who was told

- **What is measured:** the waiting medication's card in Harold's view.
- **How:** **manual.** Run S1, S2 and S3 with contact on and off (6 runs). Read the card at + 55 and
  + 120 min.
- **Target:** at + 60 min, "Dr. Nguyen has been reminded.", plus "Rachel has been asked to check
  in." when contact is on (6 of 6 runs). The waiting message is unchanged.
- **Minimum acceptable:** the right line(s) by + 120 min (6 of 6 runs). Rachel is never named when
  contact is off.
- **Boundary:** B1, B3 and B6. The qualities that must not get worse are readability (B6) and no
  dosing advice from the app (B1). Harold's existing alerts keep their V2 wording.

## 4. Supporting analysis

**Fault tree** for timeliness of the advice loop. Top event: *Harold's high-risk dose stays
unresolved for the day.* We built it from the V2 code and the `analysis.md` reproduction, in which
Warfarin was held for about 40 h with no second alert.

```mermaid
flowchart TD
  TOP["TOP: Harold's high-risk dose stays unresolved for the day"]
  G0{{AND}}
  TOP --- G0
  A["A. Harold can't act alone<br/>(hold by design, G-20)"]
  B1["B1. Dr. Nguyen doesn't answer"]
  B2["B2. Nobody prompts her"]
  G0 --- A & B1 & B2
  G1{{OR}}
  B1 --- G1
  B1a["B1a. One alert, never repeated → AC-1"]
  B1b["B1b. Entry looks like all others → AC-2"]
  B1c["B1c. She is unavailable → residual"]
  G1 --- B1a & B1b & B1c
  G2{{AND}}
  B2 --- G2
  B2a["B2a. Rachel not told he's still waiting → AC-3"]
  B2b["B2b. Harold doesn't know anyone was told → AC-4"]
  G2 --- B2a & B2b
```

**Minimal cut sets:** {A, B1x, B2a, B2b} for x = a, b or c.

- **A is kept on purpose.** Releasing the hold on a timer would be the app giving dosing advice,
  and it brings back the double-dose risk (FR-028, G-20). This is the rejected alternative.
- **B1a and B1b** are removed by AC-1 and AC-2. B1 can still happen through B1c, because the
  prototype has no backup pharmacist.
- **B2a and B2b** are removed by AC-3 and AC-4. Removing either one is enough to cut B2, since its
  gate is AND. Once B2 is cut, Rachel can phone the pharmacy even when B1c holds.

The limit is 60 min because the app already treats an unheld high-risk dose as missed once its
60-min window closes (FR-011).

## 5. Assumptions

| Assumption | Reason | Evidence that would overturn the assumption |
| --- | --- | --- |
| Target limit 60 min | Matches the 60-min window after which a high-risk dose counts as missed (FR-011). A missed blood thinner is the high-risk case (T3:57, T3:59). | Dr. Nguyen gives a different clinical limit, or wants the limit to follow each medication's window. |
| Minimum limit 120 min | Still within the same morning or evening. "All day" is clearly too late. | Rachel says 2 h is already too late, or Dr. Nguyen can't answer within 2 h even when reminded. |
| High-risk medications only | The request is about a blood thinner. Low-risk flags never alert others (FR-017). | Dr. Nguyen wants low-risk holds escalated too. |
| A held dose's wait starts at its due time | Before the due time, Harold isn't blocked. | Harold or Rachel say the worry starts when the flag is raised. |
| "I already took it" isn't a wait | Nothing is held, and only Dr. Nguyen's review remains. | Dr. Nguyen wants those requests escalated too. |
| One escalation per wait | Keeps alerts rare (G-31) and Dr. Nguyen's list short (A4-CR-1). | The single reminder is also ignored in use. |

## 6. Trade-off

**Harold's independence and a quiet app (G-31) gave ground**, along with a little of Rachel's
distance from his medication (G-30). After 60 min, Rachel learns that something is still
unresolved, though not what it is, and Dr. Nguyen gets one more alert.

- **Harold** chose Rachel as safety contact. Without that choice she gets nothing. He would rather
  wait for proper advice than guess (T1:44), and the change keeps that.
- **Rachel** already phones Dr. Nguyen when Harold can't remember an important dose (F2:22,
  F2:34). The change tells her when to do it.
- **Dr. Nguyen** gets at most one reminder per wait, for high-risk medications only, on the entry
  she already has.

Dose safety was **not** traded. The hold is never released on a timer (G-20, FR-028), so Harold may
still wait past the limit if Dr. Nguyen is unavailable (B1c). We accept this because a released
Warfarin dose risks the double dose that put him in hospital (T2:14).

## 7. Baseline on Prototype V2

Measured on tag `v2` (`362ae19`). `frontend/` on `main` is identical to the tag.

- **Replay:** S1–S5 through the V2 functions that feed each screen (`haroldView`, `nguyenView`,
  `rachelView`, driven by `tick` and the action functions), in 5-min steps. The first replay
  showed that S4 and S5 raised unrelated high-risk missed flags. We added the extra confirmations
  in §3 to remove them.
- **Browser:** we repeated S1 and S3, contact on and off, in the deployed V2
  (https://medsafety-v2.vercel.app/) in Chromium. Every reading matched the replay. This check
  also showed that S3 keeps the "I took it" button, which is now part of B1.
- **Screenshots:** in [`baseline/`](baseline/), named
  `<scenario>-contact-<on|off>-plus<minutes>-<view>.png`.

| Criterion | Result on V2 | Passes? | Evidence |
| --- | --- | --- | --- |
| AC-1 | Only the original flag-time alerts (S1 08:05, S2 08:10, S3 09:00 and 09:15). **0 reminders** at + 60, + 120 and + 240 (0 of 6 runs). | **No** | [`s1-contact-on-plus60-drnguyen.png`](baseline/s1-contact-on-plus60-drnguyen.png), replay |
| AC-2 | 1 entry per scenario, identical text from + 55 to + 240, **no overdue marker**. It stays second, after Levothyroxine's entry. | **No** | [`s1-contact-on-plus120-drnguyen.png`](baseline/s1-contact-on-plus120-drnguyen.png), replay |
| AC-3 | Contact on: only the flag-time message. **0 new messages** (0 of 3). Contact off: 0 messages. | **No** | [`s1-contact-on-plus60-rachel.png`](baseline/s1-contact-on-plus60-rachel.png), replay |
| AC-4 | Only the waiting message, unchanged from + 55 to + 240. **No line about who was told** (0 of 6). | **No** | [`s3-contact-on-plus60-harold.png`](baseline/s3-contact-on-plus60-harold.png), replay |
| B1–B7 | All hold: held doses have no reminder or confirm button, S3 keeps "I took it", S4 and S5 show no extra alerts, and `npm test` passes (58/58). | Holds | Replay, `npm test` |

V2 fails every criterion. The boundaries already hold, which is expected, because they describe
what must not change.
