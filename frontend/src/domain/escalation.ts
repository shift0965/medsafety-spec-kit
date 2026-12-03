// QR-1: remind the people who can help when a high-risk advice wait reaches one hour.
import { heldDose } from "./advice";
import { addMinutes } from "./time";
import type { Alert, AppState, Flag } from "./types";

export function adviceWaitStart(state: AppState, flag: Flag): string | null {
  if (flag.status !== "open" || flag.riskLevel !== "high") return null;
  if (flag.reason === "missed") {
    return flag.takenBeforeRequest === false ? flag.adviceRequestedAt : null;
  }
  return heldDose(state, flag)?.dueAt ?? null;
}

export function adviceReminder(state: AppState, flagId: string): Alert | undefined {
  return state.alerts.find((alert) => alert.flagId === flagId &&
    alert.kind === "adviceReminder" && alert.recipient === "nguyen");
}

export function escalateAdviceWaits(state: AppState): AppState {
  const reminders: Alert[] = [];
  for (const flag of state.flags) {
    const startedAt = adviceWaitStart(state, flag);
    if (!startedAt || adviceReminder(state, flag.id)) continue;
    const deadline = addMinutes(startedAt, 60);
    if (state.clock < deadline) continue;

    const reminder: Alert = {
      id: `alert:${flag.id}:adviceReminder:nguyen`,
      flagId: flag.id,
      recipient: "nguyen",
      urgency: "urgent",
      contentLevel: "full",
      kind: "adviceReminder",
      createdAt: deadline,
      waitStartedAt: startedAt,
      read: false,
    };
    reminders.push(reminder);
    if (state.consent.rachelIsSafetyContact) {
      reminders.push({
        ...reminder,
        id: `alert:${flag.id}:adviceReminder:rachel`,
        recipient: "rachel",
        contentLevel: "checkInOnly",
      });
    }
  }
  return reminders.length ? { ...state, alerts: [...state.alerts, ...reminders] } : state;
}
