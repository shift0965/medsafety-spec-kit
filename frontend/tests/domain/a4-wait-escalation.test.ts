// A4-CR-2 / QR-1: escalation of a high-risk wait for advice (specs/002-advice-wait-escalation).
// Scenarios S1–S5 and readings follow quickstart.md; FR IDs refer to spec 002 (FR-029–FR-038).
import { describe, expect, it } from "vitest";
import { nextEvent, resetDemo, tick } from "../../src/domain/clock";
import { confirmDose, markUnsure, resolveDuplicateChoice } from "../../src/domain/doses";
import { giveAdvice, respondToLateCheck } from "../../src/domain/advice";
import { rachelView, setSafetyContact } from "../../src/domain/consent";
import { setMedicationSettings } from "../../src/domain/medications";
import { escalateWaits, waitStart } from "../../src/domain/waits";
import { addMinutes, formatHHMM } from "../../src/domain/time";
import { alertViews, haroldView, nguyenView } from "../../src/domain/views";
import type { AppState, Instant } from "../../src/domain/types";
import { DAY, alertsFor, at, doseId, expectInvariants, start } from "./helpers";

const W = doseId("warfarin", "08:00");
const M8 = doseId("metoprolol", "08:00");
const M20 = doseId("metoprolol", "20:00");
const L = doseId("levothyroxine", "07:00");
const A20 = doseId("atorvastatin", "20:00");
const NEXT_DAY = "2026-11-15";
const next = (hhmm: string): Instant => `${NEXT_DAY}T${hhmm}`;

const flagId = (dId: string, reason: string) => `flag:${dId}:${reason}`;
const findFlag = (s: AppState, id: string) => s.flags.find((f) => f.id === id)!;
const kindCount = (s: AppState, kind: string) => s.alerts.filter((a) => a.kind === kind).length;

// ---- Scenario builders (quickstart.md "Scenarios"); each returns the state right after its steps ----

function begin(contact: boolean): AppState {
  const s = start();
  return contact ? setSafetyContact(s, true) : s;
}

/** "I took it" with no FR-009 prompt expected. */
function confirm(s: AppState, id: string): AppState {
  const r = confirmDose(s, id);
  expect(r.needsDuplicateChoice).toBe(false);
  return r.state;
}

/** S1: held after duplicate. Wait start 20:00 (Metoprolol held). */
function s1(contact: boolean): AppState {
  let s = tick(begin(contact), at("08:00"));
  s = confirm(s, W);
  s = confirm(s, M8);
  s = tick(s, at("08:05"));
  expect(confirmDose(s, M8).needsDuplicateChoice).toBe(true);
  return resolveDuplicateChoice(s, M8, "tookAnother");
}

/** S2: held after unsure. Wait start 20:00 (Metoprolol held). */
function s2(contact: boolean): AppState {
  let s = tick(begin(contact), at("08:00"));
  s = confirm(s, W);
  s = tick(s, at("08:10"));
  return markUnsure(s, M8);
}

/** S3: Ask Dr. Nguyen on the missed Warfarin dose. Wait start 09:15. */
function s3(contact: boolean): AppState {
  let s = tick(begin(contact), at("08:00"));
  s = confirm(s, M8);
  s = tick(s, at("09:15"));
  return respondToLateCheck(s, W, "ask");
}

/** S4: low risk (Levothyroxine unsure). Wait start would be 07:00 the next day. */
function s4(contact: boolean): AppState {
  let s = tick(begin(contact), at("07:05"));
  s = markUnsure(s, L);
  s = tick(s, at("08:00"));
  s = confirm(s, W);
  s = confirm(s, M8);
  s = tick(s, at("20:00"));
  s = confirm(s, M20);
  return confirm(s, A20);
}

/** S5: S1 answered at 20:30 with "Take your next dose as usual", then "I took it" on Metoprolol. */
function s5(contact: boolean): AppState {
  let s = tick(s1(contact), at("20:30"));
  s = giveAdvice(s, flagId(M8, "duplicate"), "takeNextAsUsual");
  return confirm(s, M20);
}

interface Scenario {
  name: string;
  build: (contact: boolean) => AppState;
  waitStart: Instant;
  flagId: string;
  medId: string;
  medName: string;
}

const HELD_AND_ASKED: Scenario[] = [
  { name: "S1", build: s1, waitStart: at("20:00"), flagId: flagId(M8, "duplicate"), medId: "metoprolol", medName: "Metoprolol" },
  { name: "S2", build: s2, waitStart: at("20:00"), flagId: flagId(M8, "unsure"), medId: "metoprolol", medName: "Metoprolol" },
  { name: "S3", build: s3, waitStart: at("09:15"), flagId: flagId(W, "missed"), medId: "warfarin", medName: "Warfarin" },
];

