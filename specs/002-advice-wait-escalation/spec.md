# Feature Specification: Escalate a High-Risk Wait for Advice (A4-CR-2)

**Feature Branch**: `a4-accumulated-aden` (spec folder `002-advice-wait-escalation`)

**Created**: 2026-12-02

**Status**: Draft

**Input**: User description: "A4-CR-2 from Rachel: 'If Dr. Nguyen doesn't get back to Dad, his blood
thinner just sits on hold and he waits, maybe all day. Nobody gets told that he is still waiting.'
Quality requirement QR-1 and acceptance criteria AC-1 to AC-4 with shared boundaries B1 to B7."

**Builds on**: `specs/001-dose-safety-alerts/spec.md` (V2). Every V2 requirement (FR-001 to FR-022,
FR-024 to FR-028) stays in force unless this spec says otherwise. New requirements continue the
numbering at FR-029 so identifiers stay unique across both specs (Constitution Principle I).

**Source model**: `docs/goal-model.md`. Evidence codes refer to the interview transcripts (T1 Harold,
T2 Rachel, T3 Dr. Nguyen), the follow-up interviews (F1 Harold, F2 Rachel) and change request
A4-CR-2 (Rachel).

## Change summary

- **Change request:** A4-CR-2, from Rachel, Harold's daughter and safety contact.
- **Classification:** change of intent. V2 holds a dose "until Dr. Nguyen's advice arrives" (FR-008,
  FR-009) but does not say what happens if she never answers. After the first alerts, nothing
  else happens, however long Harold waits.
- **Stated reason:** an important dose that stays on hold with no answer can leave Harold without
  his medication for hours, while everyone assumes someone else is handling the problem.
- **Refinement:** stakeholder statement → softgoal *minimize the time Harold waits for advice*
  (G-45, new) → behavior: when a high-risk wait goes on too long, the people who can help learn
  that Harold is **still** waiting, and the app doesn't decide for them → testable: after 60 minutes
  without advice, Dr. Nguyen is reminded once and her entry is marked overdue, Rachel is asked to
  check in once (safety contact only), Harold's card says who was told, and the dose stays held.
- **Resolves:** the V2 open question "if Dr. Nguyen doesn't answer, Harold keeps waiting. What
  should happen?" (001 spec Assumptions and Conflict table; goal model §6).
- **Unchanged:** who may give advice, the advice list, how advice resolves a flag and lifts a hold
  (FR-025 to FR-027), and the rule that the app never gives dosing advice (FR-028).

## Definitions

- **High-risk wait**: a period in which Harold is waiting for Dr. Nguyen's advice on an open flag
  for a **high-risk** medication. It starts at:
  - (a) the **due time** of a dose held by an open duplicate or unsure flag (FR-008, FR-009), or
  - (b) the moment Harold chooses **Ask Dr. Nguyen** on a missed high-risk dose (FR-015).
- **End of a wait**: the wait ends when Dr. Nguyen gives advice on that flag (FR-027).
- **Wait limit**: 60 minutes after the wait starts (target). The minimum acceptable is at most
  120 minutes after the start.
- **Escalation**: the set of effects in FR-031 to FR-034, produced once when a wait reaches the wait
  limit.
- **Clock**: all times use the prototype's simulated clock, which evaluators move with the demo
  controls.

## User Scenarios & Testing *(mandatory)*

All scenarios start from **Reset demo** (06:45). "Contact on" means Harold ticks **Rachel is my safety
contact** straight after the reset; "contact off" means it stays unticked. In each scenario the other
high-risk doses are confirmed so that their missed-dose alerts don't add noise. Low-risk missed
entries for Levothyroxine (07:30) and Atorvastatin (22:00) are background and are ignored.

