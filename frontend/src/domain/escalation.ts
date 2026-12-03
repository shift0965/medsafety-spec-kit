// A4-CR-2 (QR-1, G-45): when a high-risk wait for Dr. Nguyen's advice goes on too long, the people
// who can help are told that Harold is still waiting. The app never releases the dose or advises.
import type { Alert, AppState, Flag, Instant } from "./types";
import { WAIT_LIMIT_MINUTES } from "./types";
import { addMinutes } from "./time";
import { heldDose } from "./advice";

/**
 * When Harold's high-risk wait for this flag started, or null when he is not waiting.
 * (a) the due time of the dose an open duplicate/unsure flag holds, or
 * (b) the moment he chose "Ask Dr. Nguyen" on a missed dose. "I already took it" is not a wait:
 * nothing is on hold for it.
 */
export function waitStartedAt(state: AppState, flag: Flag): Instant | null {
  if (flag.status !== "open" || flag.riskLevel !== "high") return null;
  if (flag.reason === "missed") {
    return flag.takenBeforeRequest === false ? flag.adviceRequestedAt : null;
  }
  const held = heldDose(state, flag);
  if (!held || (held.status !== "held" && held.status !== "scheduled")) return null;
  // a flag raised after the due time cannot have been waiting before it existed
  return held.dueAt > flag.raisedAt ? held.dueAt : flag.raisedAt;
}

function makeReminder(flag: Flag, recipient: "nguyen" | "rachel", at: Instant): Alert {
  return {
    id: `alert:${flag.id}:${recipient}:waitReminder`,
    flagId: flag.id,
    recipient,
    urgency: "urgent",
    // Rachel's message carries no medication details (FR-021)
    contentLevel: recipient === "rachel" ? "checkInOnly" : "full",
    kind: "waitReminder",
    createdAt: at,
    read: false,
  };
}

function escalate(state: AppState, flagId: string, waitStart: Instant, at: Instant): AppState {
  const flag = state.flags.find((f) => f.id === flagId)!;
  if (flag.escalation) return state; // once per wait
  const rachelAsked = state.consent.rachelIsSafetyContact;
  const alerts = [makeReminder(flag, "nguyen", at), ...(rachelAsked ? [makeReminder(flag, "rachel", at)] : [])];
  return {
    ...state,
    flags: state.flags.map((f) =>
      f.id === flagId ? { ...f, escalation: { waitStartedAt: waitStart, escalatedAt: at, rachelAsked } } : f,
    ),
    alerts: [...state.alerts, ...alerts],
  };
}

// QR-1: runs inside tick, so every part of the escalation lands in the same update. The alerts are
// stamped with the moment the limit was reached, even when the clock jumped well past it.
export function escalateOverdueWaits(state: AppState, now: Instant): AppState {
  const overdue = state.flags
    .filter((f) => !f.escalation)
    .flatMap((f) => {
      const start = waitStartedAt(state, f);
      if (start === null) return [];
      const limit = addMinutes(start, WAIT_LIMIT_MINUTES);
      return limit <= now ? [{ id: f.id, start, limit }] : [];
    })
    .sort((a, b) => a.limit.localeCompare(b.limit));
  let next = state;
  for (const { id, start, limit } of overdue) next = escalate(next, id, start, limit);
  return next;
}
