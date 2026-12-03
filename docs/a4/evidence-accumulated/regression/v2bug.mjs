import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome", headless: true });
for (const url of process.argv.slice(2)) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p.goto(url); await p.getByRole("button", { name: "Reset demo" }).click();
  const to = async (t) => { await p.locator(".demo-bar input[type=time]").fill(t); await p.getByRole("button", { name: "Go", exact: true }).click(); };
  const card = (m) => p.locator("article.med-card", { has: p.locator("h2.med-card__name", { hasText: m }) });
  const info = async (m) => card(m).evaluate((el) => ({ status: el.querySelector(".med-card__status")?.textContent, waiting: el.querySelector(".med-card__advice")?.textContent ?? null, reminder: !!el.querySelector(".med-card__reminder"), buttons: [...el.querySelectorAll("button")].map((x) => x.textContent) }));
  await to("08:00"); await card("Warfarin").getByRole("button", { name: "I took it" }).click();
  await to("15:00"); await card("Metoprolol").getByRole("button", { name: "I took it" }).click();
  const d1 = await p.locator(".dialog p").first().innerText().catch(() => null);
  await p.locator(".dialog").getByRole("button", { name: "I already took it" }).click();
  const a = await info("Metoprolol");
  await to("20:00");
  const b20 = await info("Metoprolol");
  await card("Metoprolol").getByRole("button", { name: "I took it" }).click();
  const d2 = await p.locator(".dialog p").first().innerText().catch(() => null);
  await p.locator(".dialog").getByRole("button", { name: "I'm not sure" }).click();
  const c = await info("Metoprolol");
  await p.locator("nav.roles button", { hasText: /^Dr\. Nguyen/ }).click();
  const log = (await p.locator(".nguyen table").last().innerText()).split("\n").filter((l) => /Metoprolol/.test(l));
  const flags = await p.locator("ul.advice-panel > li p strong").evaluateAll((e) => e.map((x) => x.parentElement.textContent));
  await to("21:30");
  await p.locator("nav.roles button", { hasText: /^Harold/ }).click();
  const d = await info("Metoprolol");
  const alerts = await p.locator(".harold > ul.alerts li .alert__text").allInnerTexts();
  console.log("==", url, JSON.stringify({ lateDialog: d1, after1500: a, at2000: b20, dupDialog: d2, afterUnsure: c, nguyenLog: log, flags, at2130: d, haroldAlerts: alerts }, null, 1));
}
await b.close();