/** Readings: wait start + 55, +60 … +120 in 5-minute steps, then + 240. */
function readings(startAt: Instant): Instant[] {
  const minutes = [55];
  for (let m = 60; m <= 120; m += 5) minutes.push(m);
  minutes.push(240);
  return minutes.map((m) => addMinutes(startAt, m));
}

describe("A4 foundation: waits and escalation (FR-029, FR-030, FR-037, FR-038)", () => {
  it("FR-029: waitStart follows data-model.md 'Wait'", () => {
    expect(waitStart(s1(false), findFlag(s1(false), flagId(M8, "duplicate")))).toBe(at("20:00"));
    expect(waitStart(s2(false), findFlag(s2(false), flagId(M8, "unsure")))).toBe(at("20:00"));
    expect(waitStart(s3(false), findFlag(s3(false), flagId(W, "missed")))).toBe(at("09:15"));
  });

  it("FR-029, FR-038: no wait for low risk, a missed dose not asked about, 'I already took it' first, or a resolved flag", () => {
    const low = s4(false);
    expect(waitStart(low, findFlag(low, flagId(L, "unsure")))).toBeNull();
    const notAsked = tick(start(), at("09:30"));
    expect(waitStart(notAsked, findFlag(notAsked, flagId(W, "missed")))).toBeNull();
    const tookFirst = respondToLateCheck(tick(start(), at("09:15")), W, "alreadyTook");
    expect(waitStart(tookFirst, findFlag(tookFirst, flagId(W, "missed")))).toBeNull();
    const answered = s5(false);
    expect(waitStart(answered, findFlag(answered, flagId(M8, "duplicate")))).toBeNull();
  });

  it("R16: a flag raised after the held dose's due time starts the wait at the flag time", () => {
    let s = tick(s1(false), at("20:30"));
    // Built directly: the only action path to this state hits a V2 limitation (tasks.md T005)
    s = { ...s, flags: s.flags.map((f) => (f.id === flagId(M8, "duplicate") ? { ...f, raisedAt: at("20:30") } : f)) };
    expect(waitStart(s, findFlag(s, flagId(M8, "duplicate")))).toBe(at("20:30"));
    s = tick(s, at("21:00"));
    expect(findFlag(s, flagId(M8, "duplicate")).escalation).toBeNull();
    s = tick(s, at("21:30"));
    expect(findFlag(s, flagId(M8, "duplicate")).escalation?.overdueSince).toBe(at("21:30"));
    expectInvariants(s);
  });

  it("FR-030, FR-037: one escalation per wait, timed from the wait, however often the clock moves", () => {
    let s = s1(false);
    for (const t of [at("20:59"), at("21:00"), at("21:05"), next("00:00")]) {
      s = tick(s, t);
      expectInvariants(s);
    }
    expect(kindCount(s, "waitReminder")).toBe(1);
    expect(findFlag(s, flagId(M8, "duplicate")).escalation).toEqual({
      waitStartedAt: at("20:00"),
      overdueSince: at("21:00"),
      rachelAsked: false,
    });
  });

  it("FR-030, FR-037: a single jump past the limit gives the same single escalation", () => {
    const s = tick(s1(true), next("00:00"));
    const reminders = s.alerts.filter((a) => a.kind === "waitReminder");
    expect(reminders).toHaveLength(1);
    expect(reminders[0].createdAt).toBe(at("21:00"));
    expect(s.alerts.filter((a) => a.kind === "waitCheckIn").map((a) => a.createdAt)).toEqual([at("21:00")]);
    expectInvariants(s);
  });

  it("R15: a repeated 'Ask Dr. Nguyen' does not restart the wait", () => {
    const s = respondToLateCheck(tick(s3(false), at("09:45")), W, "ask");
    expect(waitStart(s, findFlag(s, flagId(W, "missed")))).toBe(at("09:15"));
    expect(findFlag(tick(s, at("10:15")), flagId(W, "missed")).escalation?.overdueSince).toBe(at("10:15"));
  });

  it("R15: 'I already took it' after asking does not end the wait", () => {
    let s = respondToLateCheck(tick(s3(false), at("09:45")), W, "alreadyTook");
    s = tick(s, at("10:15"));
    expect(findFlag(s, flagId(W, "missed")).escalation?.overdueSince).toBe(at("10:15"));
    expectInvariants(s);
  });

  it("spec edge case: a risk change during the wait does not cancel it (flag risk is fixed)", () => {
    let s = tick(s1(false), at("20:10"));
    s = setMedicationSettings(s, "metoprolol", { windowMinutes: 60, riskLevel: "low" });
    s = tick(s, at("21:00"));
    expect(findFlag(s, flagId(M8, "duplicate")).escalation).not.toBeNull();
    expectInvariants(s);
  });

  it("FR-035: escalateWaits changes no dose", () => {
    const before = tick(s1(false), at("20:59"));
    const pre = { ...before, clock: at("21:00") };
    const post = escalateWaits(pre);
    expect(post.doses).toBe(pre.doses);
    expect(post.advice).toBe(pre.advice);
    expect(post.consent).toBe(pre.consent);
    expect(findFlag(post, flagId(M8, "duplicate")).escalation).not.toBeNull();
  });

  it("escalateWaits returns the same state when nothing escalates", () => {
    const s = tick(s1(false), at("20:55"));
    expect(escalateWaits(s)).toBe(s);
  });

  it("R21: Next event stops at the wait limit", () => {
    expect(nextEvent(tick(s1(false), at("20:30")))).toBe(at("21:00"));
    expect(nextEvent(tick(s3(false), at("10:00")))).toBe(at("10:15"));
  });

  it("spec edge case: Reset demo leaves no waits or escalations", () => {
    const s = resetDemo(DAY);
    expect(s.flags.some((f) => f.escalation !== null)).toBe(false);
    expect(s.alerts.some((a) => a.kind === "waitReminder" || a.kind === "waitCheckIn")).toBe(false);
  });
});

