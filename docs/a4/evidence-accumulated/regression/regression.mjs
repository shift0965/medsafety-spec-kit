// Regression check (Step 5.2): re-verifies every requirement the A3 matrix marks "Fully" in V2
// by driving the real UI. Run it against V2 and against the branch and compare.
// Usage: node regression.mjs <baseUrl> <outJson> [screenshotDir]
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2];
const OUT = process.argv[3];
const SHOTS = process.argv[4];
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (fr, what, pass, observed) => results.push({ fr, what, pass: !!pass, observed });

async function fresh(browser, { contact = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "Reset demo" }).click();
  const box = page.getByRole("checkbox", { name: /Rachel is my safety contact/ });
  if ((await box.isChecked()) !== contact) await box.click();
  const h = {
    page,
    ctx,
    async role(r) {
      const label = { harold: /^Harold/, rachel: /^Rachel/, nguyen: /^Dr\. Nguyen/ }[r];
      await page.locator("nav.roles button", { hasText: label }).click();
    },
    async to(t) {
      await page.locator(".demo-bar input[type=time]").fill(t);
      await page.getByRole("button", { name: "Go", exact: true }).click();
      const shown = (await page.locator(".demo-bar__clock strong").innerText()).trim();
      if (shown !== t) throw new Error(`clock shows ${shown}, expected ${t}`);
    },
    card(med) {
      return page.locator("article.med-card", { has: page.locator("h2.med-card__name", { hasText: med }) });
    },
    async cardInfo(med) {
      await h.role("harold");
      return h.card(med).evaluate((el) => ({
        text: el.innerText,
        reminders: el.querySelectorAll(".med-card__reminder").length,
        reminderText: el.querySelector(".med-card__reminder")?.textContent ?? null,
        status: el.querySelector(".med-card__status")?.textContent ?? null,
        last: el.querySelector(".med-card__last")?.textContent ?? null,
        waiting: el.querySelector(".med-card__advice")?.textContent ?? null,
        advice: [...el.querySelectorAll(".med-card__nguyen p")].map((p) => p.textContent),
        buttons: [...el.querySelectorAll("button")].map((b) => b.textContent),
      }));
    },
    async tookIt(med) {
      await h.role("harold");
      await h.card(med).getByRole("button", { name: "I took it" }).click();
    },
    async notSure(med) {
      await h.role("harold");
      await h.card(med).getByRole("button", { name: "I'm not sure" }).click();
    },
    async haroldAlerts() {
      await h.role("harold");
      return page.locator(".harold > ul.alerts li.alert:not(.alert--advice)").evaluateAll((els) =>
        els.map((e) => ({ text: e.querySelector(".alert__text")?.textContent, time: e.querySelector(".alert__time")?.textContent, cls: e.className })));
    },
    async adviceNotices() {
      await h.role("harold");
      return page.locator(".harold li.alert--advice .alert__text").allInnerTexts();
    },
    async nguyenAlerts() {
      await h.role("nguyen");
      return page.locator(".nguyen ul.alerts li").evaluateAll((els) =>
        els.map((e) => ({ text: e.querySelector(".alert__text")?.textContent, time: e.querySelector(".alert__time")?.textContent, cls: e.className })));
    },
    async openFlags() {
      await h.role("nguyen");
      return page.locator("ul.advice-panel > li").evaluateAll((els) =>
        els.map((e) => ({ line: e.querySelector("p strong")?.parentElement?.textContent ?? "", buttons: [...e.querySelectorAll(".advice-panel__buttons button")].map((b) => b.textContent) })));
    },
    async rachel() {
      await h.role("rachel");
      return {
        text: (await page.locator("main").innerText()).trim(),
        messages: await page.locator(".rachel ul.alerts li .alert__text").allInnerTexts(),
        hasSafetySection: (await page.getByRole("heading", { name: "Safety messages" }).count()) > 0,
        shared: await page.locator(".rachel .shared-list li").allInnerTexts(),
      };
    },
    async shot(name) {
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
    },
  };
  return h;
}

const MEDS = /warfarin|metoprolol|atorvastatin|levothyroxine/i;

