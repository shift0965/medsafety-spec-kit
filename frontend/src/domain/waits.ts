// High-risk waits for Dr. Nguyen's advice and their one-time escalation (G-45; research R15, R16).
// The wait is derived from the flag and its held dose; only the escalation is stored.
import type { Alert, AppState, Flag, Instant, PersonId } from "./types";
import { WAIT_LIMIT_MINUTES } from "./types";
import { addMinutes } from "./time";
import { findDose } from "./doses";
import { heldDose } from "./advice";

// FR-029: when Harold started waiting on this flag, or null if he is not (or no longer) waiting
export function waitStart(state: AppState, flag: Flag): Instant | null {
  if (flag.status !== "open" || flag.riskLevel !== "high") return null;
  if (flag.reason === "missed") {
    // "Ask Dr. Nguyen" starts the wait; "I already took it" records the dose and ends it
    const asked = flag.takenBeforeRequest === false && findDose(state, flag.doseId).status === "missed";
    return asked ? flag.adviceRequestedAt : null;
  }
  const held = heldDose(state, flag);
  return held?.status === "held" ? held.dueAt : null;
}

// FR-029, FR-030: the overdue marker and Harold's lines show only while the wait is still running
export function isOverdue(state: AppState, flag: Flag): boolean {
  return flag.overdueSince !== null && waitStart(state, flag) !== null;
}

/** Wait limits of running waits that have not been escalated yet (for the demo bar). */
export function pendingWaitLimits(state: AppState): Instant[] {
  return state.flags
    .filter((f) => f.overdueSince === null)
    .map((f) => waitStart(state, f))
    .filter((t): t is Instant => t !== null)
    .map((t) => addMinutes(t, WAIT_LIMIT_MINUTES));
}

function waitReminder(flag: Flag, recipient: PersonId, contentLevel: Alert["contentLevel"], at: Instant): Alert {
  return {
    id: `alert:${flag.id}:waitReminder:${recipient}`,
    flagId: flag.id,
    recipient,
    urgency: "urgent",
    contentLevel,
    kind: "waitReminder",
    createdAt: at, // research R16: the wait limit, so a clock jump gives the same records
    read: false,
  };
}

// FR-029, FR-030, FR-021: once per wait, in the same update; never changes a dose, never alerts Harold
export function escalateWaits(state: AppState): AppState {
  const due = state.flags
    .filter((f) => f.overdueSince === null)
    .map((f) => ({ flag: f, start: waitStart(state, f) }))
    .filter((w): w is { flag: Flag; start: Instant } => w.start !== null)
    .map((w) => ({ ...w, limit: addMinutes(w.start, WAIT_LIMIT_MINUTES) }))
    .filter((w) => w.limit <= state.clock)
    .sort((a, b) => a.limit.localeCompare(b.limit));
  let next = state;
  for (const { flag, start, limit } of due) {
    const alerts = [waitReminder(flag, "nguyen", "full", limit)];
    if (next.consent.rachelIsSafetyContact) alerts.push(waitReminder(flag, "rachel", "checkInOnly", limit));
    next = {
      ...next,
      flags: next.flags.map((f) => (f.id === flag.id ? { ...f, overdueSince: start } : f)),
      alerts: [...next.alerts, ...alerts],
    };
  }
  return next;
}