// ---- View helpers ----

const card = (s: AppState, medId: string) => haroldView(s).cards.find((c) => c.medicationId === medId)!;
const reminderTexts = (s: AppState) =>
  alertViews(s, "nguyen")
    .filter((a) => a.text.startsWith("Reminder:"))
    .map((a) => a.text);
const contactLabel = (contact: boolean) => (contact ? "contact on" : "contact off");

describe("US1: Dr. Nguyen learns Harold is still waiting (AC-1, AC-2; FR-031, FR-032, FR-036)", () => {
  for (const sc of HELD_AND_ASKED) {
    for (const contact of [true, false]) {
      it(`${sc.name}, ${contactLabel(contact)}: one reminder from + 60, existing entry marked overdue and first`, () => {
        const limit = addMinutes(sc.waitStart, 60);
        const text = `Reminder: Harold is still waiting for your advice on ${sc.medName} — waiting since ${formatHHMM(sc.waitStart)}`;
        let s = sc.build(contact);
        for (const t of readings(sc.waitStart)) {
          s = tick(s, t);
          const open = nguyenView(s).openFlags;
          const entries = open.filter((f) => f.medicationName === sc.medName);
          expect(entries).toHaveLength(1); // AC-2: never a new or duplicate entry
          if (t < limit) {
            expect(reminderTexts(s)).toEqual([]);
            expect(entries[0].overdueSince).toBeNull();
          } else {
            expect(reminderTexts(s)).toEqual([text]);
            expect(open[0].flagId).toBe(sc.flagId);
            expect(entries[0].overdueSince).toBe(formatHHMM(limit));
          }
          expectInvariants(s);
        }
      });
    }

    it(`${sc.name}: advice after the escalation removes the entry and the marker, and keeps the reminder (US1-6)`, () => {
      let s = tick(sc.build(true), addMinutes(sc.waitStart, 65));
      s = giveAdvice(s, sc.flagId, "callMe");
      const open = nguyenView(s).openFlags;
      expect(open.some((f) => f.flagId === sc.flagId)).toBe(false);
      expect(open.some((f) => f.overdueSince !== null)).toBe(false);
      expect(kindCount(s, "waitReminder")).toBe(1);
      expectInvariants(s);
    });
  }

  it("FR-032: several overdue entries are ordered by how long they have been overdue", () => {
    let s = tick(s3(false), at("09:20"));
    expect(confirmDose(s, M8).needsDuplicateChoice).toBe(true);
    s = resolveDuplicateChoice(s, M8, "tookAnother");
    s = tick(s, next("00:00"));
    const open = nguyenView(s).openFlags;
    expect(open.slice(0, 2).map((f) => [f.flagId, f.overdueSince])).toEqual([
      [flagId(W, "missed"), "10:15"],
      [flagId(M8, "duplicate"), "21:00"],
    ]);
    expect(open.slice(2).every((f) => f.overdueSince === null)).toBe(true);
    expectInvariants(s);
  });
});

