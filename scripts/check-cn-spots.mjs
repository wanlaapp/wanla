// ตรวจข้อมูลจีนเพิ่ม (spots-cn-*.js): ชื่อจีนไม่ซ้ำในเมือง (รวมของเดิม) · พิกัดอยู่ใกล้เมือง · ลงทะเบียนใน sw.js/index.html · ไม่มีชื่อว่าง
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } };
const ctx = vm.createContext({ document: {}, window: {}, TAGI: { eat: "🍜", cafe: "☕", see: "⛩️", shop: "🛍️" } });
vm.runInContext(["cities.js", "suggest.js", "spots.js", "japan.js", "spots-more.js"].map(rd).join("\n") + "\n;globalThis.SUGGEST = SUGGEST; globalThis.CITIES = CITIES;", ctx);
const before = {}; for (const c of Object.keys(ctx.SUGGEST)) before[c] = new Set(ctx.SUGGEST[c].map(s => s.zh));
vm.runInContext(rd("spots-cn.js") + "\n;globalThis.CN = CN_SPOT_CITIES;", ctx);
const sw = rd("sw.js"), html = rd("index.html"); let total = 0;
ok(html.includes('<script src="spots-cn.js">') && sw.includes('"spots-cn.js"'), "spots-cn.js ลงทะเบียน");
ok(!/<script src="spots-cn-/.test(html), "ไฟล์รายเมืองต้องไม่อยู่ใน index.html (โหลดตามเมือง)");
const km = (a, b) => { const r = Math.PI / 180, dx = (a[0] - b[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), dy = (a[1] - b[1]) * r; return 6371 * Math.hypot(dx, dy); };
for (const c of ctx.CN) {
  ok(sw.includes(`"spots-cn-${c}.js"`), "sw.js แคช " + c); ok(!!ctx.CITIES[c], "มีเมือง " + c);
  const n0 = ctx.SUGGEST[c].length; vm.runInContext(rd(`spots-cn-${c}.js`), ctx);
  const L = ctx.SUGGEST[c].slice(n0), z = new Set(); total += L.length;
  for (const s of L) {
    ok(s.zh && s.name, c + " ชื่อว่าง"); ok(!before[c].has(s.zh), c + " ซ้ำของเดิม " + s.zh); ok(!z.has(s.zh), c + " ซ้ำในชุด " + s.zh); z.add(s.zh);
    ok(Array.isArray(s.w) && km(s.w, ctx.CITIES[c].center) < (s.day ? 100 : 60), c + " พิกัดไกลเมือง " + s.zh);
    ok(s.day ? s.day > 0 && s.day <= 85 : true, c + " day " + s.zh);
  }
  console.log(c, L.length);
}

// ===== เฉิงตูเชิงลึก (spots-cn-<เมือง>-deep.js, v130): key ไม่ซ้ำ · พิกัดในจีนและใกล้เมือง · เครดิตรูปครบ · ขนาดไฟล์ · มื้อ/กลุ่ม/ประเภทย่อยถูกต้อง =====
{
  vm.runInContext("globalThis.CN_DEEP = CN_DEEP; globalThis.CN_SUB = CN_SUB;", ctx);
  const LIC = /^(CC BY(-SA)? [1-4]\.\d|CC0|Public domain)$/; let nNew = 0, nLab = 0, nMeal = 0, nWalk = 0, nNight = 0, nImg = 0;
  ok(ctx.CN_DEEP.every(c => ctx.CN.includes(c)), "CN_DEEP ต้องเป็นเมืองในรายการ");
  for (const c of ctx.CN_DEEP) {
    const fn = `spots-cn-${c}-deep.js`; ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html (โหลดตามเมือง)");
    const src = rd(fn), rows = []; vm.runInContext(src.replace(/^cnDeep\(/m, "globalThis.__dp("), Object.assign(ctx, { __dp: (_, r) => rows.push(...r) }) && ctx);
    const kb = fs.statSync(path.join(root, fn)).size / 1024; ok(kb < 90, c + " deep ไฟล์ใหญ่เกิน 90KB " + kb.toFixed(0)); ok(rows.length <= 700, c + " deep แถวเกิน 700 " + rows.length);
    const L0 = ctx.SUGGEST[c], have = new Set(L0.map(s => s.zh)), kz = new Set(), n0 = L0.length;
    for (const r of rows) {
      const [flag, tg, sub, zh, en, lng, lat, meal, g, hours, th, tr, f, a, l, pw] = r;
      ok(typeof zh === "string" && zh, c + " deep ชื่อว่าง"); ok(!kz.has(zh), c + " deep key ซ้ำในไฟล์ " + zh); kz.add(zh);
      ok(ctx.CN_SUB[sub], c + " deep ประเภทย่อยไม่รู้จัก " + sub + " " + zh); ok("echs".includes(tg), c + " deep ประเภทผิด " + zh);
      ok(meal === undefined || Number.isInteger(meal) && meal >= 0 && meal <= 7, c + " deep มื้อผิด " + zh); ok(!meal || tg === "e" || tg === "c" || flag === 1, c + " deep มื้อใช้กับร้านกิน/คาเฟ่เท่านั้น " + zh);
      ok(!g || g === "w" || g === "n", c + " deep กลุ่มผิด " + zh); ok(hours === undefined || typeof hours === "string" && hours.length <= 40, c + " deep เวลาเปิดผิด " + zh);
      ok(th === undefined || typeof th === "string", c + " deep ชื่อไทยผิดชนิด " + zh); if (flag === 1) ok(!th, c + " deep แถวเติมข้อมูลห้ามมีชื่อไทย " + zh);
      ok(f ? LIC.test(l || "") && !/[\s"<>]/.test(f) : !a && !l, c + " deep เครดิตรูปไม่ครบ " + zh);
      if (flag === 0) {
        ok(!have.has(zh), c + " deep ซ้ำของเดิม " + zh); ok(Number.isFinite(lng) && Number.isFinite(lat) && lng > 73 && lng < 135 && lat > 18 && lat < 54, c + " deep พิกัดนอกจีน " + zh);
        ok(km([lng, lat], ctx.CITIES[c].center) < 60, c + " deep พิกัดไกลเมือง " + zh); nNew++;
      } else { nLab++; ok(have.has(zh), c + " deep แถวเติมข้อมูลหาของเดิมไม่เจอ " + zh); }
      if (meal) nMeal++; if (g === "w") nWalk++; if (g === "n") nNight++; if (f && a) nImg++;
    }
    vm.runInContext(src, ctx); ok(ctx.SUGGEST[c].length === n0 + nNew, c + " deep จำนวนที่เพิ่มไม่ตรง");
    const z = new Set(); for (const s of ctx.SUGGEST[c]) { ok(!z.has(s.zh), c + " หลังรวม deep ชื่อซ้ำ " + s.zh); z.add(s.zh); }
    console.log(c, "deep ใหม่", nNew, "เติมของเดิม", nLab, "ระบุมื้อ", nMeal, "ถนน/ย่านเก่า", nWalk, "ตลาดกลางคืน/ถนนอาหาร", nNight, "รูปโชว์", nImg, kb.toFixed(0) + "KB");
  }
}
// ===== ทริปนอกเมือง (spots-cn-<เมือง>-trips.js, v130): key ไม่ซ้ำ · พิกัดในจีน · เครดิตรูปครบ · ลิงก์ทางการเฉพาะโดเมนที่อนุญาต · ขนาดไฟล์ =====
{
  vm.runInContext("globalThis.CN_TRIPS = CN_TRIPS;", ctx);
  const OFF = ["www.12306.cn", "www.panda.org.cn", "www.sxd.cn", "www.jiuzhai.com", "www.jc-museum.cn"], LIC = /^(CC BY(-SA)? [1-4]\.\d|CC0|Public domain)$/;
  for (const c of ctx.CN_TRIPS) {
    const fn = `spots-cn-${c}-trips.js`; ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html");
    ok(ctx.CN_DEEP.includes(c), "trips ต่อท้าย deep ของเมือง " + c);
    const src = rd(fn), rows = []; vm.runInContext(src.replace(/^cnTrips\(/m, "globalThis.__tp("), Object.assign(ctx, { __tp: (_, r) => rows.push(...r) }) && ctx);
    const kb = fs.statSync(path.join(root, fn)).size / 1024; ok(kb < 60, c + " trips ไฟล์ใหญ่เกิน 60KB " + kb.toFixed(0)); ok(rows.length >= 1 && rows.length <= 60, c + " trips จำนวนแถว " + rows.length);
    const kz = new Set(); let nOld = 0, nPh = 0, nLink = 0, nEx = 0, nNew = 0; const n0 = ctx.SUGGEST[c].length, ex0 = new Set(ctx.SUGGEST[c].map(s => s.zh));
    for (const r of rows) {
      ok(r.z && !kz.has(r.z), c + " trips key ซ้ำ/ว่าง " + r.z); kz.add(r.z);
      ok(Array.isArray(r.w) && r.w[0] > 73 && r.w[0] < 135 && r.w[1] > 18 && r.w[1] < 54, c + " trips พิกัดนอกจีน " + r.z);
      ok(Number.isFinite(r.km) && r.km > 0 && r.km <= 300 && km(r.w, ctx.CITIES[c].center) < 300, c + " trips ระยะผิด " + r.z);
      ok(["y", "p", "o"].includes(r.st), c + " trips รูปแบบการไปผิด " + r.z); ok(ctx.CN_SUB[r.sub], c + " trips sub ผิด " + r.z);
      ok(Array.isArray(r.tm) && r.tm.length === 2 && r.tm[0] && r.tm[1], c + " trips tm ต้องมีไทย+อังกฤษ " + r.z);
      ok(Array.isArray(r.tp) && r.tp.every(x => Array.isArray(x) && x.length === 5 && x[0] && x[1] && x[2]), c + " trips tp รูปแบบผิด " + r.z);
      for (const k of ["bu", "iu"]) if (r[k]) { nLink++; ok(/^https:\/\//.test(r[k]) && OFF.includes(new URL(r[k]).host), c + " trips ลิงก์ทางการนอกรายการ " + r.z + " " + r[k]); }
      for (const k of ["bu", "iu", "sr"]) ok(!r[k] || /^https:\/\//.test(r[k]), c + " trips ห้ามลิงก์ http " + r.z); for (const k of ["se", "sn"]) ok(!r[k] || r.sr && !/no sourced|no source|unverified/i.test(r[k]), c + " trips ฤดู/ข้อจำกัดไม่มีแหล่ง " + r.z);
      ok(r.sr && /^https:\/\//.test(r.sr), c + " trips ไม่มีแหล่งข้อมูล " + r.z);
      for (const k of ["se", "sn", "tk", "bn", "gp", "ch", "ba"]) if (r[k]) for (const [re, host] of [[/wikivoyage/i, "wikivoyage.org"], [/wikipedia/i, "wikipedia.org"], [/wikidata/i, "wikidata.org"], [/\bOSM\b|openstreetmap/i, "openstreetmap.org"]]) ok(!re.test(r[k]) || (r.sr || "").includes(host), c + " trips ข้อความ " + k + " อ้างแหล่งที่ไม่อยู่ใน sr " + r.z);
      if (r.ph) { nPh++; ok(r.ph[0] && r.ph[1] && r.ph[1].length <= 60 && !/[\n<>@]|https?:|www\./i.test(r.ph[1]) && LIC.test(r.ph[2]), c + " trips เครดิตรูปไม่ครบ " + r.z); }
      if (r.th) ok(typeof r.th === "string" && r.th.length > 1, c + " trips ชื่อไทยผิด " + r.z);
      if (r.old) nOld++; if (ex0.has(r.z)) nEx++; else nNew++;
    }
    vm.runInContext(src, ctx); ok(ctx.SUGGEST[c].length - n0 === nNew, c + " trips จำนวนที่เพิ่มไม่ตรง"); ok(ctx.SUGGEST[c].filter(s => s.dt).length === rows.length, c + " trips ทุกแถวต้องผูกกับจุด");
    const z = new Set(); for (const s of ctx.SUGGEST[c]) { ok(!z.has(s.zh), c + " หลังรวม trips ชื่อซ้ำ " + s.zh); z.add(s.zh); }
    console.log(c, "trips", rows.length, "ใหม่", nNew, "เติมของเดิม", nEx, "ลิงก์ทางการ", nLink, "รูป", nPh, "แหล่งเก่า", nOld, kb.toFixed(0) + "KB");
  }
}
// ===== ที่เที่ยวใกล้ฐานทริป (spots-cn-<เมือง>-nearby.js, v130): ผูกกับฐานทริป · พิกัด Wikidata · ลิงก์ https · ไม่มีค่าเข้า/ฤดู/รถต่อ (ไม่มีแหล่ง) · เครดิตรูปครบ
{
  vm.runInContext("globalThis.CN_NEARBY = CN_NEARBY; globalThis.NB_CAT = NB_CAT;", ctx);
  const LIC = /^(CC BY(-SA)? [1-4]\.\d|CC0|Public domain)$/, KEYS = new Set(["p", "z", "e", "th", "w", "kb", "ct", "wd", "wp", "nt", "ph", "sr"]);
  for (const c of ctx.CN_NEARBY) {
    const fn = `spots-cn-${c}-nearby.js`; ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html");
    ok(ctx.CN_TRIPS.includes(c), "nearby ต่อท้าย trips ของเมือง " + c);
    const src = rd(fn), rows = []; vm.runInContext(src.replace(/^cnNearby\(/m, "globalThis.__nb("), Object.assign(ctx, { __nb: (_, r) => rows.push(...r) }) && ctx);
    const kb = fs.statSync(path.join(root, fn)).size / 1024; ok(kb < 100, c + " nearby ไฟล์ใหญ่เกิน 100KB " + kb.toFixed(0)); ok(rows.length >= 1 && rows.length <= 400, c + " nearby จำนวนแถว " + rows.length);
    const base = new Map(ctx.SUGGEST[c].filter(s => s.dt).map(s => [s.zh, s])), n0 = ctx.SUGGEST[c].length, zAll = new Set(ctx.SUGGEST[c].map(s => s.zh)), seen = new Set(), per = {}; let nPh = 0, nTh = 0;
    for (const r of rows) {
      const k = r.p + "|" + r.z; ok(r.p && r.z && !seen.has(k), c + " nearby ซ้ำ/ว่าง " + k); seen.add(k); per[r.p] = (per[r.p] || 0) + 1;
      ok(base.has(r.p), c + " nearby ฐานไม่ใช่ทริป " + r.p); ok(!zAll.has(r.z), c + " nearby ซ้ำกับรายการเฉิงตู/ฐานทริป " + r.z);
      for (const x of Object.keys(r)) ok(KEYS.has(x), c + " nearby คีย์ไม่อนุญาต (ห้ามค่าเข้า/ฤดู/รถต่อที่ไม่มีแหล่ง) " + x + " " + r.z);
      ok(Array.isArray(r.w) && r.w[0] > 73 && r.w[0] < 135 && r.w[1] > 18 && r.w[1] < 54, c + " nearby พิกัดนอกจีน " + r.z);
      const b = base.get(r.p); if (b && r.w) { const d = km(r.w, b.dt.d.w); ok(d <= 40 && Math.abs(d - r.kb) < 3, c + " nearby ระยะไม่ตรงพิกัด " + r.z + " " + d.toFixed(1) + " vs " + r.kb); }
      ok(Number.isFinite(r.kb) && r.kb >= 0 && r.kb <= 35, c + " nearby kb " + r.z); ok(ctx.NB_CAT[r.ct], c + " nearby ประเภทผิด " + r.z);
      ok(r.e === undefined || typeof r.e === "string" && r.e, c + " nearby ชื่ออังกฤษผิด " + r.z); if (r.th) { nTh++; ok(typeof r.th === "string" && r.th.length > 1, c + " nearby ชื่อไทยผิด " + r.z); }
      ok(/^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/.test(r.wd || ""), c + " nearby wikidata ผิด " + r.z); ok(!r.wp || /^https:\/\/[a-z]+\.wikipedia\.org\/wiki\//.test(r.wp), c + " nearby wikipedia ผิด " + r.z);
      ok(r.sr && /^https:\/\/www\.wikidata\.org\/wiki\/Q\d+$/.test(r.sr), c + " nearby ไม่มีแหล่งข้อมูล (ต้องเป็น Wikidata ของพิกัด) " + r.z); ok(!r.nt || !/https?:|<|>/i.test(r.nt), c + " nearby nt ผิด " + r.z);
      if (r.ph) { nPh++; ok(r.ph[0] && r.ph[1] && r.ph[1].length <= 60 && !/[\n<>@]|https?:|www\./i.test(r.ph[1]) && LIC.test(r.ph[2]) && !/[<>"'\s]/.test(r.ph[0]), c + " nearby เครดิตรูปไม่ครบ " + r.z); }
    }
    vm.runInContext(src, ctx); ok(ctx.SUGGEST[c].length === n0, c + " nearby ต้องไม่เพิ่มรายการในลิสต์หลัก");
    ok(ctx.SUGGEST[c].filter(s => s.dt).reduce((a, s) => a + (s.nb ? s.nb.length : 0), 0) === rows.length, c + " nearby ทุกแถวต้องผูกกับฐาน");
    console.log(c, "nearby", rows.length, "ฐาน", Object.keys(per).length, "ไทย(medium)", nTh, "รูป", nPh, kb.toFixed(0) + "KB");
  }
}
let TKD = null;
// ===== คนไทยฮิต (ตามบทความ) (spots-th-trending.js, v130): แหล่งเป็น https+วันที่ · ชื่อสื่อในตัวเลข/เหตุผลต้องอยู่ใน sr ของแถวเดียวกัน · ไม่มียอดวิว/TikTok · ญี่ปุ่นไม่แสดง · ชื่อไทยถอดเสียงไม่แสดง · เติมแถวได้ ไม่ฮาร์ดโค้ดจำนวน
{
  const fn = "spots-th-trending.js"; ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html");
  const kb = fs.statSync(path.join(root, fn)).size / 1024; ok(kb < 80, "trending ไฟล์ใหญ่เกิน 80KB " + kb.toFixed(0));
  let D = null; vm.runInContext(rd(fn).replace(/^cnTrend\(/m, "globalThis.__tt("), Object.assign(ctx, { __tt: d => { D = d; }, cnTiktok: d => { TKD = d; } }) && ctx);
  ok(D && D.S && Array.isArray(D.R) && D.R.length >= 1, "trending โครงสร้าง");
  const outs = Object.entries(D.S).map(([id, v]) => { ok(Array.isArray(v) && v[0] && /^https:\/\/[^\s<>"]+$/.test(v[1]) && /^\d{4}(-\d\d-\d\d)?$/.test(v[2]), "trending แหล่ง " + id + " ต้องมีชื่อสื่อ+https+วันที่เผยแพร่"); return [id, v[0]]; });
  const usedS = new Set(), seen = new Set(); let shown = 0, cityN = 0, hidJp = 0, hidNo = 0;
  const BAD = /tiktok|ติ๊กต็อก|ยอดวิว|ล้านวิว|views?\b/i;
  for (const r of D.R) {
    const key = r.z + "|" + r.ci; ok(r.z && r.rs && Array.isArray(r.sr) && r.sr.length, "trending แถวไม่ครบ " + key); ok(!seen.has(key), "trending แถวซ้ำ " + key); seen.add(key);
    r.sr.forEach(id => { ok(D.S[id], "trending sr ไม่มีในตาราง " + id + " " + key); usedS.add(id); });
    const mine = outs.filter(([id]) => r.sr.includes(id)).map(x => x[1]), other = outs.filter(([id]) => !r.sr.includes(id)).map(x => x[1]);
    for (const t of [r.ev, r.ee]) if (t) { ok(mine.some(n => t.includes(n)), "trending ตัวเลขไม่มีชื่อแหล่งของแถว " + key); other.forEach(n => ok(!t.includes(n), "trending ชื่อแหล่งนอก sr " + n + " ใน " + key)); }
    for (const t of [r.rs, r.re, r.ev, r.ee]) if (t) { ok(!(t === r.ev || t === r.ee ? /tiktok|ติ๊กต็อก/i : BAD).test(t), "trending ห้ามอ้าง TikTok/ยอดวิว " + key); ok(!/[<>]/.test(t), "trending มีแท็ก " + key); }
    ok(r.w === undefined || Array.isArray(r.w) && r.w.length === 2 && r.w[0] > 70 && r.w[0] < 140 && r.w[1] > 15 && r.w[1] < 55 || !["จีน"].includes(r.co), "trending พิกัดผิด " + key);
    if (r.co === "ญี่ปุ่น") { ok(!r.c, "trending ญี่ปุ่นต้องไม่มีเมืองในแอป " + key); hidJp++; }
    if (r.c) { ok(ctx.CITIES[r.c] && (ctx.CITIES[r.c].country || "cn") === "cn" && r.co === "จีน", "trending เมืองในแอปต้องเป็นจีน " + key); ok(r.k === "c" || r.k === "p", "trending k ผิด " + key); ok(r.re, "trending ที่แสดงต้องมีคำแปลอังกฤษ re " + key);
      ok(r.k === "c" || (r.m && r.m.length) || Array.isArray(r.w), "trending จุดต้องมี m หรือพิกัด " + key); r.k === "c" ? cityN++ : shown++;
      if (r.m) r.m.forEach(z => ok((ctx.SUGGEST[r.c] || []).some(s => s.zh === z), "trending m ไม่ตรงจุดเดิม " + z)); } else if (r.co !== "ญี่ปุ่น") hidNo++;
  }
  [...Object.keys(D.S)].forEach(id => ok(usedS.has(id), "trending แหล่งไม่ได้ใช้ " + id));
  const code = rd("spots-cn.js"); ok(!/\br\.t\b/.test(code.slice(code.indexOf("const TT_D"), code.indexOf("function loadCnSpots"))), "trending ห้ามแสดงชื่อไทยถอดเสียง (t)");
  console.log("trending แถว", D.R.length, "แหล่ง", outs.length, "แสดงจุด", shown, "ภาพรวมเมือง", cityN, "ซ่อนญี่ปุ่น", hidJp, "ซ่อนอื่น", hidNo);
}
// ===== TikTok สาธารณะ (cnTiktok ในไฟล์เดียวกัน): เก็บเฉพาะชื่อ+เมือง+ลิงก์หน้าแท็ก+วันที่ · ห้ามแคปชัน/ชื่อผู้ใช้/ยอดวิว/อันดับ
{
  const fn = "spots-th-trending.js", raw = rd(fn);
  ok(TKD && /^\d{4}-\d\d-\d\d$/.test(TKD.D) && Array.isArray(TKD.R) && TKD.R.length >= 1, "tiktok โครงสร้าง");
  const KEYS = new Set(["z", "e", "co", "ci", "c", "m", "w", "u"]), seenK = new Set(); let shown = 0, merged = 0, fresh = 0, nomap = 0, hid = 0;
  for (const r of TKD.R) {
    const key = r.z + "|" + r.ci; ok(!seenK.has(key), "tiktok แถวซ้ำ " + key); seenK.add(key);
    Object.keys(r).forEach(k => ok(KEYS.has(k), "tiktok คีย์ต้องห้าม " + k + " " + key));
    ok(r.z && r.e && r.co && r.ci, "tiktok แถวไม่ครบ " + key);
    ok(Array.isArray(r.u) && r.u.length >= 1 && r.u.every(u => /^https:\/\/www\.tiktok\.com\/tag\/[^\s<>"]+$/.test(u)), "tiktok ลิงก์ต้องเป็นหน้าแท็ก https เท่านั้น " + key);
    ok(![r.z, r.e, r.co, r.ci].some(t => /[<>@]|ยอดวิว|ล้านวิว|\d\s*views?\b|likes?\b|อันดับ|ฮิตที่สุด|#\d/i.test(t)), "tiktok ห้ามมียอด/อันดับ/ชื่อผู้ใช้ในค่า " + key);
    ok(r.w === undefined || Array.isArray(r.w) && r.w.length === 2 && r.w[0] > 70 && r.w[0] < 140 && r.w[1] > 15 && r.w[1] < 55, "tiktok พิกัดผิด " + key);
    if (r.c) { ok(ctx.CITIES[r.c] && (ctx.CITIES[r.c].country || "cn") === "cn" && r.co === "จีน", "tiktok เมืองในแอปต้องเป็นจีน " + key); shown++;
      if (r.m) { merged++; r.m.forEach(z => ok((ctx.SUGGEST[r.c] || []).some(s => s.zh === z), "tiktok m ไม่ตรงจุดเดิม " + z)); }
      else { fresh++; ok(!(ctx.SUGGEST[r.c] || []).some(s => s.zh === r.z), "tiktok จุดใหม่ซ้ำจุดเดิม ต้องใส่ m " + key); if (!r.w) nomap++; } }
    else { hid++; ok(r.co !== "ญี่ปุ่น", "tiktok ญี่ปุ่นต้องไม่มีเมืองในแอป " + key); }
  }
  ok(!/seen_text|caption|username|author|nickname|viewcount|view_count|likes?_?count|playCount|digg/i.test(raw.slice(raw.indexOf("cnTiktok("))), "tiktok ห้ามมีฟิลด์แคปชัน/ชื่อผู้ใช้/ยอดวิวในไฟล์ข้อมูล");
  const code = rd("spots-cn.js"), pf = rd("placeform.js"); ok(code.includes("มีคนพูดถึงในแท็ก TikTok ไทย") && pf.includes("tkBadgeHTML"), "tiktok ป้ายต้องบอกตรงๆ ว่ามีคนพูดถึงในแท็ก TikTok ไทย");
  const tkc = code.slice(code.indexOf("const tkLinks"), code.indexOf("function loadCnSpots")); ok(!/\.u\b.*(innerHTML|src=)/.test(tkc) && tkc.includes('rel="noopener"'), "tiktok ลิงก์ต้อง rel=noopener ไม่ฝังคลิป");
  console.log("tiktok แถว", TKD.R.length, "แสดง", shown, "ติดป้ายจุดเดิม", merged, "จุดใหม่", fresh, "(ไม่มีพิกัด/รายการอย่างเดียว", nomap + ")", "ซ่อน", hid);
}
// ===== ชื่อสถานที่จากบทความสาธารณะ (spots-th-rednote.js): ชื่อ+ที่ตั้งธรรมดา · แหล่งเป็น https+วันที่ · ห้ามฟิลด์ต้องห้าม (รูป/คลิป/ชื่อผู้ใช้/แคปชัน/ยอดไลก์/อันดับ) · ไม่มีป้ายโซเชียลในตัวรายการ · ไม่เดาพิกัด
{
  const fn = "spots-th-rednote.js", raw = rd(fn); ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html");
  let RD = null; vm.runInContext(raw, Object.assign(ctx, { cnRednote: d => { RD = d; } }) && ctx);
  ok(RD && RD.c === "chengdu" && /^\d{4}-\d\d-\d\d$/.test(RD.D) && RD.S && Array.isArray(RD.R) && RD.R.length >= 1, "rednote โครงสร้าง");
  Object.entries(RD.S).forEach(([id, v]) => ok(Array.isArray(v) && v.length === 3 && v[0] && /^https:\/\/[^\s<>"]+$/.test(v[1]) && /^\d{4}-\d\d-\d\d$/.test(v[2]), "rednote แหล่ง " + id + " ต้องมีชื่อสื่อ+https+วันที่"));
  const KEYS = new Set(["z", "e", "th", "tc", "a", "k", "sr", "m", "w"]), seenR = new Set(), L = ctx.SUGGEST.chengdu, used = new Set(), by = {}; let merged = 0, fresh = 0, nomap = 0;
  for (const r of RD.R) {
    ok(!seenR.has(r.z), "rednote แถวซ้ำ " + r.z); seenR.add(r.z);
    Object.keys(r).forEach(k => ok(KEYS.has(k), "rednote คีย์ต้องห้าม " + k + " " + r.z));
    ok(r.z && r.e && "spce".includes(r.k) && RD.S[r.sr], "rednote แถวไม่ครบ " + r.z); used.add(r.sr);
    ok(!r.th || r.tc === "h" || r.tc === "m", "rednote ชื่อไทยต้องมีความมั่นใจ high/medium (low ไม่แสดงไทย) " + r.z);
    ok(![r.z, r.e, r.th, r.a].some(t => /[<>@]|ยอดวิว|ล้านวิว|\d\s*views?\b|likes?\b|อันดับ|ฮิตที่สุด|#|tiktok|rednote|小红书/i.test(t || "")), "rednote ห้ามมียอด/อันดับ/แฮชแท็ก/ชื่อผู้ใช้ในค่า " + r.z);
    ok(r.w === undefined || Array.isArray(r.w) && r.w.length === 2 && r.w[0] > 100 && r.w[0] < 106 && r.w[1] > 28 && r.w[1] < 33, "rednote พิกัดต้องอยู่ในเสฉวน/แถวเฉิงตู " + r.z);
    const zs = (r.m || []).concat(r.z); if (r.m) r.m.forEach(z => ok(L.some(s => s.zh === z), "rednote m ไม่ตรงจุดเดิม " + z));
    if (L.some(s => zs.includes(s.zh))) merged++; else { fresh++; if (!r.w) nomap++; } by[r.k] = (by[r.k] || 0) + 1;
  }
  Object.keys(RD.S).forEach(id => ok(used.has(id), "rednote แหล่งไม่ได้ใช้ " + id));
  ok(!/image|photo|video|clip|caption|username|author|nickname|likes?_?count|viewcount|seen_text/i.test(raw.slice(raw.indexOf("cnRednote("))), "rednote ห้ามมีฟิลด์รูป/คลิป/แคปชัน/ชื่อผู้ใช้/ยอดไลก์ในไฟล์ข้อมูล");
  const code = rd("spots-cn.js"), rc = code.slice(code.indexOf("const RN_K"), code.indexOf("function loadTrendFile"));
  ok(rc.includes("rnDetHTML") && rc.includes('rel="noopener"') && !/rednote|小红书|xiaohongshu|hashtag|tiktok/i.test(rc), "rednote ตัวรายการต้องไม่มีข้อความโซเชียล และลิงก์ rel=noopener");
  ok(/ttGen: 1/.test(code.slice(code.indexOf("if (RN_D.c === city"), code.indexOf("const RN_K"))), "rednote จุดใหม่ต้องติด ttGen (idempotent)");
  const rb = code.slice(code.indexOf("if (RN_D.c === city"), code.indexOf("const RN_K"));
  const ub = code.slice(code.indexOf("function ttUnbind"), code.indexOf("function cnTrend(d)")), bb = code.slice(code.indexOf("function rnBind"), code.indexOf("function ttUnbind")), sm = code.slice(code.indexOf("const rnSame"), code.indexOf("function rnBind")), ap = code.slice(code.indexOf("function cnTrendApply"));
  ok(rb.includes("rnBind(x, r)"), "rednote จุดเดิมที่รวมต้องผูกผ่าน rnBind (ไม่ return เฉยๆ)");
  ok(/TT_OWN = new WeakMap/.test(code) && ub.includes("TT_OWN.get(s)") && ub.includes("s.tt === o.tt") && ub.includes("s.tk === o.tk") && ub.includes("!o.rn.has(z)"), "ttUnbind ล้าง tt/tk/rn เฉพาะ entry ที่ตัวเองผูกกับจุดนั้น (ownership ต่อจุด ไม่ใช่ identity ของแถวข้อมูล)");
  ok(!/delete s\.(tt|tk|rn);/.test(code.replace(ub, "")) && !/delete s\.rn\b/.test(ub.replace(/if \(!q\.length\) delete s\.rn;/, "")), "ห้ามล้าง tt/tk/rn ทั้งก้อนโดยไม่เช็กเจ้าของ");
  ok(!/\bs\.tt = r;/.test(ap.replace(/if \(!s\.tt\) \{ s\.tt = r;/, "")) && !/\bs\.tk = r;/.test(ap.replace(/if \(!s\.tk\) \{ s\.tk = r;/, "")), "ห้ามเขียนทับ tt/tk ที่มีอยู่ (ของแหล่งอื่น)");
  ok(bb.includes("q.some(z => rnSame(z, r))") && bb.indexOf("rnSame") < bb.indexOf("o.rn.add(r)") && !/TT_OWN\.has/.test(bb) && /z === r/.test(sm) && /z\.sr === r\.sr/.test(sm) && /rnUrl\(z\) === rnUrl\(r\)/.test(sm), "กันซ้ำก่อน append: เทียบ object/sr/url กับ rn ทุกรายการที่มี ไม่ว่าใครเป็นเจ้าของ และไม่อ้างเป็นเจ้าของถ้าซ้ำ");
  ok(bb.includes("o.was = true") && bb.includes("x.rn = q.concat([r])") && !/\.push\(/.test(bb) && ub.includes("o.was && q.length === 1 ? q[0] : q"), "rn ไม่ใช่ลิสต์ → ห่อเป็นลิสต์คงค่าเดิม คืนรูปเดิมได้ · ไม่ mutate array เดิม");
  ok(/INVARIANT ของ cnTrendApply/.test(code), "ต้องมีคอมเมนต์ invariant ของ cnTrendApply");
  console.log("rednote แถว", RD.R.length, "รวมเข้าจุดเดิม", merged, "จุดใหม่", fresh, "(ไม่มีพิกัด/รายการอย่างเดียว", nomap + ")", JSON.stringify(by));
}
ok(total > 1100, "รวม " + total);
console.log(bad ? "BAD " + bad : "OK " + total); process.exit(bad ? 1 : 0);
