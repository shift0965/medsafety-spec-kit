# Quickstart & Validation: Dose Confirmation and Risk-Based Alerts

**Feature**: [spec.md](./spec.md) | **Contracts**: [contracts/](./contracts/) |
**Data model**: [data-model.md](./data-model.md)

## Prerequisites

- Node.js 20 LTS or later, npm
- A modern browser (tablet-sized window recommended for Harold's view)

## Run locally

```bash
cd frontend
npm install
npm run dev        # open the printed local URL
npm test           # domain unit tests (Vitest)
npm run build      # static build in frontend/dist for deployment
```

Start each walkthrough with **Reset demo** (clock 06:45, seed data from data-model.md).

## Validation walkthrough

Each step lists the spec scenario it proves. Record results in `docs/traceability.md`.
Steps marked *(V2)* changed in the V2 revision; section F is new in V2. Section G covers waiting
too long for advice (US7, FR-029, FR-030); its runs match acceptance scenarios S1–S5 of A4-CR-2.

### A. Confirm and record (US1)

1. Advance to 07:00 and tap **I took it** on Levothyroxine (so its 07:30 window close raises no
   flag). Advance to 08:00. Harold's view shows one reminder each for Warfarin and Metoprolol, with
   **I took it** / **I'm not sure**. → US1-1, edge case "two due at once"
2. Tap **I took it** on Warfarin. Reminder disappears; "Last taken: today 08:00". Metoprolol
   reminder remains. → US1-2, US1-3
3. Advance +15 min. No repeated Metoprolol reminder. → US1-4

### B. Unsure and duplicate (US2)

4. Tap **I took it** on Warfarin again. Dialog shows "You recorded this at 08:00". Tap
   **No, I tapped by mistake** → no flag. → US2-2, US2-4
5. Repeat, tap **Yes, I took another** → duplicate flag; urgent alert in Harold's and
   Dr. Nguyen's views. → US2-3, US4-4
6. Tap **I took it** on Metoprolol, then tap it again and choose **I'm not sure** → dose marked
   unsure and flagged immediately (Metoprolol uses the default high risk, so urgent alerts). → US2-5
7. *(V2)* Reset. Advance to 07:00, tap **I'm not sure** on Levothyroxine → last-taken shown and
   "Please wait for Dr. Nguyen's advice before taking another."; routine notice only (low risk).
   → US2-1, US4-3
   7a. **I took it** is still shown on Levothyroxine; tap it → status taken, the unsure flag stays
   open until Dr. Nguyen answers. → edge case "unsure then later remembers"

### C. Settings (US3)

8. In Dr. Nguyen's view, Metoprolol shows a "default" badge (60 min, high). → US3-3
9. Set Levothyroxine to 30 min / low and Warfarin to high; values are saved and shown. *(V2)* These
   match the seed, so also set Atorvastatin to 45 min / high and check that it saves and shows.
   → US3-1, US3-2
   9a. Reset. Before 08:00, set Warfarin's window to 90 min; advance to 08:00, then set it to
   30 min. Advance to 09:15: no Warfarin flag, because today's dose kept the 90-min window it had
   when it became due (it closes at 09:30). → edge case "window changed while a dose is pending"

### D. Windows and urgency (US4)

10. Reset. Advance to 08:30 without confirming Warfarin: no Warfarin flag and no urgent alerts.
   (Levothyroxine's window closed at 07:30, so one low-risk routine notice to Harold is expected
   and also confirms US4-3.) → US4-1
11. Advance to 09:00: Warfarin flagged missed; urgent alerts for Harold and Dr. Nguyen; nothing
    for Rachel. (Metoprolol, default high risk, is also flagged missed with urgent alerts.) → US4-2
12. *(V2)* Advance to 09:15 and tap **I took it** on Warfarin: "This dose is late. Ask Dr. Nguyen
    before taking it." appears first with **Ask Dr. Nguyen** / **I already took it**, and no dosing
    advice. → US4-5
13. *(V2)* Tap **I already took it**: status "taken late 09:15"; flag and alerts still present;
    Dr. Nguyen has a new urgent "advice requested" alert. → US4-6
14. Advance to 22:00 without confirming Atorvastatin: routine notice to Harold only. → US4-3
15. Reset. At 17:30 Atorvastatin shows no **I took it** button (more than 2 h early). At 18:00
    tap **I took it** on Atorvastatin (early dose). Advance to 20:00: no reminder for Atorvastatin;
    last taken shows 18:00. → edge case "dose confirmed before due time"
    15a. Reset. Advance to 15:00 (Metoprolol 08:00 missed), tap **I took it**, then **I already
    took it**: "taken late 15:00".
    Advance to 18:30 and tap **I took it** on Metoprolol: the duplicate dialog opens instead of
    recording, because the last confirmation was less than 6 h ago. → FR-009, edge case

### E. Rachel's access (US5)

16. Reset. Open Rachel's view: "Harold hasn't shared anything with you." → US5-1
17. In Harold's view turn on **Rachel is my safety contact**. Advance to 09:00 (as in step 11):
    Rachel gets "Please check in with Harold." with no medication details. → US5-2
18. Share Atorvastatin only. Rachel's view shows Atorvastatin name, due time, status; nothing
    else. → US5-3
19. Turn off safety contact. Advance to 21:00 so Metoprolol's 20:00 dose (default high risk) is
    flagged missed: Rachel receives no new message. → US5-5
20. Advance to 22:00 (as in step 14): Rachel sees "missed" status on Atorvastatin but no
    alert. → US5-4

### F. Advice resolves a flag (US6, V2)

21. Reset. Advance to 07:05 and tap **I'm not sure** on Levothyroxine. Its card shows the
    last-taken line and "Please wait for Dr. Nguyen's advice before taking another." and no other
    instruction. Dr. Nguyen's **Flags awaiting advice** lists it, with no new alert badge.
    → US6-1, US6-8
22. In Dr. Nguyen's view choose **Take it now** for that flag. Harold's Levothyroxine card and a
    notice show "Dr. Nguyen: Take it now"; tap **OK**. Dr. Nguyen's dose log shows the flag as
    resolved with the advice and time; earlier notices are still listed. → US6-2, US6-7
23. Reset. Advance to 15:00, tap **I took it** on Metoprolol, then **I already took it** ("taken
    late 15:00"). Advance to 18:30, tap **I took it** on Metoprolol and choose **Yes, I took
    another**. The card shows "Waiting for Dr. Nguyen's advice". Advance to 21:00: no Metoprolol
    reminder at 20:00 and no missed flag for the 20:00 dose. → US6-3 (At 21:00 this wait, which
    started at 20:00, also reaches its limit, so Dr. Nguyen gets one reminder and the card shows
    "Dr. Nguyen has been reminded."; see section G.)
24. In Dr. Nguyen's view choose **Skip your next dose** for the duplicate flag. The 20:00 dose shows
    "Skipped (Dr. Nguyen's advice)"; advance to 22:00: still no missed flag; the duplicate flag is
    resolved. → US6-4
25. Reset and repeat step 23 up to 18:30. Advance to 19:00 and, in Dr. Nguyen's view, choose **Take
    your next dose as usual**. Advance to 20:00: "Time for your Metoprolol" appears; tap **I took it**:
    it is recorded with no "You recorded this at…" dialog. → US6-5, FR-027
26. Reset. Advance to 09:15, tap **I took it** on Warfarin and choose **Ask Dr. Nguyen**. Nothing is
    recorded; the card shows "Please wait for Dr. Nguyen's advice before taking it."; Dr. Nguyen has
    an urgent "advice requested" alert; Rachel's view is unchanged. → US6-6, US6-8
27. In Dr. Nguyen's view choose **Take it now** for that flag; on Harold's view tap **OK**, then
    **I took it** on Warfarin. No late-dose dialog appears; the card shows "Taken late at 09:15".
    → FR-027

### G. Waiting too long for advice (US7)

Start each run with **Reset demo**. "Contact on" means ticking **Rachel is my safety contact** in
Harold's view straight after the reset. Low-risk missed entries for Levothyroxine (07:30) and
Atorvastatin (22:00) are background and can be ignored. "Reminder" below means Dr. Nguyen's urgent
"still waiting for your advice" alert, not a dose reminder.

28. **S1, contact on.** Advance to 08:00, tap **I took it** on Warfarin and on Metoprolol. +5 min
    (08:05): tap **I took it** on Metoprolol and choose **Yes, I took another**. Note Rachel's
    message count (1, from the duplicate flag). Advance to 20:55: Metoprolol is held ("Waiting for
    Dr. Nguyen's advice"); Dr. Nguyen has no reminder and her Metoprolol entry has no overdue
    marker; Rachel has no new message; the card shows only the waiting message. → US7-1
29. +5 min (21:00): in one update, Dr. Nguyen has one urgent "Metoprolol — Taken twice — still
    waiting for your advice: Harold has been waiting since 20:00"; her **Flags awaiting advice**
    shows the Metoprolol entry first with "Overdue since 20:00" and still exactly one Metoprolol
    entry; Rachel has exactly one new "Please check in with Harold." with no medication details;
    Harold's Metoprolol card shows the unchanged waiting message plus "Dr. Nguyen has been
    reminded." and "Rachel has been asked to check in." in large text. The 20:00 dose has no
    reminder, no **I took it** and no missed flag. → US7-2, US7-3
30. Step +5 min up to 22:00, then go to 00:00 (+240 min): still exactly 1 reminder, 1 Metoprolol
    entry and 1 extra Rachel message. → US7-6, SC-009
31. **S2, contact off.** Advance to 08:00, tap **I took it** on Warfarin. Advance to 08:10, tap
    **I'm not sure** on Metoprolol. Advance to 20:55 (nothing new), then 21:00: Dr. Nguyen is
    reminded ("…waiting since 20:00") and the entry shows "Overdue since 20:00" at the top; Rachel's
    view shows nothing new; Harold's card shows "Dr. Nguyen has been reminded." and never names
    Rachel. → US7-4
32. **S3, contact on.** Advance to 08:00, tap **I took it** on Metoprolol. Advance to 09:15 (Warfarin
    was flagged missed at 09:00), tap **I took it** on Warfarin, then **Ask Dr. Nguyen**. Advance to
    10:10: nothing new. +5 min (10:15): Dr. Nguyen is reminded ("…waiting since 09:15"), the Warfarin
    entry shows "Overdue since 09:15" at the top, Rachel has one new message, and the card shows
    both "who was told" lines. Nothing is recorded as taken, and **I took it** is still shown and
    opens "This dose is late. Ask Dr. Nguyen before taking it." again (tap **Go back**). → US7-5
33. Continue S3: at 10:20 tap **I took it** on Warfarin, then **I already took it**. The card shows
    "Taken late at 10:20" with no waiting message and no "who was told" lines; Dr. Nguyen's Warfarin
    entry is still listed, without the overdue marker; the reminder and Rachel's messages are still
    there. Advance to 13:15: nothing new. → FR-029 (wait ends), FR-030
34. **S3 variant.** Reset (contact on), repeat step 32 up to **Ask Dr. Nguyen** at 09:15. At 09:40
    choose **I took it** → **I already took it**. Advance to 10:15, then 13:15: no reminder, no
    overdue marker, no new Rachel message; the Warfarin flag is still open in Dr. Nguyen's list.
    → US7-10
35. **S4, low risk**, contact on and again contact off. Advance to 07:05, tap **I'm not sure** on
    Levothyroxine. Advance to 08:00 and confirm Warfarin and Metoprolol. Advance to 20:00 and confirm
    Metoprolol and Atorvastatin. Use **+1 h** to reach 07:00 the next day; at 08:00 confirm that
    day's Warfarin and Metoprolol. From 07:55 to 11:00 the next day: 0 Dr. Nguyen alerts, 0 Rachel
    messages and no overdue marker for Levothyroxine. → US7-7, SC-010
36. **S5, answered in time.** Run S1 to 20:30. In Dr. Nguyen's view choose **Take your next dose as
    usual** for the Metoprolol flag. In Harold's view the reminder appears; tap **I took it**: it is
    recorded with no dialog. Advance to 21:00 and on to 00:00: no reminder, no overdue marker, no
    new Rachel message, no "who was told" line. → US7-8, SC-010
37. **Answered after escalation.** Run S1 to 21:00 (step 29). In Dr. Nguyen's view choose **Skip your
    next dose**. The overdue marker and Harold's two lines disappear, the flag shows as resolved, and
    the reminder and Rachel's message are still listed. → US7-9
38. **Clock jump.** Run S1 to 08:05, then set the time directly to 21:30: one reminder (time 21:00)
    saying "waiting since 20:00", and "Overdue since 20:00". In a second S1 run, at 20:00 **Next
    event** goes to 21:00, the wait limit. → edge case "clock jumps past the wait limit", R16

## Expected automated checks

`npm test` covers the invariants in [contracts/domain-api.md](./contracts/domain-api.md) (V2 adds
10–13, the wait escalation adds 14–16) and the rule-based acceptance scenarios (US2, US4, US5, US6,
US7). All must pass before a version is released (`v1-release` branch for V1, `main` for V2).

## Deploy

Build `frontend/` and deploy `frontend/dist` as a static site (research R9). Record the URL in
`README.md`, repeat this walkthrough against the deployed URL, and only then publish the `v1-release` branch.
Later, create a separate deployment for `v2`, repeat the walkthrough (including section F) against it,
record its URL, and only then push V2 to `main`.
