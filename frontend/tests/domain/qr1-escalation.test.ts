import { expect, it } from "vitest";
import { giveAdvice, respondToLateCheck } from "../../src/domain/advice";
import { tick } from "../../src/domain/clock";
import { rachelView, setSafetyContact } from "../../src/domain/consent";
import { confirmDose, markUnsure, resolveDuplicateChoice } from "../../src/domain/doses";
import { haroldView, nguyenView } from "../../src/domain/views";
import { at, doseId, start } from "./helpers";

const metoprolol = doseId("metoprolol", "08:00");
const warfarin = doseId("warfarin", "08:00");

it.each([false, true])("escalates a held dose once at +60 (safety contact: %s)", (contact) => {
  let state = setSafetyContact(start(), contact);
  state = tick(state, at("08:00"));
  state = confirmDose(state, warfarin).state;
  state = markUnsure(tick(state, at("08:10")), metoprolol);
  state = tick(state, at("20:55"));
  const previousMessages = rachelView(state).messages.length;
  expect(nguyenView(state).openFlags.every((flag) => !flag.overdueSince)).toBe(true);
  state = tick(state, at("21:00"));
  const view = nguyenView(state);
  expect(view.openFlags[0]).toMatchObject({ medicationName: "Metoprolol", overdueSince: "21:00" });
  expect(view.alerts.filter((alert) => alert.text.includes("waiting since 20:00"))).toHaveLength(1);
  expect(rachelView(state).messages).toHaveLength(previousMessages + Number(contact));
  const card = haroldView(state).cards.find((card) => card.medicationId === "metoprolol");
  expect(card).toMatchObject({ onHold: true, showReminder: false, confirmTargetId: null });
  expect(card?.adviceReminderText?.includes("Rachel has been asked")).toBe(contact);
  state = tick(state, at("23:59"));
  expect(nguyenView(state).alerts.filter((alert) => alert.text.includes("waiting since 20:00"))).toHaveLength(1);
  state = giveAdvice(state, view.openFlags[0].flagId, "takeNextAsUsual");
  expect(haroldView(state).cards.find((card) => card.medicationId === "metoprolol")?.adviceReminderText).toBeNull();
});

it("keeps the late-dose action available and starts its timer when Harold asks", () => {
  let state = confirmDose(tick(start(), at("08:00")), metoprolol).state;
  state = respondToLateCheck(tick(state, at("09:15")), warfarin, "ask");
  expect(nguyenView(tick(state, at("10:14"))).openFlags.every((flag) => !flag.overdueSince)).toBe(true);
  state = tick(state, at("10:15"));
  expect(nguyenView(state).openFlags[0]).toMatchObject({ medicationName: "Warfarin", overdueSince: "10:15" });
  expect(haroldView(state).cards.find((card) => card.medicationId === "warfarin")).toMatchObject({
    confirmTargetId: warfarin, needsLateCheck: true,
  });
});

it("does not escalate a duplicate answered before the wait limit", () => {
  let state = tick(start(), at("08:00"));
  state = confirmDose(confirmDose(state, warfarin).state, metoprolol).state;
  state = resolveDuplicateChoice(tick(state, at("08:05")), metoprolol, "tookAnother");
  const flag = state.flags.find((flag) => flag.doseId === metoprolol && flag.reason === "duplicate")!;
  expect(flag).toBeDefined();
  state = giveAdvice(tick(state, at("20:30")), flag.id, "takeNextAsUsual");
  expect(tick(state, at("21:00")).alerts.every((alert) => alert.kind !== "adviceReminder")).toBe(true);
});
