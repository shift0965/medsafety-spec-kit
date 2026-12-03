# Learning Log, Assignment 4

## 1. Change Impact and Prioritization (group)

We had four requests. CR-1: Dr. Nguyen's list shows repeat entries. CR-2: Harold's held blood thinner can wait all day and nobody is told. CR-3: the duplicate prompt is hard for Harold to read. CR-4: a record that wasn't saved still looks saved. For each one we found the quality behind it, reproduced it in V2, rated likelihood and criticality, and checked if V2 broke its spec (defect) or did what the spec said (change of intent). Only CR-1 worked exactly as specified. CR-2, CR-3 (wording and spacing) and CR-4 were changes of intent.

We picked CR-2 because it is High / Major. We reproduced it in a minute: Harold's Warfarin stayed held for about 40 hours with no second alert, and while a dose is held he can't take it at all. The V2 spec even lists "what if Dr. Nguyen doesn't answer?" as an open question. CR-3 is just as harmful but depends on Harold's eyesight, CR-4 needs storage to fail, and CR-1 only slows Dr. Nguyen down. CR-2 also pulled against consent and "the app never gives dosing advice", so we kept both: Rachel only gets the generic check-in, and the timer never releases the dose.

The hardest call was CR-4. Two open tabs could be normal tablet use (Medium, not Low), and if "store the time" in FR-004 means "keep it", CR-4 is a defect. We kept Low and change of intent because no interview mentions it, and either way it still ranks below CR-2.

## 2. Quality Requirement and Acceptance Criteria (group)

Rachel said "he waits, maybe all day" and "nobody gets told". We turned that into a softgoal, minimize the time Harold waits for advice (G-45), and then into a rule: after 60 minutes without advice, Dr. Nguyen is reminded once, her existing entry is marked overdue, Rachel is asked to check in once (only as safety contact), and Harold's card says who was told. We picked 60 minutes because the app already counts a high-risk dose as missed 60 minutes after it's due (FR-011). 120 minutes is the minimum acceptable because it's still the same morning or evening.

The main trade-off was the hold. Releasing the dose would end the wait, but then the app gives dosing advice and brings back the double-dose risk that put Harold in hospital. So we kept the hold, and Harold may still wait if Dr. Nguyen is away. What gave ground was a quiet app (G-31) and a bit of Rachel's distance from his medication. We only escalate high-risk medications, once per wait, and added seven boundaries (dose safety, low risk, answered in time, alert volume, privacy, readability, tests) so nothing else breaks.

The baseline changed our scenarios. The first V2 replay showed unrelated missed-dose alerts in S4 and S5, so we added steps to confirm the other doses. The browser check showed V2 keeps "I took it" during an "Ask Dr. Nguyen" wait, so we added that to dose safety. V2 failed all four criteria and passed all boundaries, as expected.

## 3. Maintenance Mode Observations (each member)

### Jackie Chen, living spec

I had the agent revise `specs/001/spec.md` first and stop so I could review the diff before the plan and code. Most problems came from that review.

- **Overdue time (specify).** The spec said "Overdue since 21:00" but the reminder said "waiting since 20:00". Found in my review. Requirements issue, because our QR wrote "HH:MM" without saying which time. I told the agent to use the wait start in both.
- **"I already took it" (specify).** The spec still escalated after Harold said he already took the dose. Found in review. Requirements issue: that rule was only in our assumptions table, which the agent couldn't see. I gave it the rule.
- **G-45 and the constitution (specify, plan).** G-45 wasn't in the goal model and the constitution only allowed V1/V2 goals. The agent's constitution check blocked on it. Maintenance issue. I approved adding G-45 and amending the constitution.
- **Stale branch line (plan).** `plan.md` said "Branch: main". Maintenance issue, fixed.
- **V2 waiting message (plan).** The agent found that V2 keeps the waiting message after "I already took it". Implementation defect from V2, fixed as part of the change.
- **Wrong test (implement).** The agent's new test didn't expect a correct low-risk notice at 22:00. Test defect, fixed.
- **Validation gap (validate).** The agent checked off validation after only one browser scenario. I ran my own replay of S1–S5 and browser runs of S1 and S3. Everything passed.
- **Files outside the spec (validate).** The probe found the README, the A3 learning log and the spec header ("V2 revision") weren't updated. Maintenance issue. We fixed the README in Step 6.

I intervened 7 times with real knowledge: 3 from files the agent couldn't see, 2 from my memory of what the group meant, 1 my own judgment, 1 the assignment procedure. The probe got 4 of 5 right and 1 mostly (missed readability). It couldn't say why 60 minutes, because that reason is in our QR, not on the branch. Living kept one current spec that every design file agrees with, with no duplicates. It lost the history: the spec reads as if the escalation was always there.

### Aden Jo, accumulated changes

Spec 001 stays frozen and the change goes in a new `specs/002`.

