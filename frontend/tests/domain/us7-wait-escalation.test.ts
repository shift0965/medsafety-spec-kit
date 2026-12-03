import { describe, expect, it } from "vitest";
import { nextEvent, tick } from "../../src/domain/clock";
import { confirmDose, markUnsure, resolveDuplicateChoice } from "../../src/domain/doses";
import { giveAdvice, respondToLateCheck } from "../../src/domain/advice";
import { rachelView, setSafetyContact } from "../../src/domain/consent";
import { haroldView, nguyenView } from "../../src/domain/views";
import { addMinutes, nextDay } from "../../src/domain/time";
import type { AppState, Instant, PersonId } from "../../src/domain/types";
import { DAY, alertsFor, at, dose, doseId, expectInvariants, start } from "./helpers";

const L = doseId("levothyroxine", "07:00");
const W = doseId("warfarin", "08:00");
const M8 = doseId("metoprolol", "08:00");
const M20 = doseId("metoprolol", "20:00");
const A20 = doseId("atorvastatin", "20:00");
const DAY2 = nextDay(DAY);
const at2 = (hhmm: string) => `${DAY2}T${hhmm}`;
const WAIT_ANOTHER = "Please wait for Dr. Nguyen's advice before taking another.";
const WAIT_IT = "Please wait for Dr. Nguyen's advice before taking it.";
const NGUYEN_TOLD = "Dr. Nguyen has been reminded.";
const RACHEL_TOLD = "Rachel has been asked to check in.";

const card = (s: AppState, medId: string) => haroldView(s).cards.find((c) => c.medicationId === medId)!;
const flagId = (dId: string, reason: string) => `flag:${dId}:${reason}`;
const flag = (s: AppState, id: string) => s.flags.find((f) => f.id === id)!;
const reminders = (s: AppState, who: PersonId) => s.alerts.filter((a) => a.kind === "waitReminder" && a.recipient === who);
const entries = (s: AppState, name: string) => nguyenView(s).openFlags.filter((o) => o.medicationName === name);
const reminderTexts = (s: AppState) => nguyenView(s).alerts.filter((a) => a.id.includes(":waitReminder:")).map((a) => a.text);
const withContact = (on: boolean) => setSafetyContact(start(), on);

/** S1: Warfarin and Metoprolol confirmed at 08:00, "Yes, I took another" on Metoprolol at 08:05. */
function s1(contact: boolean): AppState {
  let s = tick(withContact(contact), at("08:00"));
  s = confirmDose(s, W).state;
  s = confirmDose(s, M8).state;
  s = tick(s, at("08:05"));
  expect(confirmDose(s, M8).needsDuplicateChoice).toBe(true);
  return resolveDuplicateChoice(s, M8, "tookAnother");
}

/** S2: Warfarin confirmed at 08:00, "I'm not sure" on Metoprolol at 08:10. */
function s2(contact: boolean): AppState {
  let s = tick(withContact(contact), at("08:00"));
  s = confirmDose(s, W).state;
  return markUnsure(tick(s, at("08:10")), M8);
}

/** S3: Metoprolol confirmed at 08:00, Warfarin missed at 09:00, "Ask Dr. Nguyen" at 09:15. */
function s3(contact: boolean): AppState {
  let s = tick(withContact(contact), at("08:00"));
  s = confirmDose(s, M8).state;
  return respondToLateCheck(tick(s, at("09:15")), W, "ask");
}

const RUNS = [
  { name: "S1 held after duplicate", build: s1, waitStart: at("20:00"), med: "metoprolol", medName: "Metoprolol", flag: flagId(M8, "duplicate") },
  { name: "S2 held after unsure", build: s2, waitStart: at("20:00"), med: "metoprolol", medName: "Metoprolol", flag: flagId(M8, "unsure") },
  { name: "S3 Ask Dr. Nguyen", build: s3, waitStart: at("09:15"), med: "warfarin", medName: "Warfarin", flag: flagId(W, "missed") },
];

