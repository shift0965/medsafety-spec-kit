// Run from hw3-a4-living-jackie/frontend: npx vite-node ../../hw3/docs/a4/living/ac-replay-living.ts
const R = new URL("../../../../hw3-a4-living-jackie/frontend/src/domain/", import.meta.url).pathname;
const { createSeedState } = await import(R + "seed.ts");
const { tick } = await import(R + "clock.ts");
const { confirmDose, markUnsure, resolveDuplicateChoice } = await import(R + "doses.ts");
const { respondToLateCheck, giveAdvice } = await import(R + "advice.ts");
const { setSafetyContact, rachelView } = await import(R + "consent.ts");
const { haroldView, nguyenView, alertViews } = await import(R + "views.ts");
const { addMinutes, nextDay } = await import(R + "time.ts");
const D1 = "2026-11-14", D2 = nextDay(D1);
const at = (d: string, hm: string) => `${d}T${hm}`;
const id = (m: string, d: string, hm: string) => `${m}@${at(d, hm)}`;
const go = (s: any, t: string) => { let c = s.clock; while (c < t) { c = addMinutes(c, 5); s = tick(s, c); } return s; };
const conf = (s: any, m: string, d: string, hm: string) => confirmDose(s, id(m, d, hm)).state;
const base = (c: boolean) => { let s = createSeedState(D1); s = tick(s, s.clock); if (c) s = setSafetyContact(s, true); return s; };
const sc: any = {
  S1: (c: boolean) => { let s = go(base(c), at(D1,"08:00")); s = conf(s,"warfarin",D1,"08:00"); s = conf(s,"metoprolol",D1,"08:00"); s = go(s, at(D1,"08:05")); const r = confirmDose(s, id("metoprolol",D1,"08:00")); s = resolveDuplicateChoice(r.state, id("metoprolol",D1,"08:00"), "tookAnother"); return { s, w: at(D1,"20:00"), med: "Metoprolol", held: id("metoprolol",D1,"20:00") }; },
  S2: (c: boolean) => { let s = go(base(c), at(D1,"08:00")); s = conf(s,"warfarin",D1,"08:00"); s = go(s, at(D1,"08:10")); s = markUnsure(s, id("metoprolol",D1,"08:00")); return { s, w: at(D1,"20:00"), med: "Metoprolol", held: id("metoprolol",D1,"20:00") }; },
  S3: (c: boolean) => { let s = go(base(c), at(D1,"08:00")); s = conf(s,"metoprolol",D1,"08:00"); s = go(s, at(D1,"09:15")); s = respondToLateCheck(s, id("warfarin",D1,"08:00"), "ask"); return { s, w: at(D1,"09:15"), med: "Warfarin", held: null }; },
};
const reading = (s: any, med: string, held: string | null) => {
  const nv = nguyenView(s); const rem = alertViews(s, "nguyen").filter((a: any) => /still waiting/.test(a.text));
  const entries = nv.openFlags.filter((f: any) => f.medicationName === med);
  const card = haroldView(s).cards.find((c: any) => c.name === med);
  const heldDose = held ? s.doses.find((d: any) => d.id === held) : null;
  return { rem: rem.length, remText: rem[0]?.text ?? "", entries: entries.length, first: nv.openFlags[0]?.medicationName === med, marker: entries[0]?.overdueSince ?? null,
    rachel: rachelView(s).messages.length, told: card.whoWasTold, waiting: card.waitingForAdvice,
    heldOk: held ? (heldDose?.status === "held" && !heldDose.reminderShownAt && card.confirmTargetId !== held && !s.flags.some((f: any) => f.doseId === held)) : (card.needsLateCheck && card.confirmTargetId === id("warfarin",D1,"08:00")) };
};
const fails: string[] = [];
for (const n of ["S1","S2","S3"]) for (const c of [true,false]) {
  const { s: s0, w, med, held } = sc[n](c); let s = s0;
  const r0 = rachelView(go(s, addMinutes(w, 0))).messages.length;
  let first: number | null = null; let last: any;
  for (const off of [55,60,65,70,75,80,85,90,95,100,105,110,115,120,240]) {
    s = go(s, addMinutes(w, off)); const r = reading(s, med, held); last = r;
    if (first === null && r.rem > 0) first = off;
    if (!r.heldOk) fails.push(`${n} ${c} +${off} B1 held/late-check broken`);
    if (r.entries !== 1) fails.push(`${n} ${c} +${off} entries=${r.entries}`);
    if (off === 55 && (r.rem || r.marker || r.told.length || r.rachel !== r0)) fails.push(`${n} ${c} +55 early escalation`);
    if (off >= 60 && (!r.first || r.marker !== `Overdue since ${w.slice(11)}`)) fails.push(`${n} ${c} +${off} marker/first: ${r.marker} ${r.first}`);
    const expTold = c ? ["Dr. Nguyen has been reminded.","Rachel has been asked to check in."] : ["Dr. Nguyen has been reminded."];
    if (off >= 60 && JSON.stringify(r.told) !== JSON.stringify(expTold)) fails.push(`${n} ${c} +${off} told=${r.told}`);
    if (off >= 60 && r.rachel - r0 !== (c ? 1 : 0)) fails.push(`${n} ${c} +${off} rachel new=${r.rachel - r0}`);
  }
  // B5: Rachel's screen shows each message as "Please check in with Harold." + time, and only shared medications (none here)
  const rv = rachelView(s);
  if (rv.medications.length !== 0 || rv.messages.some((m: any) => Object.keys(m).sort().join() !== "createdAt,id,read")) fails.push(`${n} ${c} B5 rachel sees details`);
  console.log(`${n} contact=${c ? "on " : "off"} first=+${first} reminders@240=${last.rem} rachelNew=${last.rachel - r0} told=${JSON.stringify(last.told)} waiting="${last.waiting}" | ${last.remText}`);
}
// S4 low risk
for (const c of [true,false]) {
  let s = go(base(c), at(D1,"07:05")); s = markUnsure(s, id("levothyroxine",D1,"07:00"));
  s = go(s, at(D1,"08:00")); s = conf(s,"warfarin",D1,"08:00"); s = conf(s,"metoprolol",D1,"08:00");
  s = go(s, at(D1,"20:00")); s = conf(s,"metoprolol",D1,"20:00"); s = conf(s,"atorvastatin",D1,"20:00");
  s = go(s, at(D2,"07:55")); const n0 = alertViews(s,"nguyen").length, r0 = rachelView(s).messages.length;
  s = go(s, at(D2,"08:00")); s = conf(s,"warfarin",D2,"08:00"); s = conf(s,"metoprolol",D2,"08:00");
  s = go(s, at(D2,"11:00"));
  const esc = s.flags.some((f: any) => f.overdueSince) || s.alerts.some((a: any) => a.kind === "waitReminder");
  console.log(`S4 contact=${c} nguyenNew=${alertViews(s,"nguyen").length - n0} rachelNew=${rachelView(s).messages.length - r0} escalation=${esc}`);
}
// S5
{ let { s } = sc.S1(true); s = go(s, at(D1,"20:30")); const r0 = rachelView(s).messages.length;
  const f = s.flags.find((f: any) => f.status === "open" && f.reason === "duplicate"); s = giveAdvice(s, f.id, "takeNextAsUsual");
  s = confirmDose(s, id("metoprolol",D1,"20:00")).state; s = go(s, at(D2,"00:00"));
  const esc = s.flags.some((f: any) => f.overdueSince) || s.alerts.some((a: any) => a.kind === "waitReminder");
  console.log(`S5 escalation=${esc} rachelNew=${rachelView(s).messages.length - r0} told=${JSON.stringify(haroldView(s).cards.find((c: any) => c.name==="Metoprolol").whoWasTold)} missedMetoprolol=${s.flags.some((f: any)=>f.reason==="missed"&&f.doseId.startsWith("metoprolol"))}`); }
console.log(fails.length ? "FAILS:\n" + fails.join("\n") : "NO FAILS");
