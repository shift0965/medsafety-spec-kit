# Discarded-mode evidence

Akilesh Srinivasa Kumar ran QR-1 from an isolated Prototype V2 source tree with the prior requirements, goal model, and assignment analysis removed. Implementation and the fresh-session probe ran separately. The published implementation commit is `9095e46`.

## Acceptance and regression

| Criterion | V2 baseline | Discarded-mode evidence |
| --- | --- | --- |
| AC-1 Pharmacist reminder | No reminder | Domain replay across S1–S3 with contact on/off observed one reminder at +60 and no repeat at +240. Browser runs confirmed first appearance at +60 and no repeat through +240 across all six S1–S3 consent combinations. |
| AC-2 Existing flag becomes overdue | No overdue status | Domain replay verified the original entry was marked overdue and moved first. Browser runs showed one overdue marker at 21:00 for Metoprolol and at 10:15 for Warfarin. |
| AC-3 Rachel receives a check-in | No follow-up | Domain replay verified consent gating. All three contact-on browser runs showed two generic messages, including the initial message. All three contact-off runs showed zero. |
| AC-4 Harold sees who was told | No escalation notice | All six browser runs showed no text at +55 and the applicable contact notices at +60. Holds stayed in place in S1 and S2. S3 retained the late-dose action. |

The suite passed 73 tests, including all 58 original tests and 15 added tests. TypeScript and the production build passed. The automated tests replay S1–S5 through the domain and view models. Browser checks covered all six S1–S3 consent combinations and both S4 consent settings through +240. S5 confirmed that advice at 20:30 released the hold and suppressed escalation at the deadline. The checklist below maps each fully satisfied V2 requirement to the regression evidence. Checks use the original tests, browser scenarios, and targeted source inspection.

## V2 requirement-by-requirement regression checklist

| ID | V2 behavior | Result | Evidence |
| --- | --- | --- | --- |
| FR-001 | Single reminder | Pass | Foundation, US1-4 and browser S1/S2 |
| FR-002 | Clear reminder after recording or unsure | Pass | US1-2, US2-1 and browser S2 |
| FR-003 | Confirm and early window | Pass | US1-2 and 17:59/18:00 boundary tests |
| FR-004 | Store confirmation time | Pass | US1-2 and browser S5 |
| FR-005 | Show last-taken time | Pass | US1-3 and browser S1 |
| FR-006 | Large controls and readable text | Pass | CSS inspection: 24 px text and 64 px minimum action height; browser cards rendered |
| FR-007 | One-tap unsure | Pass | US2-1 and browser S2 |
| FR-008 | Keep unsure dose on hold while waiting | Pass | US6-1 and browser S2 |
| FR-009 | Duplicate prompt and held next dose | Pass | US2-2, US6-3 and browser S1 |
| FR-010 | Pharmacist sets risk and window | Pass | US3-1 and settings bounds test |
| FR-011 | Show default 60-minute window and high risk | Pass | US3-3 and Foundation |
| FR-012 | Flag missed dose at window close | Pass | US4-2 and browser S3 |
| FR-013 | Flag duplicate or unsure immediately | Pass | US2-1 and US2-3 |
| FR-014 | No missed flag within window | Pass | US4-1 and full-day invariants |
| FR-015 | Late-dose check and urgent advice request | Pass | US6-6 both choices and browser S3 |
| FR-016 | High-risk flag alerts Harold and Dr. Nguyen | Pass | US4-2 and US2-3 |
| FR-017 | Low-risk flags alert Harold only | Pass | US4-3 and browser S4 |
| FR-018 | Alert shows medication, reason, and time | Pass | US4 routing tests; alert rendering inspected; browser S3 showed Warfarin, missed reason and time |
| FR-019 | Rachel sees no details by default | Pass | US5-1 and browser consent-off runs |
| FR-020 | Add or remove safety-contact status | Pass | US5-2 and US5-5, browser on/off checks |
| FR-021 | Rachel gets a generic check-in | Pass | US5-2 and all browser contact-on escalation runs |
| FR-022 | Share medications individually | Pass | US5-3 |
| FR-024 | List open flags, including low risk | Pass | US6-1, browser pharmacist panel and QR-1 entry checks |
| FR-025 | Four fixed pharmacist advice options | Pass | Advice panel and option list inspected; US6 advice tests and browser S5 |
| FR-026 | Show pharmacist advice until acknowledged | Pass | US6-2 |
| FR-028 | App gives no dosing advice while waiting | Pass | US6-8, QR-1 assertions and browser S1–S3 |

V2 marked FR-027 partially satisfied. US6-4/5/7 and browser S5 verified its skip, release, and resolution paths. The baseline “Please call me” limitation remains.

## Interventions

- A test checked a V2 card label after midnight. The check retained the held-dose state, absence of a reminder or confirmation button, and unchanged wait instructions as the criteria.
- The post-advice test checks that the target entry leaves the list. Unrelated flags can still appear, consistent with FR-024.
- The low-risk check reports the flag IDs and simulated time on failure to make unrelated alerts identifiable.

## Fresh-session probe

| Question | Finding | Files cited |
| --- | --- | --- |
| Target | Correctly recovered 60 minutes and both start conditions. It misread the 120-minute acceptance tolerance as a separate runtime ceiling. | `types.ts`, `escalation.ts`, `cr2-escalation.test.ts` |
| Rationale and trade-off | Recovered the hold and inferred the safety trade-off. It could not recover why the team chose 60 minutes or what the team accepted about alert volume and privacy. | `escalation.ts` comments |
| Boundaries | Recovered one escalation, timing, the existing flag entry, consent, the hold, and advice resolution. It omitted the readability boundary. | `escalation.ts`, `views.ts`, `cr2-escalation.test.ts` |
| Earlier rules | Recovered the late-dose check, dose hold, generic check-in, pharmacist-only advice, and flag resolution. | `advice.ts`, `LateDoseDialog.tsx`, `us5-consent.test.ts` |
| Disagreements | Found no behavioral contradiction in the remaining files. The existing 60-minute dose window and QR-1 wait limit are separate settings. The removed V2 documents were outside the probe's scope. | `NguyenView.tsx`, `types.ts` |

The probe recovered the implemented behavior more readily than the team's reasoning for it. The 60-minute choice and accepted alert burden are explicit in the group quality requirement.