const WAIT_ANOTHER = "Please wait for Dr. Nguyen's advice before taking another.";
const WAIT_IT = "Please wait for Dr. Nguyen's advice before taking it.";
const hasWaitAlert = (s: AppState) => s.alerts.some((a) => a.kind === "waitReminder" || a.kind === "waitCheckIn");
const hasEscalation = (s: AppState) => s.flags.some((f) => f.escalation !== null);

describe("US4: nothing escalates when it shouldn't (B1–B4; FR-035–FR-038)", () => {
  for (const contact of [true, false]) {
    it(`US4-1 / B2: S4 (low risk), ${contactLabel(contact)}: no escalation from + 55 to + 240`, () => {
      let s = tick(s4(contact), next("07:55"));
      const nguyenBefore = alertsFor(s, "nguyen").length;
      const rachelBefore = alertsFor(s, "rachel").length;
      for (const t of readings(next("07:00"))) {
        s = tick(s, t);
        if (t === next("08:00")) {
          s = confirm(s, `warfarin@${next("08:00")}`);
          s = confirm(s, `metoprolol@${next("08:00")}`);
        }
        expect(alertsFor(s, "nguyen")).toHaveLength(nguyenBefore);
        expect(alertsFor(s, "rachel")).toHaveLength(rachelBefore);
        expect(hasWaitAlert(s)).toBe(false);
        expect(hasEscalation(s)).toBe(false);
        expect(nguyenView(s).openFlags.some((f) => f.overdueSince !== null)).toBe(false);
        expectInvariants(s);
      }
    });
  }

  it("US4-1 / B2: S4 Levothyroxine card has no escalation lines, contact on or off", () => {
    for (const contact of [true, false]) {
      let s = tick(s4(contact), next("07:55"));
      for (const t of readings(next("07:00"))) {
        s = tick(s, t);
        expect(card(s, "levothyroxine").escalationLines).toEqual([]);
        expect(card(s, "levothyroxine").onHold).toBe(true); // the low-risk hold itself is unchanged (V2)
      }
    }
  });

  it("US4-2 / B3: S5 (answered at 20:30) never escalates, and the advice lifted the hold", () => {
    let s = s5(true);
    expect(s.doses.find((d) => d.id === M20)!.status).toBe("taken");
    const rachelBefore = alertsFor(s, "rachel").length;
    for (const t of readings(at("20:00"))) {
      s = tick(s, t);
      expect(hasWaitAlert(s)).toBe(false);
      expect(hasEscalation(s)).toBe(false);
      expect(alertsFor(s, "rachel")).toHaveLength(rachelBefore);
      expect(nguyenView(s).openFlags.some((f) => f.flagId === flagId(M8, "duplicate"))).toBe(false);
      expectInvariants(s);
    }
  });

  for (const sc of HELD_AND_ASKED) {
    it(`US4-3 / B1: ${sc.name}: the dose rules are the same before and after the escalation`, () => {
      let s = sc.build(true);
      for (const t of readings(sc.waitStart)) {
        s = tick(s, t);
        const c = card(s, sc.medId);
        if (sc.medId === "metoprolol") {
          expect(c.showReminder).toBe(false);
          expect(c.confirmTargetId).toBeNull();
          expect(c.waitingForAdvice).toBe(WAIT_ANOTHER);
          if (c.doseId === M20) expect(c.statusText).toBe("Waiting for Dr. Nguyen's advice");
          expect(s.doses.find((d) => d.id === M20)!.status).toBe("held");
          expect(s.flags.some((f) => f.doseId === M20 && f.reason === "missed")).toBe(false);
        } else {
          expect(c.confirmTargetId).toBe(W);
          expect(c.needsLateCheck).toBe(true);
          expect(c.waitingForAdvice).toBe(WAIT_IT);
          expect(s.doses.find((d) => d.id === W)!.status).toBe("missed");
        }
      }
    });

    it(`US4-4 / B4: ${sc.name}: one jump to + 240 gives exactly one escalation, timed at + 60`, () => {
      const s = tick(sc.build(true), addMinutes(sc.waitStart, 240));
      const reminders = s.alerts.filter((a) => a.kind === "waitReminder");
      expect(reminders.map((a) => [a.flagId, a.createdAt])).toEqual([[sc.flagId, addMinutes(sc.waitStart, 60)]]);
      expectInvariants(s);
    });
  }
});

const NGUYEN_LINE = "Dr. Nguyen has been reminded.";
const RACHEL_LINE = "Rachel has been asked to check in.";