describe("US7: people who can help learn that Harold is still waiting", () => {
  it("US7-1 / FR-029: nothing is escalated at 55 minutes", () => {
    const at0805 = s1(true);
    const rachelBefore = alertsFor(at0805, "rachel").length;
    const s = tick(at0805, at("20:55"));
    expect(s.alerts.filter((a) => a.kind === "waitReminder")).toHaveLength(0);
    expect(flag(s, flagId(M8, "duplicate")).overdueSince).toBeNull();
    expect(entries(s, "Metoprolol")).toEqual([expect.objectContaining({ overdueSince: null })]);
    expect(card(s, "metoprolol").whoWasTold).toEqual([]);
    expect(alertsFor(s, "rachel")).toHaveLength(rachelBefore);
    expectInvariants(s);
  });

  it("US7-2 / FR-029, FR-021, FR-024: at 60 minutes, one update reminds, marks, asks Rachel and tells Harold", () => {
    const s = tick(s1(true), at("21:00"));
    expect(reminders(s, "nguyen")).toEqual([
      expect.objectContaining({ urgency: "urgent", contentLevel: "full", createdAt: at("21:00") }),
    ]);
    expect(reminderTexts(s)).toEqual([
      "Metoprolol — Taken twice — still waiting for your advice: Harold has been waiting since 20:00",
    ]);
    const open = nguyenView(s).openFlags;
    // the Levothyroxine low-risk missed flag (07:30) was listed first before the escalation
    expect(open.length).toBeGreaterThan(1);
    expect(open[0]).toEqual(expect.objectContaining({ flagId: flagId(M8, "duplicate"), overdueSince: "Overdue since 20:00" }));
    expect(entries(s, "Metoprolol")).toHaveLength(1);
    expect(reminders(s, "rachel")).toEqual([expect.objectContaining({ urgency: "urgent", contentLevel: "checkInOnly" })]);
    const c = card(s, "metoprolol");
    expect(c.whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expect(c.waitingForAdvice).toBe(WAIT_ANOTHER);
    expectInvariants(s);
  });

  it("US7-3 / FR-030, B1: the escalation keeps the dose held and adds nothing for Harold but the lines", () => {
    const before = tick(s1(true), at("20:55"));
    const haroldAlertsBefore = haroldView(before).alerts.map((a) => a.text);
    for (const t of [at("21:00"), at2("00:00")]) {
      const s = tick(before, t);
      const d = dose(s, "metoprolol", "20:00");
      expect(d.status).toBe("held");
      expect(d.reminderShownAt).toBeNull();
      expect(card(s, "metoprolol").confirmTargetId).not.toBe(M20);
      expect(card(s, "metoprolol").showReminder).toBe(false);
      expect(s.flags.some((f) => f.doseId === M20 && f.reason === "missed")).toBe(false);
      // earlier alerts keep their wording; by 00:00 Atorvastatin's low-risk 22:00 notice is background
      expect(haroldView(s).alerts.map((a) => a.text)).toEqual(expect.arrayContaining(haroldAlertsBefore));
      if (t === at("21:00")) expect(haroldView(s).alerts).toHaveLength(haroldAlertsBefore.length);
      expect(alertsFor(s, "harold").some((a) => a.kind === "waitReminder")).toBe(false);
      expect(card(s, "metoprolol").waitingForAdvice).toBe(WAIT_ANOTHER);
      expectInvariants(s);
    }
  });

  it("US7-4 / FR-029, FR-021: with the safety contact off, only Dr. Nguyen is reminded and Rachel is never named", () => {
    const s = tick(s2(false), at("21:00"));
    expect(reminderTexts(s)).toEqual([
      "Metoprolol — Patient not sure if taken — still waiting for your advice: Harold has been waiting since 20:00",
    ]);
    expect(nguyenView(s).openFlags[0]).toEqual(expect.objectContaining({ flagId: flagId(M8, "unsure"), overdueSince: "Overdue since 20:00" }));
    expect(alertsFor(s, "rachel")).toHaveLength(0);
    expect(card(s, "metoprolol").whoWasTold).toEqual([NGUYEN_TOLD]);
    expectInvariants(s);
  });

  it("US7-5 / FR-029, FR-015: 'Ask Dr. Nguyen' at 09:15 escalates at 10:15 and keeps 'I took it'", () => {
    let s = tick(s3(true), at("10:10"));
    expect(s.alerts.filter((a) => a.kind === "waitReminder")).toHaveLength(0);
    s = tick(s, at("10:15"));
    expect(reminderTexts(s)).toEqual([
      "Warfarin — Missed dose — still waiting for your advice: Harold has been waiting since 09:15",
    ]);
    expect(nguyenView(s).openFlags[0]).toEqual(expect.objectContaining({ flagId: flagId(W, "missed"), overdueSince: "Overdue since 09:15" }));
    expect(dose(s, "warfarin", "08:00").confirmations).toEqual([]);
    const c = card(s, "warfarin");
    expect(c.confirmTargetId).toBe(W);
    expect(c.needsLateCheck).toBe(true);
    expect(c.waitingForAdvice).toBe(WAIT_IT);
    expect(c.whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expectInvariants(s);
  });

  for (const run of RUNS) {
    for (const contact of [true, false]) {
      it(`US7-6 / B4: ${run.name}, contact ${contact ? "on" : "off"}: first seen at +60, exactly one of each at +240`, () => {
        let s = tick(run.build(contact), addMinutes(run.waitStart, 55));
        const rachelAt55 = alertsFor(s, "rachel").length;
        expect(reminders(s, "nguyen")).toHaveLength(0);
        expect(card(s, run.med).whoWasTold).toEqual([]);
        for (let m = 60; m <= 120; m += 5) {
          s = tick(s, addMinutes(run.waitStart, m));
          expect(reminders(s, "nguyen")).toHaveLength(1);
          expect(entries(s, run.medName)).toHaveLength(1);
          expect(nguyenView(s).openFlags[0].flagId).toBe(run.flag);
          expectInvariants(s);
        }
        s = tick(s, addMinutes(run.waitStart, 240));
        expect(reminders(s, "nguyen")).toEqual([expect.objectContaining({ flagId: run.flag })]);
        expect(reminderTexts(s)[0]).toContain(`${run.medName} — `);
        expect(reminderTexts(s)[0]).toContain(`Harold has been waiting since ${run.waitStart.slice(11)}`);
        expect(entries(s, run.medName)).toHaveLength(1);
        expect(reminders(s, "rachel")).toHaveLength(contact ? 1 : 0);
        expect(alertsFor(s, "rachel")).toHaveLength(rachelAt55 + (contact ? 1 : 0));
        expect(card(s, run.med).whoWasTold).toEqual(contact ? [NGUYEN_TOLD, RACHEL_TOLD] : [NGUYEN_TOLD]);
        expectInvariants(s);
      });
    }
  }

  for (const contact of [true, false]) {
    it(`US7-7 / FR-017, B2: a low-risk wait is never escalated (contact ${contact ? "on" : "off"})`, () => {
      let s = markUnsure(tick(withContact(contact), at("07:05")), L);
      s = tick(s, at("08:00"));
      s = confirmDose(confirmDose(s, W).state, M8).state;
      s = tick(s, at("20:00"));
      s = confirmDose(confirmDose(s, M20).state, A20).state;
      for (let t: Instant = at("21:00"); t <= at2("07:00"); t = addMinutes(t, 60)) s = tick(s, t);
      expect(dose(s, "levothyroxine", "07:00").status).toBe("unsure");
      expect(s.doses.find((d) => d.id === `levothyroxine@${at2("07:00")}`)!.status).toBe("held");
      for (let t: Instant = at2("07:55"); t <= at2("11:00"); t = addMinutes(t, 5)) {
        s = tick(s, t);
        if (t === at2("08:00")) {
          s = confirmDose(confirmDose(s, `warfarin@${at2("08:00")}`).state, `metoprolol@${at2("08:00")}`).state;
        }
        expect(s.alerts.filter((a) => a.kind === "waitReminder")).toHaveLength(0);
        expect(alertsFor(s, "nguyen")).toHaveLength(0);
        expect(alertsFor(s, "rachel")).toHaveLength(0);
        expect(s.flags.every((f) => f.overdueSince === null)).toBe(true);
        expect(card(s, "levothyroxine").whoWasTold).toEqual([]);
        expectInvariants(s);
      }
    });
  }

  it("US7-8 / FR-027, B3: advice before the limit means no escalation, and the hold is lifted as in V2", () => {
    let s = tick(s1(true), at("20:30"));
    s = giveAdvice(s, flagId(M8, "duplicate"), "takeNextAsUsual");
    expect(dose(s, "metoprolol", "20:00")).toEqual(expect.objectContaining({ status: "due", releasedAt: at("20:30") }));
    const result = confirmDose(s, M20);
    expect(result.needsDuplicateChoice).toBe(false);
    s = result.state;
    for (let t: Instant = at("20:35"); t <= at2("00:00"); t = addMinutes(t, 5)) {
      s = tick(s, t);
      expect(s.alerts.filter((a) => a.kind === "waitReminder")).toHaveLength(0);
      expect(s.flags.every((f) => f.overdueSince === null)).toBe(true);
      expect(card(s, "metoprolol").whoWasTold).toEqual([]);
    }
    expectInvariants(s);
  });

  it("US7-9 / FR-030: advice after the escalation ends the wait without withdrawing anything", () => {
    let s = tick(s1(true), at("21:00"));
    const alertsBefore = s.alerts;
    s = giveAdvice(s, flagId(M8, "duplicate"), "skipNextDose");
    expect(entries(s, "Metoprolol")).toHaveLength(0);
    expect(card(s, "metoprolol").whoWasTold).toEqual([]);
    expect(s.alerts).toEqual(alertsBefore);
    s = tick(s, at2("00:00"));
    expect(reminders(s, "nguyen")).toHaveLength(1);
    expect(reminders(s, "rachel")).toHaveLength(1);
    expectInvariants(s);
  });

  it("US7-10 / FR-029, FR-028: 'I already took it' during an 'Ask Dr. Nguyen' wait ends it", () => {
    let s = respondToLateCheck(tick(s3(true), at("09:40")), W, "alreadyTook");
    expect(dose(s, "warfarin", "08:00").status).toBe("takenLate");
    for (const t of [at("10:15"), at("13:15")]) {
      s = tick(s, t);
      expect(s.alerts.filter((a) => a.kind === "waitReminder")).toHaveLength(0);
      expect(entries(s, "Warfarin")).toEqual([expect.objectContaining({ flagId: flagId(W, "missed"), overdueSince: null })]);
      const c = card(s, "warfarin");
      expect(c.waitingForAdvice).toBeNull();
      expect(c.statusText).toBe("Taken late at 09:40");
      expect(c.whoWasTold).toEqual([]);
      expectInvariants(s);
    }
  });

  it("edge case / FR-030: 'I already took it' after the escalation removes the marker and lines, keeps the alerts", () => {
    let s = tick(s3(true), at("10:15"));
    s = respondToLateCheck(tick(s, at("10:20")), W, "alreadyTook");
    expect(entries(s, "Warfarin")).toEqual([expect.objectContaining({ overdueSince: null })]);
    expect(card(s, "warfarin").whoWasTold).toEqual([]);
    expect(card(s, "warfarin").waitingForAdvice).toBeNull();
    s = tick(s, at("13:15"));
    expect(reminders(s, "nguyen")).toHaveLength(1);
    expect(reminders(s, "rachel")).toHaveLength(1);
    expectInvariants(s);
  });

  it("edge case: choosing 'Ask Dr. Nguyen' again keeps the first start time", () => {
    let s = respondToLateCheck(tick(s3(true), at("09:30")), W, "ask");
    expect(flag(s, flagId(W, "missed")).adviceRequestedAt).toBe(at("09:15"));
    s = tick(s, at("10:15"));
    expect(reminderTexts(s)).toEqual([expect.stringContaining("Harold has been waiting since 09:15")]);
    expectInvariants(s);
  });

  it("edge case / R16: a clock jump past the limit escalates once, as if stepping", () => {
    const jumped = tick(s1(true), at("21:30"));
    const stepped = tick(tick(tick(s1(true), at("20:00")), at("21:00")), at("21:30"));
    expect(reminders(jumped, "nguyen")).toEqual([expect.objectContaining({ createdAt: at("21:00") })]);
    expect(flag(jumped, flagId(M8, "duplicate")).overdueSince).toBe(at("20:00"));
    expect(nguyenView(jumped).openFlags[0].overdueSince).toBe("Overdue since 20:00");
    expect(jumped.alerts).toEqual(stepped.alerts);
    expect(jumped.flags).toEqual(stepped.flags);
    expectInvariants(jumped);
  });

  it("edge case: several waits on different medications are each escalated once, earliest first", () => {
    let s = tick(withContact(true), at("08:00"));
    s = confirmDose(s, M8).state;
    s = tick(s, at("08:05"));
    s = resolveDuplicateChoice(s, M8, "tookAnother");
    s = respondToLateCheck(tick(s, at("09:15")), W, "ask");
    s = tick(s, at("10:15"));
    expect(reminders(s, "nguyen").map((a) => a.flagId)).toEqual([flagId(W, "missed")]);
    s = tick(s, at("21:00"));
    expect(reminders(s, "nguyen").map((a) => a.flagId).sort()).toEqual([flagId(M8, "duplicate"), flagId(W, "missed")].sort());
    expect(reminders(s, "rachel")).toHaveLength(2);
    expect(nguyenView(s).openFlags.slice(0, 2).map((o) => o.flagId)).toEqual([flagId(W, "missed"), flagId(M8, "duplicate")]);
    expect(card(s, "warfarin").whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expect(card(s, "metoprolol").whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expectInvariants(s);
  });

  it("edge case: two waits on one medication give one reminder per flag but each card line once", () => {
    let s = tick(withContact(true), at("08:00"));
    s = confirmDose(s, W).state;
    s = markUnsure(tick(s, at("08:10")), M8);
    s = confirmDose(tick(s, at("08:15")), M8).state; // remembers: taken, unsure flag kept
    s = tick(s, at("08:20"));
    expect(confirmDose(s, M8).needsDuplicateChoice).toBe(true);
    s = resolveDuplicateChoice(s, M8, "tookAnother");
    s = tick(s, at("21:00"));
    expect(reminders(s, "nguyen").map((a) => a.flagId).sort()).toEqual([flagId(M8, "duplicate"), flagId(M8, "unsure")].sort());
    expect(card(s, "metoprolol").whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expectInvariants(s);
  });

  it("edge case: the safety-contact setting at the limit decides; later changes send or withdraw nothing", () => {
    let off = tick(s1(false), at("21:00"));
    off = tick(setSafetyContact(off, true), at("21:30"));
    expect(alertsFor(off, "rachel")).toHaveLength(0);
    expect(card(off, "metoprolol").whoWasTold).toEqual([NGUYEN_TOLD]);

    let on = tick(s1(true), at("21:00"));
    on = tick(setSafetyContact(on, false), at("21:30"));
    expect(reminders(on, "rachel")).toHaveLength(1);
    expect(card(on, "metoprolol").whoWasTold).toEqual([NGUYEN_TOLD, RACHEL_TOLD]);
    expectInvariants(off);
    expectInvariants(on);
  });

  it("B5 / FR-021: Rachel's extra message has no medication details", () => {
    for (const s of [tick(s1(true), at("21:00")), tick(s3(true), at("10:15"))]) {
      const v = rachelView(s);
      for (const m of v.messages) expect(Object.keys(m).sort()).toEqual(["createdAt", "id", "read"]);
      const text = JSON.stringify({ ...v, messages: v.messages.map(({ createdAt, read }) => ({ createdAt, read })) });
      for (const word of ["Metoprolol", "Warfarin", "Overdue", "waiting since"]) expect(text).not.toContain(word);
    }
  });

  it("R16: Next event goes to the wait limit", () => {
    expect(nextEvent(tick(s1(true), at("20:00")))).toBe(at("21:00"));
    expect(nextEvent(s3(true))).toBe(at("10:15"));
  });
});
