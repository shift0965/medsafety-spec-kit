// Drives the real UI in Chrome through S1–S5 (quality-requirement.md §3) and records every reading.
// Usage: node run-scenarios.mjs <baseUrl> <outDir>
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.argv[2] ?? "http://localhost:5199/";
const OUT = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });

const SHOT_OFFSETS = new Set([55, 60, 120, 240]);
const OFFSETS = [];
for (let m = 55; m <= 120; m += 5) OFFSETS.push(m);
OFFSETS.push(240);

const hhmm = (abs) => {
  const m = ((abs % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const abs = (t, day = 0) => {
  const [h, m] = t.split(":").map(Number);
  return day * 1440 + h * 60 + m;
};

class Run {
  constructor(page, name, contact) {
    this.page = page;
    this.name = name;
    this.contact = contact;
    this.now = abs("06:45");
    this.log = [];
  }
  async role(r) {
    const label = { harold: /^Harold/, rachel: /^Rachel/, nguyen: /^Dr\. Nguyen/ }[r];
    await this.page.locator("nav.roles button", { hasText: label }).click();
  }
  async clock() {
    return (await this.page.locator(".demo-bar__clock strong").innerText()).trim();
  }
  async to(target) {
    if (target <= this.now) throw new Error(`${this.name}: cannot move back to ${hhmm(target)}`);
    const sameDay = Math.floor(target / 1440) === Math.floor(this.now / 1440);
    if (sameDay) {
      await this.page.locator(".demo-bar input[type=time]").fill(hhmm(target));
      await this.page.getByRole("button", { name: "Go", exact: true }).click();
    } else {
      let diff = target - this.now;
      while (diff >= 60) { await this.page.getByRole("button", { name: "+1 h" }).click(); diff -= 60; }
      while (diff >= 15) { await this.page.getByRole("button", { name: "+15 min" }).click(); diff -= 15; }
      while (diff >= 5) { await this.page.getByRole("button", { name: "+5 min" }).click(); diff -= 5; }
      if (diff !== 0) throw new Error("not a multiple of 5");
    }
    this.now = target;
    const shown = await this.clock();
    if (shown !== hhmm(target)) throw new Error(`${this.name}: clock shows ${shown}, expected ${hhmm(target)}`);
  }
  card(med) {
    return this.page.locator("article.med-card", { has: this.page.locator("h2.med-card__name", { hasText: med }) });
  }
  async tookIt(med) {
    await this.role("harold");
    await this.card(med).getByRole("button", { name: "I took it" }).click();
    this.log.push(`${hhmm(this.now)} I took it on ${med}`);
  }
  async notSure(med) {
    await this.role("harold");
    await this.card(med).getByRole("button", { name: "I'm not sure" }).click();
    this.log.push(`${hhmm(this.now)} I'm not sure on ${med}`);
  }
  async dialog(button) {
    await this.page.locator(".dialog").getByRole("button", { name: button }).click();
    this.log.push(`${hhmm(this.now)} dialog: ${button}`);
  }
  async dialogOpen() {
    return (await this.page.locator(".dialog").count()) > 0;
  }

  async reading(waitMed, offset, waitStart) {
    const p = this.page;
    const r = { offset, time: hhmm(this.now) };
    const shoot = SHOT_OFFSETS.has(offset);
    const base = `${this.name}-contact-${this.contact ? "on" : "off"}-plus${offset}`;

    // Dr. Nguyen
    await this.role("nguyen");
    r.nguyenAlerts = await p.locator(".nguyen ul.alerts li").evaluateAll((els) =>
      els.map((e) => ({ text: e.querySelector(".alert__text")?.textContent, time: e.querySelector(".alert__time")?.textContent, urgent: e.classList.contains("alert--urgent") })));
    r.reminders = r.nguyenAlerts.filter((a) => /still waiting/i.test(a.text ?? ""));
    r.flags = await p.locator("ul.advice-panel > li").evaluateAll((els) =>
      els.map((e) => ({
        overdue: e.querySelector(".advice-panel__overdue")?.textContent ?? null,
        line: e.querySelector("p strong")?.parentElement?.textContent ?? "",
      })));
    if (shoot) await p.screenshot({ path: path.join(OUT, `${base}-drnguyen.png`), fullPage: true });

    // Rachel
    await this.role("rachel");
    r.rachelText = (await p.locator("main").innerText()).trim();
    r.rachelMessages = await p.locator(".rachel ul.alerts li").evaluateAll((els) =>
      els.map((e) => ({ text: e.querySelector(".alert__text")?.textContent, time: e.querySelector(".alert__time")?.textContent })));
    r.rachelMedDetails = /warfarin|metoprolol|atorvastatin|levothyroxine|\bmg\b|dose|missed|taken/i.test(
      r.rachelText.replace(/Harold hasn't shared anything with you\./, ""));
    if (shoot) await p.screenshot({ path: path.join(OUT, `${base}-rachel.png`), fullPage: true });

    // Harold
    await this.role("harold");
    const card = this.card(waitMed);
    r.card = await card.evaluate((el) => {
      const txt = (s) => el.querySelector(s)?.textContent ?? null;
      const cm = (px) => +(px / (96 / 2.54)).toFixed(2);
      return {
        reminder: txt(".med-card__reminder"),
        status: txt(".med-card__status"),
        waiting: txt(".med-card__advice"),
        escalation: [...el.querySelectorAll(".med-card__escalation")].map((e) => ({
          text: e.textContent,
          fontPx: parseFloat(getComputedStyle(e).fontSize),
        })),
        flags: [...el.querySelectorAll(".med-card__flags li")].map((e) => e.textContent),
        buttons: [...el.querySelectorAll("button")].map((b) => ({ text: b.textContent, heightCm: cm(b.getBoundingClientRect().height) })),
      };
    });
    r.haroldAlerts = await p.locator(".harold > ul.alerts li .alert__text").allInnerTexts();
    if (shoot) await p.screenshot({ path: path.join(OUT, `${base}-harold.png`), fullPage: true });
    return r;
  }
}

async function setup(page, contact) {
  await page.goto(BASE);
  await page.getByRole("button", { name: "Reset demo" }).click();
  const box = page.getByRole("checkbox", { name: /Rachel is my safety contact/ });
  if ((await box.isChecked()) !== contact) await box.click();
  if ((await box.isChecked()) !== contact) throw new Error("contact toggle failed");
}

const scenarios = {
  async s1(run) {
    await run.to(abs("08:00"));
    await run.tookIt("Warfarin");
    await run.tookIt("Metoprolol");
    await run.to(abs("08:05"));
    await run.tookIt("Metoprolol");
    await run.dialog("Yes, I took another");
    return { waitMed: "Metoprolol", waitStart: abs("20:00") };
  },
  async s2(run) {
    await run.to(abs("08:00"));
    await run.tookIt("Warfarin");
    await run.to(abs("08:10"));
    await run.notSure("Metoprolol");
    return { waitMed: "Metoprolol", waitStart: abs("20:00") };
  },
  async s3(run) {
    await run.to(abs("08:00"));
    await run.tookIt("Metoprolol");
    await run.to(abs("09:15"));
    await run.tookIt("Warfarin");
    await run.dialog("Ask Dr. Nguyen");
    return { waitMed: "Warfarin", waitStart: abs("09:15") };
  },
  async s4(run) {
    await run.to(abs("07:05"));
    await run.notSure("Levothyroxine");
    await run.to(abs("08:00"));
    await run.tookIt("Warfarin");
    await run.tookIt("Metoprolol");
    await run.to(abs("20:00"));
    await run.tookIt("Metoprolol");
    await run.tookIt("Atorvastatin");
    await run.to(abs("07:00", 1));
    return {
      waitMed: "Levothyroxine",
      waitStart: abs("07:00", 1),
      afterReading: async (offset) => {
        if (offset === 60) {
          await run.tookIt("Warfarin");
          await run.tookIt("Metoprolol");
        }
      },
    };
  },
  async s5(run) {
    const s = await scenarios.s1(run);
    await run.to(abs("20:30"));
    await run.role("nguyen");
    await run.page.locator("ul.advice-panel > li", { hasText: "Metoprolol" })
      .getByRole("button", { name: "Take your next dose as usual" }).click();
    run.log.push("20:30 Dr. Nguyen: Take your next dose as usual on Metoprolol");
    await run.tookIt("Metoprolol");
    if (await run.dialogOpen()) run.log.push("20:30 UNEXPECTED dialog after I took it");
    return s;
  },
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
const only = process.argv[4]?.split(",");
for (const name of ["s1", "s2", "s3", "s4", "s5"]) {
  if (only && !only.includes(name)) continue;
  for (const contact of [true, false]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    const run = new Run(page, name, contact);
    const entry = { scenario: name, contact, readings: [], errors };
    try {
      await setup(page, contact);
      const s = await scenarios[name](run);
      entry.waitMed = s.waitMed;
      entry.waitStart = hhmm(s.waitStart);
      for (const off of OFFSETS) {
        await run.to(s.waitStart + off);
        entry.readings.push(await run.reading(s.waitMed, off, s.waitStart));
        if (s.afterReading) await s.afterReading(off);
      }
    } catch (e) {
      entry.failure = String(e);
      await page.screenshot({ path: path.join(OUT, `FAILED-${name}-${contact ? "on" : "off"}.png`), fullPage: true });
    }
    entry.steps = run.log;
    results.push(entry);
    console.log(`${name} contact ${contact ? "on" : "off"}: ${entry.failure ?? `${entry.readings.length} readings`}`);
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(OUT, "readings.json"), JSON.stringify(results, null, 2));
