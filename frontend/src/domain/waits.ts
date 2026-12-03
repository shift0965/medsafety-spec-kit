// A4-CR-2 / QR-1: escalate a high-risk wait for Dr. Nguyen's advice (specs/002-advice-wait-escalation,
// FR-029–FR-038; research R15–R17). A wait is derived from its flag; the escalation is stored on the
// flag once, because it must happen exactly once and must remember whether Rachel was asked.
// Escalation never changes a dose and never gives dosing advice (FR-035).
import type { Alert, AppState, Flag, Instant } from "./types";
import { WAIT_LIMIT_MINUTES } from "./types";
import { addMinutes } from "./time";
import { heldDose } from "./advice";

// FR-029, FR-038 (R15, R16): when Harold started waiting for advice on this flag, or null.
// Does not compare with the clock.
export function waitStart(state: AppState, flag: Flag): Instant | null {
  if (flag.status !== "open" || flag.riskLevel !== "high") return null;
  if (flag.reason === "duplicate" || flag.reason === "unsure") {
    const held = heldDose(state, flag);
    if (!held || held.confirmations.length > 0 || held.status === "skipped") return null;
    // R16: a flag raised after the held dose's due time starts the wait at the flag time
    return held.dueAt > flag.raisedAt ? held.dueAt : flag.raisedAt;
  }
  // "Ask Dr. Nguyen" on a missed high-risk dose (FR-015); "I already took it" first is not a wait
  if (flag.adviceRequestedAt !== null && flag.takenBeforeRequest === false) return flag.adviceRequestedAt;
  return null;
}

// FR-030
export function waitLimit(state: AppState, flag: Flag): Instant | null {
  const start = waitStart(state, flag);
  return start === null ? null : addMinutes(start, WAIT_LIMIT_MINUTES);
}

function waitAlert(flag: Flag, kind: "waitReminder" | "waitCheckIn", createdAt: Instant): Alert {
  const toRachel = kind === "waitCheckIn";
  return {
    id: `alert:${flag.id}:${kind}`,
    flagId: flag.id,
    recipient: toRachel ? "rachel" : "nguyen",
    urgency: "urgent",
    contentLevel: toRachel ? "checkInOnly" : "full",
    kind,
    createdAt,
    read: false,
  };
}

// FR-030–FR-033, FR-035, FR-037, FR-038 (R17, R18): once per wait and in the same update, record the
// escalation, remind Dr. Nguyen and, if Rachel is the safety contact, ask her to check in.
// Times come from the wait, not from the clock, so a jump past the limit gives the same result.
export function escalateWaits(state: AppState): AppState {
  const alerts: Alert[] = [];
  let changed = false;
  const flags = state.flags.map((flag) => {
    if (flag.escalation !== null) return flag; // FR-037: once per wait
    const start = waitStart(state, flag);
    if (start === null || start > state.clock) return flag;
    const overdueSince = addMinutes(start, WAIT_LIMIT_MINUTES);
    if (overdueSince > state.clock) return flag;
    const rachelAsked = state.consent.rachelIsSafetyContact;
    alerts.push(waitAlert(flag, "waitReminder", overdueSince));
    if (rachelAsked) alerts.push(waitAlert(flag, "waitCheckIn", overdueSince));
    changed = true;
    return { ...flag, escalation: { waitStartedAt: start, overdueSince, rachelAsked } };
  });
  if (!changed) return state;
  return { ...state, flags, alerts: [...state.alerts, ...alerts] };
}