- **First attempt edited spec 001 (specify).** Found in the git diff. Maintenance issue: the "don't touch 001" rule wasn't in any file the agent could read. I reset and restarted.
- **Spec 001 and goal model still say "no answer" is open (specify).** Maintenance issue this mode creates on purpose. Left as is.
- **Constitution conflict (plan).** G-45 is out of scope on paper. Logged as a deviation in `plan.md` instead of amending it.
- **Goal model and traceability missing G-45 and the new FRs (plan).** Maintenance issue, left for Step 6.
- **New rule not in the QR (plan).** The agent decided a late flag starts the wait at flag time. Requirements issue. I accepted it.
- **Wrong rationale (specify).** Spec 002 calls the matching 60-minute windows "a coincidence". Maintenance issue: our reason only lived in the QR.
- **V2 defect (validate).** A late confirm then "I'm not sure" leaves the next dose unheld (FR-008). Implementation defect already in V2, not fixed.

I intervened 4 times: 2 assignment rules, 1 group plan, 1 my own judgment. All ACs met, 108 tests pass, and my regression script gave 43/43 on V2 and the branch. The probe got 4 of 5 and 1 partly: it couldn't say why 60 minutes and repeated "coincidence". Accumulated kept the full history, but spec 001, the goal model, the constitution and the traceability matrix now disagree with spec 002, and a reader has to combine two specs.

### Akilesh Srinivasa Kumar, discarded spec

The specs and docs were removed, so the agent only had the code, tests and our QR.

- **Held dose after midnight (validate).** A test expected the same card status after midnight, but the card had moved to the next day's dose. Test issue, fixed.
- **List after advice (validate).** A test expected Dr. Nguyen's list to be empty, but other open flags correctly stayed. Test issue, fixed.
- **Unclear failure (validate).** A low-risk check only reported a count. Added flag IDs and time to the message.

All 3 interventions used files the agent could see. There were no maintenance issues because there were no documents left to disagree. All ACs met, 73 tests pass, no regressions, and the session took under 5 minutes. The probe got 2 of 5: it read the 120-minute tolerance as a second limit, couldn't say why 60 minutes or what we traded, and missed readability. Discarded kept the behavior in code and tests but lost the reasons and trade-offs.

## 4. Mode Comparison (group)

| Measure | Living spec | Accumulated changes | Discarded spec |
| --- | --- | --- | --- |
| Acceptance criteria met | 4/4 at target | 4/4 at target | 4/4 at target |
| Regressions found | 0 | 0 | 0 |
| Interventions, by knowledge source | 7: 3 unseen files, 2 memory, 1 judgment, 1 procedure | 4: 2 assignment rules, 1 group plan, 1 judgment | 3: all from visible files |
| Maintenance issues found | 5 | 6 | 0 (no docs left) |
| Probe answers correct, out of 5 | 4 (+1 mostly) | 4 (+1 partly) | 2 |
| Time spent | 70 min sessions + about 2 h review | 70 min (+ 28 min thrown-away attempt) | about 5 min |

We picked **living spec** as V3. All three met every requirement with no regressions, so we compared them through the probe. Living keeps the spec consistent and the change reads naturally as part of it. In accumulated, spec 002 conflicts with the original spec, the constitution and the goal model, and even gives a wrong reason for 60 minutes. In discarded the behavior is right, but the quality isn't good enough: the probe only got 2 of 5 because the reasons are gone, and "no files disagree" only means nothing was left to compare.

Some differences come from the mode: accumulated leaves the old spec stale by design, and discarded can't keep reasons that aren't in the code. Others could come from us. Akilesh used Sonnet 5.5 while we used Opus 5.5, which may explain the short session. We each prompted differently, and each mode ran only once. We trust the probe scores and the kinds of issues more than the time and intervention counts. The FR-008 V2 defect is on all three branches, so it doesn't count against any mode.

No member disagreed with the selection.

## 5. Reflection (group)

**Human judgment.** We chose the request, the 60 and 120 minute limits, and to keep the hold, which is a safety call the agent shouldn't make. We decided what Rachel may see. During the runs we decided which spec edits were right, whether to add G-45, whether to accept the agent's new rules, and whether its validation was enough. Choosing V3 was also our call, since all three passed.

**Where the truth is.** Living: `specs/001/spec.md`, and every other file agrees with it. Accumulated: spec 001 and spec 002 read together, with 002 winning, but spec 001 doesn't say so. Discarded: only the code and tests, which show what happens but not why.

**Cost of the next and tenth change.** Living costs about the same each time: edit the spec and review it, plus remember the files outside the spec. Accumulated is cheap now, but by the tenth change you read ten specs and most of them are out of date. Discarded is cheapest now, but every change loses more reasons, so by the tenth nobody knows which behavior was a decision and which was an accident.

**When we'd choose each.** Living for a product that keeps changing and needs one current answer, especially for safety rules. Accumulated when you need an audit trail, as long as someone merges the specs back regularly. Discarded for a throwaway prototype or a small, well-tested change.

**Evidence for management.** The probe scores side by side (4, 4 and 2 of 5) next to the fact that all three passed the same acceptance criteria, which shows the modes differ in what the next person can understand, not in whether the code works. Plus the stale files each mode left and the "coincidence" example. Since each mode ran once, by different people and not all on the same model, we'd suggest trying a few more change requests before picking one mode for the company.