const groups = {
  // FR-003, FR-004, FR-005: early one-tap confirm, stored time, last-taken time
  async confirmEarly(b) {
    const h = await fresh(b);
    const w0 = await h.cardInfo("Warfarin");
    const a0 = await h.cardInfo("Atorvastatin");
    check("FR-003", "At 06:45 Warfarin (due 08:00, 75 min ahead) offers I took it", w0.buttons.includes("I took it"), w0.buttons);
    check("FR-003", "At 06:45 Atorvastatin (due 20:00, > 2 h ahead) offers no I took it", !a0.buttons.includes("I took it"), a0.buttons);
    await h.tookIt("Warfarin");
    const w1 = await h.cardInfo("Warfarin");
    check("FR-003", "One tap records the dose (no dialog)", (await h.page.locator(".dialog").count()) === 0 && /Taken at 06:45/.test(w1.status), w1.status);
    check("FR-004", "Confirmation time stored and shown", w1.status === "Taken at 06:45", w1.status);
    check("FR-005", "Last-taken time shown on the card", /Last taken: .*06:45/.test(w1.last), w1.last);
    await h.role("nguyen");
    const log = await h.page.locator(".nguyen table").last().innerText();
    check("FR-004", "Dr. Nguyen's dose log shows the stored time", /Warfarin\s+Taken at 06:45/.test(log), log.split("\n").find((l) => l.includes("Warfarin")));
    await h.shot("fr003-004-005-confirm-early");
    await h.ctx.close();
  },

  // FR-001, FR-002, FR-007: one neutral non-repeating reminder; removed after confirm/unsure
  async reminders(b) {
    const h = await fresh(b);
    await h.to("07:00");
    const r0 = await h.cardInfo("Levothyroxine");
    const al0 = await h.haroldAlerts();
    await h.to("07:05");
    const r1 = await h.cardInfo("Levothyroxine");
    await h.to("07:20");
    const r2 = await h.cardInfo("Levothyroxine");
    const al2 = await h.haroldAlerts();
    check("FR-001", "One reminder at the due time, neutral wording", r0.reminders === 1 && r0.reminderText === "Time for your Levothyroxine", r0.reminderText);
    check("FR-001", "Reminder does not repeat or add alerts while due (07:00–07:20)", r1.reminders === 1 && r2.reminders === 1 && al0.length === 0 && al2.length === 0, { reminders: [r0.reminders, r1.reminders, r2.reminders], alerts: [al0.length, al2.length] });
    await h.notSure("Levothyroxine");
    const r3 = await h.cardInfo("Levothyroxine");
    check("FR-007", "\"I'm not sure\" is recorded with one tap", (await h.page.locator(".dialog").count()) === 0 && !r3.buttons.includes("I'm not sure"), { status: r3.status, waiting: r3.waiting });
    check("FR-002", "Reminder removed after \"I'm not sure\"", r3.reminders === 0, r3.reminders);
    await h.to("08:00");
    const w0 = await h.cardInfo("Warfarin");
    await h.tookIt("Warfarin");
    const w1 = await h.cardInfo("Warfarin");
    check("FR-002", "Reminder removed after I took it", w0.reminders === 1 && w1.reminders === 0, [w0.reminders, w1.reminders]);
    await h.ctx.close();
  },

  // FR-006: large text and buttons in Harold's view
  async readability(b) {
    const h = await fresh(b);
    await h.to("08:00");
    await h.role("harold");
    const m = await h.page.locator(".harold").evaluate((root) => {
      const fs = (sel) => [...root.querySelectorAll(sel)].map((e) => parseFloat(getComputedStyle(e).fontSize));
      const bh = [...root.querySelectorAll(".med-card button, .alerts button")].map((e) => e.getBoundingClientRect().height);
      return { status: fs(".med-card__status"), reminder: fs(".med-card__reminder"), last: fs(".med-card__last"), buttonHeights: bh };
    });
    const minText = Math.min(...m.status, ...m.reminder, ...m.last);
    const minBtn = Math.min(...m.buttonHeights);
    check("FR-006", "Card text at least 24 px (18 pt)", minText >= 24, { minTextPx: minText });
    check("FR-006", "Buttons at least 1.5 cm (56.7 px) high", minBtn >= 56.7, { minButtonPx: minBtn, cm: +(minBtn / (96 / 2.54)).toFixed(2) });
    await h.shot("fr006-harold-0800");
    await h.ctx.close();
  },

  // FR-010, FR-011: Dr. Nguyen sets window and risk; defaults shown
  async settings(b) {
    const h = await fresh(b);
    await h.role("nguyen");
    const metRow = h.page.locator("tr", { has: h.page.locator("th", { hasText: "Metoprolol" }) });
    const badge = await metRow.locator(".badge").allInnerTexts();
    check("FR-011", "Metoprolol shows the default (60 min, high)", badge.some((t) => /default \(60 min, high\)/.test(t)), badge);
    const atoRow = h.page.locator("tr", { has: h.page.locator("th", { hasText: "Atorvastatin" }) });
    await atoRow.locator("input").fill("90");
    await atoRow.getByRole("button", { name: "Save" }).click();
    const saved = await atoRow.locator(".saved").count();
    await h.role("harold");
    await h.role("nguyen");
    const val = await h.page.locator("tr", { has: h.page.locator("th", { hasText: "Atorvastatin" }) }).locator("input").inputValue();
    check("FR-010", "Window change saved and kept (Atorvastatin 120 → 90)", val === "90", { val, savedMessageShown: saved === 1 });
    const levRow = h.page.locator("tr", { has: h.page.locator("th", { hasText: "Levothyroxine" }) });
    await levRow.locator("select").selectOption("high");
    await levRow.getByRole("button", { name: "Save" }).click();
    await h.role("harold");
    await h.role("nguyen");
    const risk = await h.page.locator("tr", { has: h.page.locator("th", { hasText: "Levothyroxine" }) }).locator("select").inputValue();
    check("FR-010", "Risk change saved and kept (Levothyroxine low → high)", risk === "high", risk);
    const warRow = h.page.locator("tr", { has: h.page.locator("th", { hasText: "Warfarin" }) });
    await warRow.locator("input").fill("300");
    await warRow.getByRole("button", { name: "Save" }).click();
    const err = await warRow.locator(".error").allInnerTexts();
    check("FR-010", "Invalid window (300) rejected with a message", err.length === 1, err);
    await h.ctx.close();
  },

  // FR-012, FR-014, FR-016, FR-018, FR-021: high-risk missed flag
  async missedHighRisk(b) {
    const h = await fresh(b, { contact: true });
    await h.to("08:00");
    await h.tookIt("Metoprolol");
    await h.to("08:55");
    const ha55 = await h.haroldAlerts();
    const na55 = await h.nguyenAlerts();
    check("FR-014", "No Warfarin missed flag inside the window (08:55)", !ha55.some((a) => /Warfarin/.test(a.text)) && !na55.some((a) => /Warfarin/.test(a.text)), { harold: ha55.map((a) => a.text), nguyen: na55.map((a) => a.text) });
    await h.to("09:00");
    const ha = (await h.haroldAlerts()).filter((a) => /Warfarin/.test(a.text));
    const na = (await h.nguyenAlerts()).filter((a) => /Warfarin/.test(a.text));
    check("FR-012", "Missed flag when the window closes (09:00)", ha.length === 1 && na.length === 1, { harold: ha, nguyen: na });
    check("FR-016", "High risk: urgent alert to Harold and to Dr. Nguyen", ha[0]?.cls.includes("alert--urgent") && na[0]?.cls.includes("alert--urgent"), [ha[0]?.cls, na[0]?.cls]);
    check("FR-018", "Alerts show medication, reason and time", /Warfarin/.test(ha[0]?.text) && /08:00/.test(ha[0]?.text) && ha[0]?.time === "09:00" && /Missed dose/.test(na[0]?.text) && na[0]?.time === "09:00", { harold: ha[0], nguyen: na[0] });
    const r = await h.rachel();
    check("FR-021", "Rachel (safety contact) gets \"Please check in\" with no details", r.messages.length === 1 && r.messages[0] === "Please check in with Harold." && !MEDS.test(r.text), r);
    await h.shot("fr012-021-missed-warfarin-0900");
    await h.ctx.close();
  },

  // FR-019: Rachel sees nothing by default
  async rachelDefault(b) {
    const h = await fresh(b);
    await h.to("09:00");
    const r = await h.rachel();
    check("FR-019", "Rachel sees nothing by default, even after a missed high-risk dose", r.text.includes("Harold hasn't shared anything with you.") && !MEDS.test(r.text) && r.messages.length === 0, r.text);
    await h.ctx.close();
  },

  // FR-017, FR-024: low-risk missed dose
  async missedLowRisk(b) {
    const h = await fresh(b, { contact: true });
    await h.to("07:30");
    const ha = (await h.haroldAlerts()).filter((a) => /Levothyroxine/.test(a.text));
    const na = (await h.nguyenAlerts()).filter((a) => /Levothyroxine/.test(a.text));
    const r = await h.rachel();
    check("FR-017", "Low risk: routine notice to Harold only", ha.length === 1 && !ha[0].cls.includes("alert--urgent") && na.length === 0 && r.messages.length === 0, { harold: ha, nguyen: na.length, rachel: r.messages.length });
    const flags = await h.openFlags();
    check("FR-024", "Dr. Nguyen lists the open low-risk flag (without an alert)", flags.some((f) => /Levothyroxine/.test(f.line)) && na.length === 0, flags.map((f) => f.line));
    await h.ctx.close();
  },

  // FR-009 (three choices + hold), FR-013 (flagged at once)
  async duplicate(b) {
    const h = await fresh(b);
    await h.to("08:00");
    await h.tookIt("Warfarin");
    await h.tookIt("Metoprolol");
    await h.to("08:05");
    await h.tookIt("Metoprolol");
    const choices = await h.page.locator(".dialog button").allInnerTexts();
    check("FR-009", "Duplicate prompt offers three choices", choices.length === 3 && choices.includes("Yes, I took another") && choices.includes("No, I tapped by mistake") && choices.includes("I'm not sure"), choices);
    await h.page.locator(".dialog").getByRole("button", { name: "Yes, I took another" }).click();
    const na = (await h.nguyenAlerts()).filter((a) => /Metoprolol — Taken twice/.test(a.text));
    check("FR-013", "Duplicate flagged immediately (alert at 08:05)", na.length === 1 && na[0].time === "08:05", na);
    await h.to("20:00");
    const c20 = await h.cardInfo("Metoprolol");
    check("FR-009", "Next dose held at 20:00: no reminder, no I took it, waiting status", c20.reminders === 0 && !c20.buttons.includes("I took it") && c20.status === "Waiting for Dr. Nguyen's advice", c20);
    await h.to("21:30");
    const ha = (await h.haroldAlerts()).filter((a) => /Metoprolol/.test(a.text));
    const na2 = (await h.nguyenAlerts()).filter((a) => /Metoprolol — Missed dose/.test(a.text));
    check("FR-009", "No missed flag for the held 20:00 dose (21:30)", ha.length === 1 && na2.length === 0, { harold: ha.map((a) => a.text), nguyenMissed: na2.length });
    await h.ctx.close();
  },

  // FR-008, FR-013, FR-025, FR-026, FR-028: unsure, advice
  async unsureAndAdvice(b) {
    const h = await fresh(b);
    await h.to("08:00");
    await h.tookIt("Warfarin");
    await h.to("08:10");
    await h.notSure("Metoprolol");
    const na = (await h.nguyenAlerts()).filter((a) => /Metoprolol/.test(a.text));
    check("FR-013", "Unsure flagged immediately (alert at 08:10)", na.length === 1 && na[0].time === "08:10", na);
    const c = await h.cardInfo("Metoprolol");
    check("FR-008", "After unsure: last-taken time and the waiting message", !!c.last && c.waiting === "Please wait for Dr. Nguyen's advice before taking another.", { last: c.last, waiting: c.waiting });
    await h.to("20:00");
    const c20 = await h.cardInfo("Metoprolol");
    check("FR-008", "Next dose held (20:00): no reminder, no I took it", c20.reminders === 0 && !c20.buttons.includes("I took it"), c20);
    check("FR-028", "While held, the card gives no dosing advice, only the waiting message", !/take it now|skip|take your next|as usual/i.test(c20.text) && c20.waiting === "Please wait for Dr. Nguyen's advice before taking another.", c20.text);
    const flags = await h.openFlags();
    const met = flags.find((f) => /Metoprolol/.test(f.line));
    check("FR-025", "Advice from a fixed list of four options", met && met.buttons.length === 4 && ["Take it now", "Skip your next dose", "Take your next dose as usual", "Please call me"].every((o) => met.buttons.includes(o)), met?.buttons);
    await h.page.locator("ul.advice-panel > li", { hasText: "Metoprolol" }).getByRole("button", { name: "Take your next dose as usual" }).click();
    const c2 = await h.cardInfo("Metoprolol");
    const notices = await h.adviceNotices();
    check("FR-026", "\"Dr. Nguyen: <advice>\" on the card and as a notice", c2.advice.includes("Dr. Nguyen: Take your next dose as usual") && notices.some((t) => /Metoprolol — Dr. Nguyen: Take your next dose as usual/.test(t)), { card: c2.advice, notices });
    check("FR-008", "Advice shown and the hold lifted", c2.buttons.includes("I took it"), c2.buttons);
    await h.card("Metoprolol").locator(".med-card__nguyen").getByRole("button", { name: "OK" }).click();
    const c3 = await h.cardInfo("Metoprolol");
    const notices3 = await h.adviceNotices();
    check("FR-026", "Advice stays until OK, then goes", c3.advice.length === 0 && notices3.length === 0, { card: c3.advice, notices: notices3 });
    await h.ctx.close();
  },

  // FR-015: late high-risk dose
  async lateDose(b) {
    for (const choice of ["Ask Dr. Nguyen", "I already took it"]) {
      const h = await fresh(b);
      await h.to("08:00");
      await h.tookIt("Metoprolol");
      await h.to("09:15");
      await h.tookIt("Warfarin");
      const text = await h.page.locator(".dialog p").innerText();
      if (choice === "Ask Dr. Nguyen") check("FR-015", "Late-dose check: \"This dose is late. Ask Dr. Nguyen before taking it.\"", text === "This dose is late. Ask Dr. Nguyen before taking it.", text);
      await h.page.locator(".dialog").getByRole("button", { name: choice }).click();
      const req = (await h.nguyenAlerts()).filter((a) => /Warfarin — advice requested/.test(a.text));
      const c = await h.cardInfo("Warfarin");
      const already = choice === "I already took it";
      check("FR-015", `"${choice}" sends Dr. Nguyen one urgent advice request`, req.length === 1 && req[0].cls.includes("alert--urgent") && req[0].text.includes(`already taken: ${already ? "yes" : "no"}`), { req, status: c.status });
      if (already) check("FR-015", "\"I already took it\" records the dose as taken late", /Taken late at 09:15/.test(c.status), c.status);
      await h.ctx.close();
    }
  },

  // FR-020, FR-022: safety contact on/off, share a medication
  async consent(b) {
    const h = await fresh(b);
    const r0 = await h.rachel();
    await h.role("harold");
    const box = h.page.getByRole("checkbox", { name: /Rachel is my safety contact/ });
    await box.click();
    const r1 = await h.rachel();
    await h.role("harold");
    await box.click();
    const r2 = await h.rachel();
    check("FR-020", "Harold can designate and remove Rachel as safety contact", !r0.hasSafetySection && r1.hasSafetySection && !r2.hasSafetySection, [r0.hasSafetySection, r1.hasSafetySection, r2.hasSafetySection]);
    await h.role("harold");
    await h.page.getByRole("checkbox", { name: "Share Warfarin with Rachel" }).click();
    const r3 = await h.rachel();
    check("FR-022", "Sharing one medication shows only that one to Rachel", r3.shared.length === 1 && /Warfarin/.test(r3.shared[0]) && /due 08:00/.test(r3.shared[0]) && !/Metoprolol|Atorvastatin|Levothyroxine/.test(r3.text), r3.shared);
    await h.shot("fr022-rachel-shared-warfarin");
    await h.ctx.close();
  },
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
for (const [name, fn] of Object.entries(groups)) {
  try {
    await fn(browser);
  } catch (e) {
    check("ERROR", name, false, String(e));
  }
}
await browser.close();
fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
const frs = new Set(results.map((r) => r.fr));
console.log(`${results.length} checks, ${results.filter((r) => r.pass).length} pass, requirements covered: ${[...frs].sort().join(" ")}`);
for (const r of results.filter((r) => !r.pass)) console.log("FAIL", r.fr, r.what, JSON.stringify(r.observed).slice(0, 300));