| Scenario | Steps | Wait start |
| --- | --- | --- |
| **S1** Held after duplicate | Go to 08:00. Tap **I took it** on Warfarin and on Metoprolol. +5 min. Tap **I took it** on Metoprolol and choose **Yes, I took another**. | 20:00 (Metoprolol held) |
| **S2** Held after unsure | Go to 08:00. Tap **I took it** on Warfarin. Go to 08:10. Tap **I'm not sure** on Metoprolol. | 20:00 (Metoprolol held) |
| **S3** Ask Dr. Nguyen | Go to 08:00. Tap **I took it** on Metoprolol. Go to 09:15. Tap **I took it** on Warfarin, then **Ask Dr. Nguyen**. | 09:15 |
| **S4** Low risk | Go to 07:05. Tap **I'm not sure** on Levothyroxine. Go to 08:00 and confirm Warfarin and Metoprolol. Go to 20:00 and confirm Metoprolol and Atorvastatin. Use **+1 h** to reach 07:00 the next day. Right after the 08:00 reading, confirm that day's Warfarin and Metoprolol. | 07:00 next day |
| **S5** Answered in time | Run S1 to 20:30. In Dr. Nguyen's view, answer the Metoprolol flag with **Take your next dose as usual**. In Harold's view, tap **I took it** on Metoprolol. | 20:00 |

**Readings**: from wait start + 55 min, step +5 min up to + 120 min, then go to + 240 min. The
**first-seen time** is the first reading at which a behavior appears.

### User Story 1 - Dr. Nguyen learns that Harold is still waiting (Priority: P1)

When Harold has waited 60 minutes for advice on a high-risk medication, Dr. Nguyen gets one urgent
reminder that names the medication and says since when Harold has been waiting. The flag's existing
entry in her "Flags awaiting advice" list is marked overdue and moves to the top, so she can see
which answer is most urgent without a second entry for the same flag.

**Why this priority**: Dr. Nguyen is the only person who can end the wait (FR-027). If she does not
know the wait is overdue, Harold may go without an important dose for hours (A4-CR-2; T1:44;
F2:22, F2:34).

**Independent Test**: Run S1, S2 and S3 and read Dr. Nguyen's view at each reading. Check the
first-seen time of the reminder, its content, the number of reminders at + 240 min, and the
position, marker and count of the flag's entry.

**Goals**: G-45 (new), G-19, G-24, G-31

**Acceptance Scenarios**:

1. **Given** S1 (Metoprolol's 20:00 dose held after a duplicate), **When** the clock reads 20:55,
   **Then** Dr. Nguyen has no reminder about the wait and the Metoprolol entry has no overdue
   marker. *(FR-030, FR-037)*
2. **Given** S1, **When** the clock reaches 21:00 without advice, **Then** Dr. Nguyen receives
   exactly one urgent reminder that names Metoprolol and says Harold has been waiting since 20:00,
   and the existing Metoprolol entry shows "overdue since 21:00" at the top of "Flags awaiting
   advice". *(FR-030, FR-031, FR-032)*
3. **Given** S1 after the escalation, **When** the clock reaches 00:00 (+ 240 min), **Then**
   Dr. Nguyen still has exactly one reminder for this wait and there is exactly one Metoprolol
   entry in the list. *(FR-032, FR-037)*
4. **Given** S2 (Metoprolol's 20:00 dose held after "I'm not sure"), **When** the clock reaches
   21:00 without advice, **Then** the same reminder and overdue marker appear as in scenario 2.
   *(FR-029, FR-030)*
5. **Given** S3 (Harold chose **Ask Dr. Nguyen** on Warfarin at 09:15), **When** the clock reaches
   10:15 without advice, **Then** Dr. Nguyen receives one urgent reminder naming Warfarin and
   saying Harold has been waiting since 09:15, and the existing Warfarin entry shows "overdue since
   10:15" at the top of the list. *(FR-029, FR-031, FR-032)*
6. **Given** any escalated wait, **When** Dr. Nguyen gives advice on that flag, **Then** the flag is
   resolved and leaves the list of flags awaiting advice as in V2, with no overdue marker anywhere.
   *(FR-036)*

---

### User Story 2 - Harold's card says who has been told (Priority: P2)

While Harold waits, the card for the waiting medication keeps V2's waiting message. Once the wait
is escalated, the card also says "Dr. Nguyen has been reminded." and, when Rachel is his safety
contact, "Rachel has been asked to check in." Harold knows that people have been told, and the app
still gives him no dosing instruction.

**Why this priority**: It tells Harold that someone is handling the problem (A4-CR-2: "nobody gets
told"). It is P2 because it depends on the escalation in Story 1.

**Independent Test**: Run S1, S2 and S3 with contact on and off. Read the waiting medication's card
at + 55 and + 120 min and check the added lines, the waiting message and the buttons.

**Goals**: G-45 (new), G-20, G-36, G-31

**Acceptance Scenarios**:

1. **Given** S1 with contact on, **When** the clock reads 20:55, **Then** the Metoprolol card shows
   only V2's waiting message, with no added line. *(FR-034, FR-037)*
2. **Given** S1 with contact on, **When** the clock reaches 21:00, **Then** the Metoprolol card
   still shows "Waiting for Dr. Nguyen's advice" and adds "Dr. Nguyen has been reminded." and
   "Rachel has been asked to check in.", and it shows no reminder, no "I took it" button and no
   other instruction. *(FR-034, FR-035)*
3. **Given** S1 with contact off, **When** the clock reaches 21:00, **Then** the card adds only "Dr.
   Nguyen has been reminded." and never names Rachel. *(FR-034)*
4. **Given** S3 with contact on, **When** the clock reaches 10:15, **Then** the Warfarin card adds
   both lines, keeps V2's waiting message, and keeps V2's "I took it" button, which opens the
   late-dose check again. *(FR-034, FR-035)*
5. **Given** an escalated wait, **When** Dr. Nguyen gives advice, **Then** the added lines disappear
   and the card shows the advice as in V2. *(FR-036)*
6. **Given** the added lines are showing, **When** they are measured on the tablet, **Then** their
   text is at least 18 pt equivalent, and any button on the card is at least 1.5 cm high. *(FR-034,
   FR-006)*

---

### User Story 3 - Rachel is asked to check in again (Priority: P2)

If Rachel is Harold's safety contact, she gets one more "Please check in with Harold." message when
his wait becomes overdue. Like V2's message, it contains no medication name, dose, time or reason.
If she is not his safety contact, she gets nothing.

**Why this priority**: Rachel asked for the change and can check on her father (A4-CR-2; F2:22,
F2:34), but consent stays a hard constraint (C2), so she gets only what Harold allowed. P2 because
the core loop between Harold and Dr. Nguyen works without her.

**Independent Test**: Run S1, S2 and S3 with contact on and off. Count Rachel's safety messages at
+ 55 and + 120 min and read each new message for medication details.

**Goals**: G-45 (new), G-42, G-30, G-33

**Acceptance Scenarios**:

1. **Given** S1 with contact on, **When** the clock reads 20:55, **Then** Rachel has only the
   "Please check in with Harold." message sent when the duplicate was flagged (V2, FR-021).
   *(FR-033, FR-037)*
2. **Given** S1 with contact on, **When** the clock reaches 21:00, **Then** Rachel has exactly one
   new "Please check in with Harold." message, with no medication name, dose, time or reason.
   *(FR-033)*
3. **Given** S1, S2 or S3 with contact off, **When** the wait is escalated, **Then** Rachel receives
   nothing. *(FR-033)*
4. **Given** S3 with contact on, **When** the clock reaches 10:15, **Then** Rachel has exactly one
   new check-in message and still sees no detail about Warfarin, which is not shared. *(FR-033,
   FR-022)*

---

### User Story 4 - Nothing escalates when it shouldn't (Priority: P1)

The escalation must not add noise or weaken V2's safety rules. Low-risk waits never escalate. A wait
that Dr. Nguyen answers within 60 minutes never escalates. No wait escalates before 60 minutes or
more than once. Escalation never releases a held dose or tells Harold what to take.

**Why this priority**: These boundaries protect Harold's safety (FR-008, FR-009, FR-015, FR-028), his
independence and the alert volume (G-31), and Rachel's privacy (C2). A breach here would make the
change unsafe even if Stories 1 to 3 pass.

**Independent Test**: Run S4 (contact on and off) and S5, read all three views from + 55 to
+ 240 min, and run the existing automated checks.

**Goals**: G-31, G-25, G-20, G-18, G-30

**Acceptance Scenarios**:

1. **Given** S4 (Levothyroxine, low risk, held after "I'm not sure"), contact on or off, **When** the
   clock moves from 07:55 to 11:00 the next day, **Then** Dr. Nguyen gets no alert, Rachel gets no
   message, and no entry shows an overdue marker. *(FR-029, FR-038)*
2. **Given** S5 (Metoprolol answered at 20:30 with "Take your next dose as usual"), **When** the
   clock moves from 20:55 to 00:00, **Then** there is no reminder to Dr. Nguyen, no overdue marker,
   no new message to Rachel and no added line on Harold's card, and the hold was lifted as in V2.
   *(FR-036, FR-037)*
3. **Given** S1 or S2 at any reading, **When** Harold views Metoprolol, **Then** the held dose shows
   no reminder, no "I took it" button, no missed flag and no instruction other than V2's waiting
   message, before and after the escalation. *(FR-035)*
4. **Given** any escalated wait, **When** the clock is moved straight from + 55 min to + 240 min in
   one jump, **Then** exactly one escalation has happened, and the reminder still names the wait
   start. *(FR-030, FR-037)*
5. **Given** the existing V2 behavior, **When** the existing automated checks are run, **Then** they
   all pass, and any changed check is explained in the evidence file. *(SC-008)*

---

### Edge Cases

- **Clock jumps past the wait limit** (e.g. **+1 h** or a direct jump to + 240 min): the escalation
  happens once, at the first update at or after the wait limit. "Waiting since" shows the wait
  start and "overdue since" shows the wait limit (start + 60 min), not the time of the update.
- **Two waits open at once** (e.g. Metoprolol held and Warfarin asked about): each wait escalates
  on its own with its own reminder, marker and card lines. Overdue entries sit above entries that
  are not overdue, and the one overdue longest comes first.
- **Harold chooses Ask Dr. Nguyen again** on the same missed dose (S3): the wait keeps its first
  start time and is not restarted, and no second escalation is produced. V2's behavior for the
  repeated request itself is unchanged.
- **Harold chooses "I already took it" after asking** (S3): the dose is recorded "taken late" as in
  V2. The flag still awaits advice, so the wait continues and can still escalate, because only
  Dr. Nguyen's advice ends a wait.
- **Duplicate or unsure flag raised after the held dose's due time** (e.g. the next dose is already
  due when Harold chooses "Yes, I took another"): the wait starts when the flag is raised, i.e. at
  the later of the due time and the flag time. Escalation never comes before Harold has waited
  60 minutes (B4). Added during planning (research R16).
- **Held dose already confirmed before the flag** (confirmed early): Harold is not waiting for that
  dose, so there is no wait for it.
- **Missed high-risk dose that Harold does not ask about**: there is no wait. V2's missed-dose
  alerts are the only messages (Harold is not waiting for advice until he asks).
- **Harold changes the safety-contact setting during a wait**: Rachel's message and Harold's
  "Rachel has been asked to check in." line follow the setting at the moment of escalation.
  Turning the setting on afterwards does not send a late message. Turning it off afterwards does
  not withdraw a message already sent.
- **Advice arrives after the escalation**: the wait ends as in V2. The overdue marker and Harold's
  added lines disappear, and the reminder and Rachel's message already sent are not withdrawn
  (consistent with FR-027).
- **Dr. Nguyen changes the medication's risk level during a wait**: the wait follows the risk level
  of the flag, which is fixed when the flag is raised (001 Key Entities). A wait on a flag raised
  as high-risk still escalates.
- **Wait that crosses midnight** (S1 and S2 readings run to 00:00): times are shown as HH:MM of the
  simulated clock. The wait is unaffected by the date change.
- **Reset demo**: clears all waits, escalations, markers and added lines, as it clears the rest of
  the demo state.

## Requirements *(mandatory)*

### Functional Requirements

Each requirement lists its goal reference and evidence (Constitution Principle I). QR-1 (A4-CR-2)
is realized by FR-029 to FR-038.

**Waits**

- **FR-029**: System MUST start a high-risk wait (a) at the due time of a dose held by an open
  duplicate or unsure flag on a high-risk medication, and (b) at the moment Harold chooses **Ask
  Dr. Nguyen** on a missed high-risk dose. Low-risk flags MUST NOT start a wait. A wait MUST end
  only when Dr. Nguyen gives advice on that flag. *(G-45, G-20, G-24; A4-CR-2; T1:44; F2:22)*
- **FR-030**: WHEN a high-risk wait reaches the wait limit (60 minutes after its start) with no
  advice, System MUST escalate it once, producing FR-031 to FR-034 in the same update. It MUST NOT
  escalate before 60 minutes after the start. The target is to escalate at exactly 60 minutes; the
  minimum acceptable is no later than 120 minutes after the start. *(G-45, G-31; A4-CR-2)*

**Escalation**

- **FR-031**: The escalation MUST send Dr. Nguyen one urgent reminder that names the medication and
  says Harold has been waiting since the wait start (HH:MM). *(G-45, G-19, G-24; A4-CR-2;
  F2:34)*
- **FR-032**: The escalation MUST mark the flag's **existing** entry in Dr. Nguyen's "Flags awaiting
  advice" list as "overdue since HH:MM" (the wait limit) and move it to the top of the list. It
  MUST NOT add an entry. Every open flag MUST still be listed as in V2 (FR-024). *(G-45, G-19;
  A4-CR-2; A4-CR-1 effort to answer flags)*
- **FR-033**: If Rachel is the safety contact at the moment of escalation, the escalation MUST send
  her one more "Please check in with Harold." message with no medication name, dose, time or
  reason. If she is not, she MUST receive nothing. *(G-45, G-42, G-30; A4-CR-2; T3:33; C2)*
- **FR-034**: The escalation MUST add "Dr. Nguyen has been reminded." to the waiting medication's
  card in Harold's view, plus "Rachel has been asked to check in." only when FR-033 sent her a
  message. V2's waiting message and Harold's existing alerts MUST keep their V2 wording. The new
  text MUST meet FR-006 (at least 18 pt equivalent; buttons at least 1.5 cm high). *(G-45, G-36,
  G-31; A4-CR-2; F1:12, F1:41)*

**What must not change**

- **FR-035**: The escalation MUST NOT release a held dose, show a reminder or "I took it" for a held
  dose, raise a missed flag for a held dose, or give any dosing instruction. In a wait started by
  **Ask Dr. Nguyen**, the card MUST keep V2's "I took it" button, which opens the late-dose check
  again (FR-015). *(G-20, G-31; FR-008, FR-009, FR-015, FR-028; T1:44; F2:26)*
- **FR-036**: When Dr. Nguyen gives advice on an escalated flag, the wait MUST end as in V2
  (FR-027), the overdue marker and Harold's added lines MUST disappear, and the reminder and
  messages already sent MUST NOT be withdrawn. If advice is given before the wait limit, the
  escalation MUST NOT happen at all. *(G-18, G-19; FR-027; T1:44)*
- **FR-037**: System MUST produce at most one escalation per wait, however far or often the clock
  moves, and none before the wait limit. *(G-31; A4-CR-2; F1:6)*
- **FR-038**: Low-risk flags MUST keep V2 behavior (FR-017): no wait, no reminder to Dr. Nguyen, no
  message to Rachel and no overdue marker, whether Rachel is the safety contact or not. *(G-25,
  G-34; T3:59, T3:86)*

### Key Entities

- **Wait** (new): Harold's wait for advice on one open high-risk flag. Attributes: flag, start time,
  start reason (held dose or "Ask Dr. Nguyen"), wait limit (start + 60 min), escalated (yes/no) and
  escalation time, ended by advice (yes/no). At most one wait per flag.
- **Escalation reminder** (new kind of Alert): urgent, to Dr. Nguyen, for one wait. Content:
  medication name and "waiting since HH:MM".
- **Flag** (from 001): gains an overdue marker ("overdue since HH:MM") while its wait is escalated
  and unanswered. Risk level stays fixed when the flag is raised.
- **Alert / Notice** (from 001): Rachel's check-in message reuses V2's wording and content level
  ("check in" only).
- **Medication card** (Harold's view): gains the escalation lines listed in FR-034. The waiting
  message is unchanged.
- **Consent settings** (from 001): read at the moment of escalation to decide FR-033 and FR-034.

### Conflict and Overlap Decisions

Carried forward (Constitution Principle III).

| ID | Relationship | Decision in this spec | Rejected / open |
|---|---|---|---|
| A4-CR-2 vs. G-31 | Reminding people when Harold is still waiting (G-45) vs. alert volume and Harold's independence (G-31) | One escalation per wait, only for high-risk waits, only after 60 minutes (FR-030, FR-037, FR-038). No new alert to Harold, only a status line on his card. | Repeated reminders (e.g. every hour) rejected: they would raise alert volume. |
| A4-CR-2 vs. G-20 | Shortening the wait vs. "dose withheld until advised" | The app never releases a held dose or advises on its own (FR-035). It only tells the people who can help. | Auto-releasing the dose or showing generic advice after a timeout rejected: the app must not give dosing advice (FR-028). |
| A4-CR-2 vs. C2 | Rachel asked for the change vs. consent tiers | Rachel gets one more check-in message only as safety contact, with no medication details (FR-033). | Sending Rachel the medication name rejected (B5). The C2 open question (in-app opt-in as written consent) stays open. |
| A4-CR-2 vs. A4-CR-1 | Making the overdue flag stand out vs. Dr. Nguyen's effort to answer flags | Mark and move the existing entry, never add one (FR-032). | A separate "overdue" list or duplicate entry rejected. |
| V2 open question | "If Dr. Nguyen doesn't answer, Harold keeps waiting" (goal model §6) | Answered by this spec: escalate once at 60 minutes. | Whether to escalate further after a second period stays open. |

### Out of Scope

- Repeated or graduated escalation (a second reminder, escalating to another pharmacist or to
  emergency services).
- Any automatic change to a held dose, and any advice written by the app.
- Waits on low-risk medications, and escalation of missed high-risk doses Harold has not asked
  about.
- Real notifications (SMS, email, push), real patient data, and health-record integration
  (Constitution V).
- Changes to the advice list or to how advice resolves a flag (FR-025 to FR-027).

## Success Criteria *(mandatory)*

### Measurable Outcomes

Each criterion is checked by hand with the scenarios and readings above (AC-1 to AC-4). The target is
stated first, then the minimum acceptable.

- **SC-001 (AC-1, Dr. Nguyen reminded)**: In S1, S2 and S3 with contact on and off (6 runs), the
  reminder is first seen at + 60 min (none at + 55), names the medication and the wait start, and
  exactly 1 reminder exists at + 240 min, in 6 of 6 runs. *Minimum:* first seen by + 120 min, with
  exactly 1 at + 240 min, in 6 of 6 runs.
- **SC-002 (AC-2, entry marked overdue)**: In S1, S2 and S3 with contact on (3 runs), at + 60 min the
  waiting flag's entry shows "overdue since HH:MM" and is first in the list, with exactly 1 entry
  for that medication at every reading, in 3 of 3 runs. In S5, the answered flag leaves the list as
  in V2, with no overdue marker anywhere. *Minimum:* marker by + 120 min, exactly 1 entry at every
  reading, in 3 of 3 runs.
- **SC-003 (AC-3, Rachel asked again)**: In S1, S2 and S3, with contact on: exactly 1 new message,
  first seen at + 60 min (3 of 3 runs). Contact off: 0 new messages (3 of 3). New messages contain
  0 medication details. *Minimum:* contact on: exactly 1 new message by + 120 min (3 of 3); contact
  off: 0 (3 of 3); 0 medication details, with no tolerance.
- **SC-004 (AC-4, Harold's card)**: In S1, S2 and S3 with contact on and off (6 runs), at + 60 min
  the card shows "Dr. Nguyen has been reminded.", plus "Rachel has been asked to check in." when
  contact is on, and the waiting message is unchanged, in 6 of 6 runs. *Minimum:* the right line(s)
  by + 120 min in 6 of 6 runs. Rachel is never named when contact is off.
- **SC-005 (B1, dose safety)**: In S1 and S2 at every reading, the held dose shows 0 reminders, 0
  "I took it" buttons, 0 missed flags and 0 instructions other than the V2 waiting message. In S3,
  the card keeps V2's "I took it" button, which opens the late-dose check again.
- **SC-006 (B2 and B3, no unneeded escalation)**: In S4 (contact on and off) and S5, from + 55 to
  + 240 min: 0 alerts to Dr. Nguyen, 0 new messages to Rachel, 0 overdue markers and 0 added lines
  on Harold's card. In S5 the advice lifts the hold as in V2.
- **SC-007 (B4 and B5, volume and privacy)**: Across all runs, at most 1 escalation per wait and 0
  before + 60 min. Rachel sees 0 medication details except for medications Harold shared.
- **SC-008 (B6 and B7, readability and regression)**: The new text in Harold's view is at least 18 pt
  equivalent and buttons are at least 1.5 cm high. All existing automated checks pass, and any
  edited check is explained in the evidence file.

## Assumptions

- **Wait limit**: 60 minutes is the target, applied the same way to every high-risk medication. It
  is not set per medication by Dr. Nguyen (the seed data's 60-minute windows are a coincidence, not
  the source of the limit).
- **"Overdue since"** is the time the wait limit was reached (start + 60 min), even if the clock
  was moved past it in one jump. "Waiting since" is the wait start.
- **Ordering**: overdue entries come first, the one overdue longest at the top. The order of other
  entries is unchanged from V2.
- **Escalation is silent for Harold**: he receives no new alert, only the status lines on the card,
  so that his alert volume stays the same (G-31).
- **Rachel's message wording** is identical to V2's ("Please check in with Harold."), so her view
  can show two identical messages. Different wording was not requested.
- **The safety-contact setting** is read at the moment of escalation (see Edge Cases).
- **A repeated "Ask Dr. Nguyen"** does not restart the wait. **"I already took it"** after asking
  does not end the wait. Only advice ends a wait (FR-029). Team assumptions, to validate with
  Dr. Nguyen and Rachel.
- **G-45** ("minimize the time Harold waits for advice", softgoal, from A4-CR-2) is new and is
  defined in this spec. The team adds it to `docs/goal-model.md` and `docs/traceability.md`
  outside this change.
- **Open question**: if Dr. Nguyen still does not answer after the escalation (e.g. by + 240 min),
  should anything else happen? This spec deliberately stops at one escalation (B4). To ask
  Dr. Nguyen and Rachel.
- **Open question (C2, unchanged)**: whether an in-app opt-in counts as Harold's written consent for
  Rachel.

### Dependencies

- Starting a wait depends on V2 holds (FR-008, FR-009) and on "Ask Dr. Nguyen" (FR-015).
- Ending a wait depends on advice resolving a flag (FR-027).
- The overdue marker depends on Dr. Nguyen's list of open flags (FR-024).
- Rachel's message and Harold's Rachel line depend on the consent settings (FR-020, FR-021).
- The demonstration depends on the simulated clock and the **Reset demo** control.
