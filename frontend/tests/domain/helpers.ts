import { expect } from "vitest";
import type { AppState, Dose } from "../../src/domain/types";
import { createSeedState } from "../../src/domain/seed";
import { tick } from "../../src/domain/clock";
import { windowClosesAt } from "../../src/domain/doses";
import { rachelView } from "../../src/domain/consent";
import { heldDose } from "../../src/domain/advice";
import { waitLimit } from "../../src/domain/waits";
import { addMinutes } from "../../src/domain/time";

export const DAY = "2026-11-14";
export const at = (hhmm: string) => `${DAY}T${hhmm}`;

/** Seed state with today's doses created, clock at 06:45. */
export function start(): AppState {
  const s = createSeedState(DAY);
  return tick(s, s.clock);
}

export const doseId = (medId: string, hhmm: string) => `${medId}@${at(hhmm)}`;

export function dose(state: AppState, medId: string, hhmm: string): Dose {
  return state.doses.find((d) => d.id === doseId(medId, hhmm))!;
}

export const alertsFor = (state: AppState, who: string) => state.alerts.filter((a) => a.recipient === who);

/** Invariants 1–5 and 9–18 from contracts/domain-api.md (14–18: specs/002 A4-CR-2). */
export function expectInvariants(state: AppState) {
  for (const f of state.flags) {
    const d = state.doses.find((x) => x.id === f.doseId)!;
    // 1. FR-014: missed flags only once the window has closed
    if (f.reason === "missed") expect(state.clock >= windowClosesAt(state, d)).toBe(true);
    const forFlag = state.alerts.filter((a) => a.flagId === f.id && a.kind === "flag");
    if (f.riskLevel === "high") {
      // 2. FR-016
      expect(forFlag.filter((a) => a.recipient === "harold" && a.urgency === "urgent")).toHaveLength(1);
      expect(forFlag.filter((a) => a.recipient === "nguyen" && a.urgency === "urgent")).toHaveLength(1);
    } else {
      // 3. FR-017
      expect(forFlag.filter((a) => a.recipient !== "harold")).toHaveLength(0);
    }
  }
  // 4. FR-021
  for (const a of alertsFor(state, "rachel")) expect(a.contentLevel).toBe("checkInOnly");
  // 5. FR-019, FR-022
  const shared = new Set(state.medications.filter((m) => m.sharedWithRachel).map((m) => m.id));
  for (const m of rachelView(state).medications) expect(shared.has(m.id)).toBe(true);
  // 9. a dose that left `scheduled` always has its snapshot
  for (const d of state.doses) {
    if (d.status !== "scheduled") {
      expect(d.windowMinutes).not.toBeNull();
      expect(d.riskLevel).not.toBeNull();
    }
  }
  // 10. V2 (FR-009, FR-027): held and skipped doses never get a missed flag; held doses no reminder
  for (const d of state.doses) {
    if (d.status === "held" || d.status === "skipped") {
      expect(state.flags.some((f) => f.doseId === d.id && f.reason === "missed")).toBe(false);
    }
    if (d.status === "held") expect(d.reminderShownAt).toBeNull();
  }
  // 11. V2 (FR-008, FR-009): only an open unsure/duplicate flag's next dose is held, and it is
  // never due once its due time is reached
  const heldIds = new Set(
    state.flags.map((f) => heldDose(state, f)?.id).filter((id): id is string => id !== undefined),
  );
  for (const d of state.doses) {
    if (d.status === "held") expect(heldIds.has(d.id)).toBe(true);
    if (heldIds.has(d.id) && d.dueAt <= state.clock) expect(["due", "scheduled"]).not.toContain(d.status);
  }
  // 12. V2 (FR-025, FR-027): one advice per resolved flag, and advice only on resolved flags
  for (const f of state.flags) {
    const n = state.advice.filter((a) => a.flagId === f.id).length;
    expect(n).toBe(f.status === "resolved" ? 1 : 0);
  }
  // 13. V2 (C2): Rachel never gets advice requests or advice
  expect(alertsFor(state, "rachel").some((a) => a.kind === "adviceRequest")).toBe(false);
  expect(JSON.stringify(rachelView(state))).not.toContain("Dr. Nguyen:");

  // A4 invariants (specs/002-advice-wait-escalation/contracts/domain-api.md)
  const waitKinds = new Set(["waitReminder", "waitCheckIn"]);
  for (const f of state.flags) {
    const reminders = state.alerts.filter((a) => a.flagId === f.id && a.kind === "waitReminder");
    const checkIns = state.alerts.filter((a) => a.flagId === f.id && a.kind === "waitCheckIn");
    const e = f.escalation;
    if (e) {
      // 14. FR-030, FR-038: only high risk, exactly 60 min after the wait start, never in the future
      expect(f.riskLevel).toBe("high");
      expect(e.overdueSince).toBe(addMinutes(e.waitStartedAt, 60));
      expect(e.overdueSince <= state.clock).toBe(true);
      // 15. FR-031, FR-037: exactly one urgent reminder to Dr. Nguyen, timed at the overdue time
      expect(reminders).toHaveLength(1);
      expect(reminders[0]).toMatchObject({ recipient: "nguyen", urgency: "urgent", createdAt: e.overdueSince });
    } else {
      expect(reminders).toHaveLength(0);
    }
    // 16. FR-033, B5: Rachel's check-in only when she was asked, and only "check in" content
    expect(checkIns).toHaveLength(e?.rachelAsked ? 1 : 0);
    for (const a of checkIns) expect(a).toMatchObject({ recipient: "rachel", contentLevel: "checkInOnly" });
    // 17. FR-038: no wait alerts for low-risk flags
    if (f.riskLevel === "low") expect(reminders.length + checkIns.length).toBe(0);
    // 18. FR-030: an open high-risk flag past its wait limit has been escalated
    const limit = waitLimit(state, f);
    if (f.status === "open" && limit !== null && limit <= state.clock) expect(e).not.toBeNull();
  }
  // 17. R18: Harold never receives a wait alert
  expect(state.alerts.some((a) => a.recipient === "harold" && waitKinds.has(a.kind))).toBe(false);
}