describe("US2: Harold's card says who has been told (AC-4; FR-034, FR-036)", () => {
  for (const sc of HELD_AND_ASKED) {
    for (const contact of [true, false]) {
      it(`${sc.name}, ${contactLabel(contact)}: lines from + 60, waiting message unchanged, no new Harold alert`, () => {
        const limit = addMinutes(sc.waitStart, 60);
        let s = tick(sc.build(contact), addMinutes(sc.waitStart, 55));
        const waiting = card(s, sc.medId).waitingForAdvice;
        // Low-risk background notices (Atorvastatin 22:00) are ignored, as the readings say
        const haroldAlertsFor = (st: AppState) => alertsFor(st, "harold").filter((a) => a.flagId === sc.flagId).length;
        const haroldAlerts = haroldAlertsFor(s);
        for (const t of readings(sc.waitStart)) {
          s = tick(s, t);
          const c = card(s, sc.medId);
          expect(c.escalationLines).toEqual(t < limit ? [] : contact ? [NGUYEN_LINE, RACHEL_LINE] : [NGUYEN_LINE]);
          expect(c.waitingForAdvice).toBe(waiting);
          expect(haroldAlertsFor(s)).toBe(haroldAlerts);
          if (!contact) expect(JSON.stringify(haroldView(s))).not.toContain("Rachel");
          for (const other of haroldView(s).cards) {
            if (other.medicationId !== sc.medId) expect(other.escalationLines).toEqual([]);
          }
        }
      });
    }

    it(`${sc.name}: advice removes the lines (US2-5)`, () => {
      let s = tick(sc.build(true), addMinutes(sc.waitStart, 65));
      expect(card(s, sc.medId).escalationLines).toHaveLength(2);
      s = giveAdvice(s, sc.flagId, "callMe");
      expect(card(s, sc.medId).escalationLines).toEqual([]);
    });
  }

  it("spec edge case: changing the safety contact after the escalation does not change what Harold is told", () => {
    let on = setSafetyContact(tick(s1(true), at("21:00")), false);
    on = tick(on, at("21:30"));
    expect(card(on, "metoprolol").escalationLines).toEqual([NGUYEN_LINE, RACHEL_LINE]);
    let off = setSafetyContact(tick(s1(false), at("21:00")), true);
    off = tick(off, at("21:30"));
    expect(card(off, "metoprolol").escalationLines).toEqual([NGUYEN_LINE]);
  });
});

/** Rachel's view as rendered: message ids are internal React keys and never shown (AlertList). */
const rachelVisible = (s: AppState) => {
  const v = rachelView(s);
  return { ...v, messages: v.messages.map(({ createdAt, read }) => ({ createdAt, read })) };
};
const FORBIDDEN_FOR_RACHEL = ["Warfarin", "Metoprolol", "missed", "duplicate", "unsure", "waiting since", "Reminder"];

describe("US3: Rachel is asked to check in again (AC-3; FR-033, B5)", () => {
  for (const sc of HELD_AND_ASKED) {
    for (const contact of [true, false]) {
      it(`${sc.name}, ${contactLabel(contact)}: ${contact ? "exactly one new message from + 60" : "no message"}, no medication details`, () => {
        const limit = addMinutes(sc.waitStart, 60);
        let s = sc.build(contact);
        for (const t of readings(sc.waitStart)) {
          s = tick(s, t);
          const messages = rachelView(s).messages;
          expect(messages).toHaveLength(contact ? (t < limit ? 1 : 2) : 0);
          if (contact && t >= limit) expect(messages.map((m) => m.createdAt)).toContain(limit);
          for (const m of messages) expect(Object.keys(m).sort()).toEqual(["createdAt", "id", "read"]);
          const visible = JSON.stringify(rachelVisible(s));
          for (const word of FORBIDDEN_FOR_RACHEL) expect(visible).not.toContain(word);
          expectInvariants(s);
        }
      });
    }
  }

  it("spec edge case: designating Rachel after the escalation sends no late message", () => {
    let s = setSafetyContact(tick(s1(false), at("21:00")), true);
    for (const t of [at("21:05"), at("22:00"), next("00:00")]) {
      s = tick(s, t);
      expect(rachelView(s).messages).toHaveLength(0);
    }
  });

  it("spec edge case / FR-020: un-designating Rachel after the escalation withdraws nothing, and the toggle still works during a wait", () => {
    let s = tick(s1(true), at("20:30"));
    s = setSafetyContact(setSafetyContact(s, false), true); // toggle during the wait (FR-020)
    s = tick(s, at("21:00"));
    expect(alertsFor(s, "rachel")).toHaveLength(2);
    s = tick(setSafetyContact(s, false), at("22:00"));
    expect(alertsFor(s, "rachel")).toHaveLength(2);
    expect(rachelView(s).isSafetyContact).toBe(false);
    expectInvariants(s);
  });
});
