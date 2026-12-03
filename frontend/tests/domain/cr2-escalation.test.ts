// A4-CR-2 (QR-1, G-45): scenarios S1–S5 from the change request, driven through the domain API.
import { describe, expect, it } from "vitest";
import { tick } from "../../src/domain/clock";
import { confirmDose, markUnsure, resolveDuplicateChoice } from "../../src/domain/doses";
import { giveAdvice, respondToLateCheck } from "../../src/domain/advice";
import { rachelView, setSafetyContact } from "../../src/domain/consent";
import { addMinutes } from "../../src/domain/time";
import { haroldView, nguyenView } from "../../src/domain/views";
import type { AppState, Instant } from "../../src/domain/types";
import { alertsFor, at, dose, doseId, expectInvariants, start } from "./helpers";

const W = doseId("warfarin", "08:00");
const M8 = doseId("metoprolol", "08:00");
const M20 = doseId("metoprolol", "20:00");
const L = doseId("levothyroxine", "07:00");
const A = doseId("atorvastatin", "20:00");
const NEXT = (hhmm: string) => `2026-11-15T${hhmm}`;

const card = (s: AppState, medId: string) => haroldView(s).cards.find((c) => c.medicationId === medId)!;
const reminders = (s: AppState) => s.alerts.filter((a) => a.kind === "waitReminder");
const entries = (s: AppState, medName: string) => nguyenView(s).openFlags.filter((f) => f.medicationName === medName);
const initial = (contact: boolean) => (contact ? setSafetyContact(start(), true) : start());

/** S1: Metoprolol 08:00 recorded twice at 08:05, so the 20:00 dose is held (wait starts 20:00). */
function s1(contact: boolean): AppState {
  let s = tick(initial(contact), at("08:00"));
  s = confirmDose(confirmDose(s, W).state, M8).state;
  s = tick(s, at("08:05"));
  expect(confirmDose(s, M8).needsDuplicateChoice).toBe(true);
  return resolveDuplicateChoice(s, M8, "tookAnother");
}

/** S2: Warfarin taken, Metoprolol 08:00 "I'm not sure" at 08:10 (wait starts 20:00). */
function s2(contact: boolean): AppState {
  let s = tick(initial(contact), at("08:00"));
  s = tick(confirmDose(s, W).state, at("08:10"));
  return markUnsure(s, M8);
}

/** S3: Metoprolol taken, Warfarin missed, "Ask Dr. Nguyen" at 09:15 (wait starts 09:15). */
function s3(contact: boolean): AppState {
  let s = tick(initial(contact), at("08:00"));
  s = tick(confirmDose(s, M8).state, at("09:15"));
  return respondToLateCheck(s, W, "ask");
}

/** Steps +55, +60 … +120 from the wait start, calling `check` at each reading. */
function readings(s0: AppState, waitStart: Instant, check: (s: AppState, min: number) => void): AppState {
  let s = s0;
  for (let m = 55; m <= 120; m += 5) {
    s = tick(s, addMinutes(waitStart, m));
    check(s, m);
  }
  return s;
}

const scenarios: Array<[string, (c: boolean) => AppState, Instant, string, string]> = [
  ["S1", s1, at("20:00"), "Metoprolol", "20:00"],
  ["S2", s2, at("20:00"), "Metoprolol", "20:00"],
  ["S3", s3, at("09:15"), "Warfarin", "09:15"],
];

describe("A4-CR-2: a high-risk wait that goes on too long is escalated once", () => {
  for (const [name, build, waitStart, med, since] of scenarios) {
    for (const contact of [true, false]) {
      it(`${name} contact ${contact ? "on" : "off"}: nothing at +55, one escalation at +60, still one at +240`, () => {
        const base = build(contact);
        const rachelBefore = alertsFor(base, "rachel").length;
        const limit = addMinutes(waitStart, 60);
        let s = readings(base, waitStart, (state, min) => {
          expectInvariants(state);
          const n = min < 60 ? 0 : 1;
          expect(reminders(state).filter((a) => a.recipient === "nguyen")).toHaveLength(n); // AC-1, B4
          expect(entries(state, med)).toHaveLength(1); // AC-2: never a second entry
          expect(card(state, med.toLowerCase()).escalationNotes).toEqual(
            min < 60 ? [] : contact ? ["Dr. Nguyen has been reminded.", "Rachel has been asked to check in."] : ["Dr. Nguyen has been reminded."],
          ); // AC-4
          const rachelNew = alertsFor(state, "rachel").length - rachelBefore;
          expect(rachelNew).toBe(contact && min >= 60 ? 1 : 0); // AC-3
        });
        s = tick(s, addMinutes(waitStart, 240));
        expect(reminders(s).filter((a) => a.recipient === "nguyen")).toHaveLength(1);
        expect(alertsFor(s, "rachel").length - rachelBefore).toBe(contact ? 1 : 0);

        const reminder = reminders(s).find((a) => a.recipient === "nguyen")!;
        expect(reminder).toMatchObject({ urgency: "urgent", createdAt: limit });
        const text = nguyenView(s).alerts.find((a) => a.id === reminder.id)!.text;
        expect(text).toContain(med);
        expect(text).toContain(`since ${since}`);

        // AC-2: the existing entry is first and marked overdue since the limit time
        expect(nguyenView(s).openFlags[0]).toMatchObject({ medicationName: med, overdueSince: limit.slice(11) });
        expectInvariants(s);
      });
    }
  }

  it("S1: the held dose stays held — no reminder, no 'I took it', no missed flag, only the V2 message", () => {
    const s = tick(s1(true), NEXT("00:00"));
    expect(dose(s, "metoprolol", "20:00").status).toBe("held");
    expect(dose(s, "metoprolol", "20:00").reminderShownAt).toBeNull();
    expect(s.flags.some((f) => f.doseId === M20 && f.reason === "missed")).toBe(false);
    const c = card(s, "metoprolol");
    expect(c.showReminder).toBe(false);
    expect(c.confirmTargetId).toBeNull();
    expect(c.waitingForAdvice).toBe("Please wait for Dr. Nguyen's advice before taking another.");
  });

  it("S3: the card keeps V2's 'I took it' (late-dose check) and the dose is not recorded", () => {
    const s = tick(s3(true), at("10:15"));
    const c = card(s, "warfarin");
    expect(c.confirmTargetId).toBe(W);
    expect(c.needsLateCheck).toBe(true);
    expect(c.waitingForAdvice).toBe("Please wait for Dr. Nguyen's advice before taking it.");
    expect(dose(s, "warfarin", "08:00").status).toBe("missed");
    expect(dose(s, "warfarin", "08:00").confirmations).toEqual([]);
  });

  it("a clock jump past the limit escalates once, stamped with the limit time", () => {
    const s = tick(s1(true), at("23:59"));
    expect(reminders(s).map((a) => [a.recipient, a.createdAt])).toEqual([
      ["nguyen", at("21:00")],
      ["rachel", at("21:00")],
    ]);
    expect(reminders(tick(s, s.clock))).toHaveLength(2); // re-ticking the same instant adds nothing
  });

  it("S3: 'I already took it' is not a wait, so nothing is escalated", () => {
    let s = tick(tick(initial(true), at("08:00")), at("09:15"));
    s = respondToLateCheck(s, W, "alreadyTook");
    s = tick(s, at("13:15"));
    expect(reminders(s)).toHaveLength(0);
    expect(nguyenView(s).openFlags[0].overdueSince).toBeNull();
  });

  it("Rachel's escalation message has no medication details; Harold sees no dosing advice", () => {
    const s = tick(s1(true), at("21:00"));
    const msg = rachelView(s).messages;
    for (const m of msg) expect(Object.keys(m).sort()).toEqual(["createdAt", "id", "read"]);
    expect(JSON.stringify(rachelView(s))).not.toMatch(/Metoprolol|Warfarin|20:00|Dr\. Nguyen/);
    expect(card(s, "metoprolol").advice).toEqual([]);
    expectInvariants(s);
  });

  it("S4 low risk, contact on and off: no Dr. Nguyen alert, no Rachel message, no overdue marker", () => {
    for (const contact of [true, false]) {
      let s = tick(initial(contact), at("07:05"));
      s = markUnsure(s, L);
      s = tick(s, at("08:00"));
      s = confirmDose(confirmDose(s, W).state, M8).state;
      s = tick(s, at("20:00"));
      s = confirmDose(confirmDose(s, M20).state, A).state;
      const rachelBefore = alertsFor(s, "rachel").length;
      const quiet = (state: AppState) => {
        expect(alertsFor(state, "nguyen").map((a) => a.flagId), state.clock).toEqual([]);
        expect(alertsFor(state, "rachel")).toHaveLength(rachelBefore);
        expect(reminders(state)).toHaveLength(0);
        expect(nguyenView(state).openFlags.every((f) => f.overdueSince === null)).toBe(true);
        expect(card(state, "levothyroxine").escalationNotes).toEqual([]);
      };
      s = tick(s, NEXT("07:00")); // wait start of the held, low-risk Levothyroxine dose
      expect(s.doses.find((d) => d.id === `levothyroxine@${NEXT("07:00")}`)!.status).toBe("held");
      s = tick(s, NEXT("07:55"));
      quiet(s);
      s = tick(s, NEXT("08:00")); // confirm that day's Warfarin and Metoprolol
      s = confirmDose(confirmDose(s, `warfarin@${NEXT("08:00")}`).state, `metoprolol@${NEXT("08:00")}`).state;
      for (const t of ["08:55", "09:00", "10:00", "11:00"]) {
        s = tick(s, NEXT(t));
        quiet(s);
      }
      expectInvariants(s);
    }
  });

  it("S5 answered in time: no escalation of any kind and the advice lifts the hold as in V2", () => {
    let s = tick(s1(true), at("20:30"));
    s = giveAdvice(s, `flag:${M8}:duplicate`, "takeNextAsUsual");
    s = confirmDose(s, M20).state;
    expect(dose(s, "metoprolol", "20:00").status).toBe("taken");
    expect(card(s, "metoprolol").escalationNotes).toEqual([]);
    for (const t of ["21:00", "21:30", "22:00", "23:59"]) s = tick(s, at(t));
    expect(reminders(s)).toHaveLength(0);
    expect(s.flags.every((f) => f.escalation === null)).toBe(true);
    expect(nguyenView(s).openFlags.every((f) => f.overdueSince === null)).toBe(true);
    expectInvariants(s);
  });

  it("advice after the escalation ends the wait: the overdue marker and Harold's line disappear", () => {
    let s = tick(s1(true), at("21:30"));
    expect(card(s, "metoprolol").escalationNotes).toHaveLength(2);
    s = giveAdvice(s, `flag:${M8}:duplicate`, "skipNextDose");
    expect(entries(s, "Metoprolol")).toHaveLength(0);
    expect(card(s, "metoprolol").escalationNotes).toEqual([]);
    expect(dose(s, "metoprolol", "20:00").status).toBe("skipped");
    s = tick(s, at("23:59"));
    expect(reminders(s)).toHaveLength(2); // earlier alerts are never withdrawn
    expectInvariants(s);
  });

  it("the overdue entry moves to the top without adding an entry", () => {
    // Warfarin missed at 09:00 stays an ordinary flag; Metoprolol's wait is overdue and goes first
    let s = tick(initial(false), at("08:00"));
    s = tick(confirmDose(s, M8).state, at("08:05"));
    s = resolveDuplicateChoice(s, M8, "tookAnother");
    s = tick(s, at("21:00"));
    const open = nguyenView(s).openFlags;
    expect(open.map((f) => f.flagId)).toContain(`flag:${W}:missed`);
    expect(open[0].flagId).toBe(`flag:${M8}:duplicate`);
    expect(open.filter((f) => f.flagId === `flag:${M8}:duplicate`)).toHaveLength(1);
    expect(open.filter((f) => f.overdueSince !== null)).toHaveLength(1);
  });
});
