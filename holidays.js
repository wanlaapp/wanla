/* ===== ปฏิทินวันหยุด: ไทย + จีน (เลี่ยงวันคนล้น) + วันหยุดประจำปีที่เพิ่มเอง · แนะนำเมืองตามช่วงเวลา =====
   วันหยุดจีน 2027: ตามประกาศสำนักงานคณะรัฐมนตรีจีน ฉบับ 国办发明电〔2026〕10号 (ประกาศ 5 พ.ย. 2026)
   วันหยุดไทยที่เป็นวันตายตัว (ตรงทุกปี) + วันพุทธ 2027 โดยประมาณ (ตรวจกับประกาศ ครม. อีกครั้ง) · ปี 2028 จีนยังไม่ประกาศ */
const CN_HOL = [
  { n: "วันขึ้นปีใหม่ (元旦)", a: "2027-01-01", b: "2027-01-03", lv: 2 },
  { n: "ตรุษจีน (春节)", a: "2027-02-05", b: "2027-02-13", lv: 3 },
  { n: "เช็งเม้ง (清明节)", a: "2027-04-03", b: "2027-04-05", lv: 2 },
  { n: "วันแรงงาน (劳动节)", a: "2027-05-01", b: "2027-05-05", lv: 3 },
  { n: "วันไหว้บะจ่าง (端午节)", a: "2027-06-09", b: "2027-06-09", lv: 1 },
  { n: "วันไหว้พระจันทร์ (中秋节)", a: "2027-09-15", b: "2027-09-15", lv: 1 },
  { n: "วันชาติจีน (国庆节)", a: "2027-10-01", b: "2027-10-07", lv: 3 }
];
const CN_WORK = ["2027-01-31", "2027-02-14", "2027-05-08", "2027-09-26", "2027-10-09"];   // เสาร์/อาทิตย์ที่ต้องไปทำงานชดเชย
const TH_FIXED = [["01-01", "วันขึ้นปีใหม่"], ["04-06", "วันจักรี"], ["04-13", "วันสงกรานต์"], ["04-14", "วันสงกรานต์"], ["04-15", "วันสงกรานต์"], ["05-01", "วันแรงงานแห่งชาติ"], ["05-04", "วันฉัตรมงคล"], ["06-03", "วันเฉลิมพระชนมพรรษา พระราชินี"], ["07-28", "วันเฉลิมพระชนมพรรษา ร.10"], ["08-12", "วันแม่แห่งชาติ"], ["10-13", "วันคล้ายวันสวรรคต ร.9"], ["10-23", "วันปิยมหาราช"], ["12-05", "วันพ่อแห่งชาติ"], ["12-10", "วันรัฐธรรมนูญ"], ["12-31", "วันสิ้นปี"]];
const TH_BUDDHA = { "2026-03-03": "วันมาฆบูชา", "2026-05-31": "วันวิสาขบูชา", "2026-07-29": "วันอาสาฬหบูชา", "2026-07-30": "วันเข้าพรรษา", "2027-02-21": "วันมาฆบูชา", "2027-05-20": "วันวิสาขบูชา", "2027-07-18": "วันอาสาฬหบูชา", "2027-07-19": "วันเข้าพรรษา" };
const CN_LV = { 3: "คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว", 2: "คนเยอะกว่าปกติ ควรจองล่วงหน้า", 1: "วันหยุดสั้น คนเยอะเฉพาะที่เที่ยวในเมือง" };

const iso2n = s => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const n2iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
const thaiDate = iso => { const [y, m, d] = iso.split("-").map(Number); return d + " " + TH_MON[m - 1] + (y !== new Date().getFullYear() ? " " + y : ""); };

/* ญี่ปุ่น 2026-2027: วันหยุดราชการ (国民の祝日) ตาม 内閣府 syukujitsu.csv https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv (Last-Modified 2026-02-02, เข้าถึง 2026-12-08)
   รวบรวมโดย Nova แล้ว Gemini เทียบ CSV ทีละวัน: 2026 = 18 วัน, 2027 = 17 วัน (นับวันชดเชย 振替休日 และวันหยุดพิเศษ 国民の休日)
   ส่วน "ช่วงคนแน่น" (peaks) ไม่ใช่วันหยุดราชการ: Golden Week ช่วงพัก (5/2-5/6 ปี 2026, 5/1-5/5 ปี 2027), Obon 8/13-16, ปีใหม่ 12/29-1/3 (行政機関の休日に関する法律), Silver Week 9/19-9/23 เฉพาะปี 2026
   ปี/วันนอก 2026-2027 = ไม่มีข้อมูล (ไม่เดา) · ที่มาเต็มอยู่ใน docs/japan-app.md */
const JP_HOL = [
  ["2026-01-01", "元日", "วันขึ้นปีใหม่"], ["2026-01-12", "成人の日", "วันบรรลุนิติภาวะ"], ["2026-02-11", "建国記念の日", "วันสถาปนาประเทศ"], ["2026-02-23", "天皇誕生日", "วันพระราชสมภพจักรพรรดิ"],
  ["2026-03-20", "春分の日", "วันวสันตวิษุวัต"], ["2026-04-29", "昭和の日", "วันโชวะ"], ["2026-05-03", "憲法記念日", "วันรัฐธรรมนูญ"], ["2026-05-04", "みどりの日", "วันธรรมชาติ"], ["2026-05-05", "こどもの日", "วันเด็ก"],
  ["2026-05-06", "振替休日", "วันหยุดชดเชย", "sub"], ["2026-07-20", "海の日", "วันทะเล"], ["2026-08-11", "山の日", "วันภูเขา"], ["2026-09-21", "敬老の日", "วันเคารพผู้สูงอายุ"],
  ["2026-09-22", "国民の休日", "วันหยุดพิเศษ คั่นกลางสองวันหยุด", "natl"], ["2026-09-23", "秋分の日", "วันศารทวิษุวัต"], ["2026-10-12", "スポーツの日", "วันกีฬา"], ["2026-11-03", "文化の日", "วันวัฒนธรรม"], ["2026-11-23", "勤労感謝の日", "วันขอบคุณแรงงาน"],
  ["2027-01-01", "元日", "วันขึ้นปีใหม่"], ["2027-01-11", "成人の日", "วันบรรลุนิติภาวะ"], ["2027-02-11", "建国記念の日", "วันสถาปนาประเทศ"], ["2027-02-23", "天皇誕生日", "วันพระราชสมภพจักรพรรดิ"],
  ["2027-03-21", "春分の日", "วันวสันตวิษุวัต"], ["2027-03-22", "振替休日", "วันหยุดชดเชย", "sub"], ["2027-04-29", "昭和の日", "วันโชวะ"], ["2027-05-03", "憲法記念日", "วันรัฐธรรมนูญ"], ["2027-05-04", "みどりの日", "วันธรรมชาติ"], ["2027-05-05", "こどもの日", "วันเด็ก"],
  ["2027-07-19", "海の日", "วันทะเล"], ["2027-08-11", "山の日", "วันภูเขา"], ["2027-09-20", "敬老の日", "วันเคารพผู้สูงอายุ"], ["2027-09-23", "秋分の日", "วันศารทวิษุวัต"], ["2027-10-11", "スポーツの日", "วันกีฬา"], ["2027-11-03", "文化の日", "วันวัฒนธรรม"], ["2027-11-23", "勤労感謝の日", "วันขอบคุณแรงงาน"]
].map(([a, ja, th, t]) => ({ n: ja + " (" + th + ")", a, b: a, lv: 1, t: t || "std" }));
const JP_GW = "Golden Week", JP_OBON = "โอบ้ง (お盆)", JP_NY = "ปีใหม่ (年末年始)", JP_SW = "Silver Week";
const JP_PEAK = [
  ["2026-01-01", "2026-01-03", JP_NY, 3], ["2026-04-29", "2026-04-29", JP_GW, 3], ["2026-05-02", "2026-05-06", JP_GW, 3], ["2026-08-13", "2026-08-16", JP_OBON, 3], ["2026-09-19", "2026-09-23", JP_SW, 2], ["2026-12-29", "2026-12-31", JP_NY, 3],
  ["2027-01-01", "2027-01-03", JP_NY, 3], ["2027-04-29", "2027-04-29", JP_GW, 3], ["2027-05-01", "2027-05-05", JP_GW, 3], ["2027-08-13", "2027-08-16", JP_OBON, 3], ["2027-12-29", "2027-12-31", JP_NY, 3]
].map(([a, b, n, lv]) => ({ n, a, b, lv }));
const JP_LV = { 3: "คนแน่นมาก ตั๋วและที่พักควรจองล่วงหน้า", 2: "คนค่อนข้างแน่น ควรจองล่วงหน้า", 1: "วันหยุดราชการ ที่เที่ยวและรถไฟอาจคนเยอะกว่าปกติ" };

/* ทะเบียนวันหยุด/คนแน่นต่อประเทศ: เพิ่มประเทศใหม่ = เพิ่มรายการใน HOLIDAYS (hols = วันหยุดราชการ [{n, a, b, lv 1-3}], work = วันทำงานชดเชย ถ้ามี) + สี .cd.<รหัส> ใน style.css
   ตัวเลือก: peaks = ช่วงคนแน่นที่ไม่ใช่วันหยุดราชการ · offTag = ข้อความต่อท้ายชื่อวันหยุดราชการ · adj:false = ไม่ทำป้ายวันก่อน/หลังหยุด · cover = [วันแรก, วันสุดท้าย] ที่มีข้อมูล (นอกช่วง = ไม่มีข้อมูล) */
const HOLIDAYS = {
  cn: { th: "จีน", flag: "🇨🇳", people: "คนจีน", hols: CN_HOL, work: CN_WORK, lv: CN_LV, workTxt: "วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ", srcNote: "ปี 2027 ตามประกาศทางการ", nextYear: "ปี 2028 จีนยังไม่ประกาศ", offTag: "", peaks: [], adj: true, cover: null, legHol: "หยุดยาว (คนเยอะ)" },
  jp: { th: "ญี่ปุ่น", flag: "🇯🇵", people: "คนญี่ปุ่น", hols: JP_HOL, work: [], lv: JP_LV, workTxt: "", srcNote: "ที่มา 内閣府 (สำนักคณะรัฐมนตรี) ปี 2026-2027", nextYear: "", offTag: " (วันหยุดราชการ)", peaks: JP_PEAK, adj: false, cover: ["2026-01-01", "2027-12-31"], legHol: "วันหยุดราชการ", legPeak: "ช่วงคนแน่น (ไม่ใช่วันหยุดราชการ)", noData: "มีข้อมูลเฉพาะปี 2026-2027" }
};
const holHolOn = (c, iso) => ((HOLIDAYS[c] || {}).hols || []).find(h => iso >= h.a && iso <= h.b) || null;
const holPeakOn = (c, iso) => ((HOLIDAYS[c] || {}).peaks || []).find(h => iso >= h.a && iso <= h.b) || null;
/* มีข้อมูลของวัน iso ไหม (ไม่ระบุ cover = ถือว่ามี เหมือนเดิม) */
const holCovered = (c, iso) => { const H = HOLIDAYS[c]; return !!H && (!H.cover || (iso >= H.cover[0] && iso <= H.cover[1])); };
const holHasYear = (c, y) => { const H = HOLIDAYS[c]; if (!H) return false; if (H.cover) return String(y) >= H.cover[0].slice(0, 4) && String(y) <= H.cover[1].slice(0, 4); return H.hols.some(h => h.a.slice(0, 4) === String(y)); };
function cnHolOn(iso) { return holHolOn("cn", iso); }
/* ระดับความหนาแน่นของวันนั้นในประเทศ c: {lv, kind, txt, c} หรือ null (ข้อความของจีนเหมือนเดิมทุกตัวอักษร) */
function crowdOf(c, iso) {
  const H = HOLIDAYS[c]; if (!H) return null; const F = H.flag + " ";
  if (!holCovered(c, iso)) return null;
  const h = holHolOn(c, iso), pk = holPeakOn(c, iso);
  if (h && !pk) return { c, lv: h.lv, kind: "hol", txt: F + h.n + H.offTag + " · " + H.lv[h.lv] };
  if (pk) { const lv = Math.max(h ? h.lv : 0, pk.lv); return { c, lv, kind: h ? "hol" : "peak", txt: F + (h ? h.n + H.offTag + " · " : "") + "ช่วงคนแน่น: " + pk.n + (h ? "" : " (ไม่ใช่วันหยุดราชการ)") + " · " + H.lv[lv] }; }
  if (H.adj === false) return null;
  const n = iso2n(iso);
  const nxt = H.hols.find(x => iso2n(x.a) - n === 1), prv = H.hols.find(x => n - iso2n(x.b) === 1);
  if (nxt) return { c, lv: Math.max(1, nxt.lv - 1), kind: "pre", txt: F + "วันก่อน" + nxt.n + " คนเริ่มเดินทางกลับบ้าน สถานีรถไฟและสนามบินแน่น" };
  if (prv) return { c, lv: Math.max(1, prv.lv - 1), kind: "post", txt: F + "วันหลัง" + prv.n + " คนเดินทางกลับ สถานีรถไฟและสนามบินแน่น" };
  if (H.work.includes(iso)) return { c, lv: 0, kind: "work", txt: F + H.workTxt };
  return null;
}
const cnCrowd = iso => crowdOf("cn", iso);
/* ประเทศที่ผู้ใช้เลือกดูวันหยุด: ค่าเริ่มต้น (auto) = ประเทศของทริปปัจจุบัน · one = เลือกประเทศเดียว · cmp = เทียบสองประเทศ (a เทียบ b) เก็บใน ALL.holView */
const holShown = c => typeof countryShown === "function" ? countryShown(c) : true;
const holKeys = () => Object.keys(HOLIDAYS).filter(holShown);
const holViewState = () => (typeof ALL !== "undefined" && ALL && ALL.holView) || {};
function holView() {
  const v = holViewState(), t = typeof tripCountry === "function" ? tripCountry() : "cn";
  if (v.mode === "cmp" && HOLIDAYS[v.a] && HOLIDAYS[v.b] && v.a !== v.b && holShown(v.a) && holShown(v.b)) return [v.a, v.b];
  if (v.mode === "one" && HOLIDAYS[v.one] && holShown(v.one)) return [v.one];
  return [HOLIDAYS[t] ? t : "cn"];
}
function holViewSet(patch) { ALL.holView = Object.assign({}, ALL.holView || {}, patch); save(); }
const holNames = (list) => list.map(c => HOLIDAYS[c].th).join(" เทียบ ");
/* ป้ายคนแน่นของวันที่ iso ตามประเทศในรายการ (ไม่ใส่ = ตามที่เลือกดู) */
const crowdsOn = (iso, list) => (list || holView()).map(c => crowdOf(c, iso)).filter(Boolean);
/* คลาสสีในช่องปฏิทิน: จีน "cn"/"cnw", ประเทศอื่นใช้รหัสประเทศ/รหัส+w */
const holCellCls = iso => holView().flatMap(c => [holHolOn(c, iso) ? c : "", !holHolOn(c, iso) && holPeakOn(c, iso) ? c + "p" : "", HOLIDAYS[c].work.includes(iso) ? c + "w" : ""]).filter(Boolean);
/* ประเทศในมุมมองที่ไม่มีข้อมูลของปี y (ไว้แจ้งผู้ใช้ ไม่เดา) */
const holNoDataFor = y => holView().filter(c => !holHasYear(c, y) && HOLIDAYS[c].cover);
const dow = iso => new Date(iso2n(iso) * 864e5).getUTCDay();   // 0 = อาทิตย์
const _thCache = {};
/* วันหยุดราชการไทยของปีนั้น (รวมวันชดเชย: ตกเสาร์/อาทิตย์ → ชดเชยวันทำการถัดไป) */
function thHolidaysFor(year) {
  if (_thCache[year]) return _thCache[year];
  const m = new Map();
  TH_FIXED.forEach(([md, name]) => m.set(year + "-" + md, name));
  Object.keys(TH_BUDDHA).forEach(iso => { if (iso.startsWith(year + "-")) m.set(iso, TH_BUDDHA[iso]); });
  Array.from(m.keys()).sort().forEach(iso => { const w = dow(iso); if (w === 0 || w === 6) { let n = iso2n(iso) + (w === 6 ? 2 : 1); while (m.has(n2iso(n)) || [0, 6].includes(dow(n2iso(n)))) n++; m.set(n2iso(n), "ชดเชย" + m.get(iso)); } });
  return (_thCache[year] = m);
}
function thHolOn(iso) { return thHolidaysFor(+iso.slice(0, 4)).get(iso) || null; }

/* ---------- แนะนำวันลา: ลาน้อย หยุดยาว ---------- */
function leaveSuggestions(year, maxLeave) {
  maxLeave = maxLeave || 4;
  const hol = thHolidaysFor(year), n0 = iso2n(year + "-01-01"), n1 = iso2n(year + "-12-31");
  const off = n => { const i = n2iso(n), w = dow(i); return w === 0 || w === 6 || hol.has(i); };
  const wkHol = n => { const i = n2iso(n), w = dow(i); return hol.has(i) && w !== 0 && w !== 6; };
  const runs = []; for (let n = n0; n <= n1; n++) if (off(n)) { const s = n; while (n + 1 <= n1 && off(n + 1)) n++; runs.push([s, n]); }
  const best = new Map();   // anchor|L → ช่วงที่หยุดยาวสุด
  for (let i = 0; i < runs.length; i++) {
    let L = 0;
    for (let j = i + 1; j < runs.length; j++) {
      L += runs[j][0] - runs[j - 1][1] - 1; if (L > maxLeave) break;
      const a = runs[i][0], b = runs[j][1]; let anchor = null; for (let n = a; n <= b; n++) if (wkHol(n)) { anchor = n; break; }
      if (anchor === null) continue;
      const k = anchor + "|" + L, cur = best.get(k);
      if (!cur || b - a > cur.b - cur.a) best.set(k, { anchor, a, b, L });
    }
  }
  const by = new Map(); best.forEach(w => { (by.get(w.anchor) || by.set(w.anchor, []).get(w.anchor)).push(w); });
  const out = [];
  Array.from(by.keys()).sort((x, y) => x - y).forEach(an => {
    const opts = by.get(an).sort((x, y) => x.L - y.L), keep = []; let top = 0;
    opts.forEach(w => { const total = w.b - w.a + 1; if (total > top && total >= 4) { top = total; const leave = []; for (let n = w.a; n <= w.b; n++) if (!off(n)) leave.push(n2iso(n)); keep.push({ a: n2iso(w.a), b: n2iso(w.b), L: w.L, total, leave }); } });
    if (keep.length) out.push({ name: hol.get(n2iso(an)), at: n2iso(an), opts: keep });
  });
  return out;
}
/* ---------- ลิงก์ค้นตั๋ว Skyscanner (เปิดหน้าเว็บให้ผู้ใช้กดเอง ไม่ดึงราคา ไม่ใช้ API/คีย์) ---------- */
const SKY_ORIG_KEY = "cd-skyorig";
const skyYmd = iso => iso.slice(2, 4) + iso.slice(5, 7) + iso.slice(8, 10);
function skyUrl(orig, dest, a, b, lang) {
  const o = String(orig || "").toLowerCase(), d = String(dest || "").toLowerCase();
  if (!/^[a-z]{3,4}$/.test(o) || !/^[a-z]{3,4}$/.test(d) || !/^\d{4}-\d\d-\d\d$/.test(a) || !/^\d{4}-\d\d-\d\d$/.test(b)) return "";
  return "https://www." + (lang === "en" ? "skyscanner.net" : "skyscanner.co.th") + "/transport/flights/" + o + "/" + d + "/" + skyYmd(a) + "/" + skyYmd(b) + "/";
}
/* สนามบินต้นทาง: ที่ผู้ใช้เลือกไว้ → สนามบินไทยในแผนทริป → BKK · ปลายทาง: สนามบินนอกไทยในแผน → ญี่ปุ่น (โตเกียวทุกสนามบิน) */
function skyThai() { return typeof AP_THAI !== "undefined" ? AP_THAI : ["BKK", "DMK"]; }
function skyTripAirports() { const out = []; try { (S.days || []).forEach(d => (d.points || []).forEach(p => { if (p.kind === "air" && p.code) out.push(p.code); })); } catch (e) { } return out; }
function skyOrig() {
  let v = ""; try { v = localStorage.getItem(SKY_ORIG_KEY) || ""; } catch (e) { }
  if (skyThai().includes(v)) return v;
  return skyTripAirports().find(c => skyThai().includes(c)) || "BKK";
}
/* ปลายทางให้เลือกเมื่อยังไม่มีทริป: รหัสเมือง/สนามบินที่ Skyscanner รับ */
const SKY_DESTS_JP = [["TYOA", "โตเกียว (ทุกสนามบิน)"], ["KIX", "โอซาก้า คันไซ"]];
const SKY_DESTS = [["PEK", "ปักกิ่ง"], ["PVG", "เซี่ยงไฮ้ ผู่ตง"], ["CAN", "กว่างโจว"], ["CTU", "เฉิงตู"], ["CKG", "ฉงชิ่ง"], ["XIY", "ซีอาน"], ["KMG", "คุนหมิง"], ["HGH", "หางโจว"], ["HKG", "ฮ่องกง"], ["TPE", "ไทเป"], ["ICN", "โซล อินชอน"]];
let skyDestPick = "";
function skyDestList() { const out = [], add = (c, n) => { if (c && !out.some(x => x[0] === c)) out.push([c, (typeof tl === "function" ? tl : x => x)(n || (typeof AIRPORTS !== "undefined" && AIRPORTS[c] ? AIRPORTS[c][2] : c))]); }; skyTripAirports().filter(c => !skyThai().includes(c)).forEach(c => add(c)); (holShown("jp") ? SKY_DESTS_JP : []).concat(SKY_DESTS).forEach(x => add(x[0], x[1])); return out; }
function skyDest() { return skyDestPick || skyTripAirports().find(c => !skyThai().includes(c)) || (holShown("jp") ? "TYOA" : "CTU"); }
const CAL_DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], CAL_MONTH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const CAL = { y: 0, m: 0, sel: null, day: null };
function calInit() { if (CAL.y) return; let a = ""; try { a = tripISO(0); } catch (e) { } const d = a ? parseISO(a) : new Date(); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); }
function skyLink(o) {
  if (o.a <= today0()) return "";
  const u = skyUrl(skyOrig(), skyDest(), o.a, o.b, typeof LANG !== "undefined" ? LANG : "th");
  return u ? `<a class="btn sg-sky" href="${esc(u)}" target="_blank" rel="noopener noreferrer">✈️ ดูตั๋วช่วงนี้ (Skyscanner)</a>` : "";
}
const today0 = () => n2iso(Math.floor(Date.now() / 864e5));
function skyOrigHTML(id) {
  const cur = skyOrig(), nm = c => (typeof AIRPORTS !== "undefined" && AIRPORTS[c] ? AIRPORTS[c][2] : c);
  return `<label class="sky-o"><span>ต้นทางดูตั๋ว</span><select class="fld" id="${id || "sky-o"}" aria-label="สนามบินต้นทางสำหรับดูตั๋ว">${skyThai().map(c => `<option value="${c}"${c === cur ? " selected" : ""}>${esc(nm(c))} (${c})</option>`).join("")}</select></label>`;
}
function calBoxHTML() {
  calInit();
  const y = CAL.y, m = CAL.m, first = new Date(Date.UTC(y, m, 1)), lead = first.getUTCDay(), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  let ta = "", tb = ""; try { ta = tripISO(0); tb = tripISO(S.days.length - 1); } catch (e) { }
  const today = n2iso(Math.floor(Date.now() / 864e5)), sel = CAL.sel, leaveSet = new Set(sel ? sel.leave : []);
  let cells = ""; for (let i = 0; i < lead; i++) cells += `<span class="cd e"></span>`;
  for (let d = 1; d <= dim; d++) {
    const iso = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0"), w = dow(iso), c = cnHolOn(iso);
    const cls = ["cd", (w === 0 || w === 6) ? "wk" : "", thHolOn(iso) ? "th" : "", c ? "cn" : "", CN_WORK.includes(iso) ? "cnw" : "", myHolOn(iso) ? "my" : "", ta && iso >= ta && iso <= tb ? "trip" : "", iso === today ? "today" : "", sel && iso >= sel.a && iso <= sel.b ? "win" : "", leaveSet.has(iso) ? "lv" : "", CAL.day === iso ? "pick" : ""].filter(Boolean).join(" ");
    cells += `<button class="${cls}" data-cd="${iso}" aria-label="${d} ${CAL_MONTH[m]}">${d}</button>`;
  }
  const info = CAL.day ? (() => { const i = CAL.day, parts = [], t = thHolOn(i), c = cnCrowd(i), my = myHolOn(i); if (t) parts.push("🇹🇭 " + t); if (c) parts.push(c.txt); if (my) parts.push("⭐ " + my); if (leaveSet.has(i)) parts.push("🟡 ควรลาวันนี้"); return `<div class="cal-info"><b>${esc(thaiDate(i))}</b> ${parts.length ? esc(parts.join(" · ")) : "ไม่มีวันหยุด"}</div>`; })() : "";
  const sg = leaveSuggestions(y);
  return `<div class="cal"><div class="cal-head"><button class="btn sm" data-cm="-1" aria-label="เดือนก่อน">‹</button><b>${CAL_MONTH[m]} ${y + 543}</b><button class="btn sm" data-cm="1" aria-label="เดือนถัดไป">›</button></div>
    <div class="cal-grid">${CAL_DOW.map((x, i) => `<span class="cw${i === 0 || i === 6 ? " wk" : ""}">${x}</span>`).join("")}${cells}</div>${info}
    <div class="cal-leg"><i class="th"></i>วันหยุดไทย <i class="cn"></i>วันหยุดจีน <i class="cnw"></i>จีนทำงานชดเชย <i class="my"></i>ของฉัน <i class="lv"></i>วันที่ควรลา <i class="trip"></i>ทริปนี้</div></div>
    <h3>💡 ลาน้อย หยุดยาว <span style="font-weight:400;font-size:15px;color:var(--muted)">ปี ${y + 543} (ราชการไทย)</span></h3>
    ${sg.length ? skyOrigHTML() : ""}${sg.length ? sg.map((s, si) => `<div class="sg-card"><div class="sg-h"><b>${esc(s.name)}</b> <span class="mut">${esc(thaiDate(s.at))}</span></div>${s.opts.map((o, oi) => `<button class="sg-opt${sel && sel.a === o.a && sel.b === o.b ? " on" : ""}" data-sg="${si}.${oi}"><span class="sg-l">ลา ${o.L} วัน</span><span class="sg-t">หยุด <b>${o.total}</b> วัน · ${esc(thaiDate(o.a))} – ${esc(thaiDate(o.b))}</span><span class="sg-d">ลาวันที่ ${esc(o.leave.map(i => +i.slice(8)).join(", "))}</span></button>${skyLink(o)}`).join("")}</div>`).join("") : `<p class="mut">ไม่พบช่วงที่ลาน้อยแล้วหยุดยาวในปีนี้</p>`}
    <p class="mut" style="font-size:15px;margin:6px 0 0">นับเสาร์-อาทิตย์และวันหยุดราชการ (รวมวันชดเชย) ลาไม่เกิน 4 วัน แตะตัวเลือกเพื่อดูบนปฏิทิน วันพุทธและวันชดเชยอาจต่างจากประกาศจริงเล็กน้อย</p>`;
}
function calBind() {
  const box = document.getElementById("cal-box"); if (!box) return;
  const redraw = () => { box.innerHTML = calBoxHTML(); calBind(); };
  box.querySelectorAll("[data-cm]").forEach(b => b.onclick = () => { CAL.m += +b.dataset.cm; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } CAL.sel = null; CAL.day = null; redraw(); });
  box.querySelectorAll("[data-cd]").forEach(b => b.onclick = () => { CAL.day = CAL.day === b.dataset.cd ? null : b.dataset.cd; redraw(); });
  const so = box.querySelector("#sky-o"); if (so) so.onchange = () => { try { localStorage.setItem(SKY_ORIG_KEY, so.value); } catch (e) { } redraw(); };
  box.querySelectorAll("[data-sg]").forEach(b => b.onclick = () => { const [si, oi] = b.dataset.sg.split(".").map(Number), o = leaveSuggestions(CAL.y)[si].opts[oi]; CAL.sel = CAL.sel && CAL.sel.a === o.a && CAL.sel.b === o.b ? null : o; if (CAL.sel) { const d = parseISO(o.a); CAL.m = d.getMonth(); CAL.y = d.getFullYear(); } redraw(); });
}
const myHols = () => (typeof ALL !== "undefined" && ALL && Array.isArray(ALL.myHol)) ? ALL.myHol : [];
function myHolOn(iso) { const m = myHols().find(h => h.date ? h.date === iso : h.md === iso.slice(5)); return m ? m.name : null; }

/* ประเทศของวันที่ di (ไม่พึ่ง members.js ที่โหลดทีหลัง app.js) */
const dayCountryOf = di => { const d = S.days[di]; return countryOfCity(d && d.city && CITIES[d.city] ? d.city : cityOf(activeTrip())); };
/* ประเทศที่ใช้ดูป้ายของวันที่ di (การ์ดวัน/แท็บ AI): ประเทศของวันนั้นเสมอ + ประเทศที่ผู้ใช้เลือก (เลือก/เทียบ) · ทริปจีนจึงมีป้ายจีนเสมอแม้เลือกญี่ปุ่นไว้ · ปฏิทินใช้ holView() ตรง ๆ ไม่เปลี่ยน */
const holViewForDay = di => { const c0 = dayCountryOf(di), c = HOLIDAYS[c0] ? c0 : "cn", m = holViewState().mode; if (m !== "one" && m !== "cmp") return [c]; const v = holView(); return v.includes(c) ? v : [c].concat(v); };
/* ป้ายวันหยุดของวันที่ n ของทริป (แสดงในหัวการ์ดวัน) */
function holidayDayHTML(di) {
  let iso; try { iso = tripISO(di); } catch (e) { return ""; }
  if (!iso) return "";
  const out = [], cs = crowdsOn(iso, [HOLIDAYS[dayCountryOf(di)] ? dayCountryOf(di) : "cn"]), th = thHolOn(iso), my = myHolOn(iso);   // auto = ประเทศของวันนั้น (จีนเหมือนเดิม)
  cs.forEach(c => out.push(`<div class="hol-chip c${c.lv}">${esc(c.txt)}</div>`));
  if (th) out.push(`<div class="hol-chip th">🇹🇭 ${esc(th)} (วันหยุดไทย)</div>`);
  if (my) out.push(`<div class="hol-chip my">⭐ ${esc(my)}</div>`);
  return out.length ? `<div class="hol-box">${out.join("")}</div>` : "";
}

/* แถบสั้นในหัววันของแผนรายวัน: เฉพาะวันที่คนแน่น/ช่วงเดินทางกลับ ของประเทศวันนั้น (รายละเอียดเต็มอยู่ในปฏิทิน) */
function holidayLineHTML(di) {
  let iso; try { iso = tripISO(di); } catch (e) { return ""; }
  const c = iso && HOLIDAYS[dayCountryOf(di)] ? crowdOf(dayCountryOf(di), iso) : null;
  return c && c.lv >= 1 ? `<div class="hol-chip c${c.lv} day-hol" role="note">${esc(c.txt)}</div>` : "";
}

/* ---------- แนะนำเมืองตามช่วงเวลา ---------- */
/* คะแนนรายเดือน ม.ค.–ธ.ค. (0 แย่ … 3 ดีที่สุด) จากภูมิอากาศทั่วไป ไม่ใช่การรับประกัน */
const CITY_SEASON = {
  chengdu: { s: [1, 1, 3, 3, 2, 1, 1, 1, 2, 3, 2, 2], n: "ฤดูใบไม้ผลิและใบไม้ร่วงอากาศดีที่สุด ร้อนชื้นช่วง มิ.ย.–ส.ค. ช่วงหนาวมีหมอก" },
  beijing: { s: [1, 1, 2, 3, 3, 1, 1, 1, 3, 3, 2, 1], n: "เม.ย.–พ.ค. และ ก.ย.–ต.ค. สวยสุด หนาวจัดแห้งช่วง ธ.ค.–ก.พ. ร้อนฝนตกช่วง ก.ค.–ส.ค." },
  shanghai: { s: [1, 1, 3, 3, 2, 1, 1, 1, 2, 3, 3, 2], n: "มี.ค.–เม.ย. และ ต.ค.–พ.ย. สบายสุด ฝนพรำ มิ.ย. ร้อนชื้นและมีพายุ ก.ค.–ก.ย." },
  harbin: { s: [3, 3, 1, 1, 1, 2, 2, 2, 2, 1, 1, 3], n: "ธ.ค.–ก.พ. เทศกาลน้ำแข็ง (หนาวจัด −20°C) ฤดูร้อนอากาศเย็นสบาย" },
  chongqing: { s: [1, 1, 3, 3, 2, 1, 0, 0, 2, 2, 3, 2], n: "มี.ค.–เม.ย. และ พ.ย. สบาย ร้อนจัดมาก ก.ค.–ส.ค. (40°C)" },
  guangzhou: { s: [2, 2, 2, 1, 1, 1, 0, 0, 2, 3, 3, 3], n: "ต.ค.–ธ.ค. อากาศดี แห้ง ไม่หนาว ฝนและร้อนชื้นช่วง เม.ย.–ก.ย." },
  shenzhen: { s: [2, 2, 2, 1, 1, 1, 0, 0, 2, 3, 3, 3], n: "ต.ค.–ธ.ค. อากาศดี ฤดูพายุไต้ฝุ่นช่วง ก.ค.–ก.ย." },
  xian: { s: [1, 1, 2, 3, 2, 1, 1, 1, 3, 3, 2, 1], n: "เม.ย. และ ก.ย.–ต.ค. อากาศดี หนาวแห้งช่วง ธ.ค.–ก.พ." },
  hangzhou: { s: [1, 1, 3, 3, 2, 1, 0, 0, 2, 3, 3, 1], n: "มี.ค.–เม.ย. (ซากุระ/ชา) และ ต.ค.–พ.ย. (ดอกหอมหมื่นลี้) ฝนพรำ มิ.ย. ร้อนชื้น ก.ค.–ส.ค." },
  /* ญี่ปุ่น (v100): คะแนนจากภูมิอากาศทั่วไป เป็นการประเมินของทีม ไม่ใช่สถิติ */
  tokyo: { s: [1, 1, 3, 3, 2, 1, 0, 0, 1, 3, 3, 2], n: "มี.ค.–เม.ย. (ซากุระ) และ ต.ค.–พ.ย. (ใบไม้เปลี่ยนสี) สบายสุด ฤดูฝน มิ.ย. ร้อนชื้นมากช่วง ก.ค.–ส.ค. มีพายุไต้ฝุ่นช่วง ส.ค.–ก.ย." },
  sendai: { s: [1, 1, 2, 3, 3, 2, 1, 1, 2, 3, 3, 1], n: "เม.ย.–พ.ค. และ ก.ย.–พ.ย. อากาศดี ใบไม้เปลี่ยนสีช่วง ต.ค.–พ.ย. หนาวและมีหิมะช่วง ธ.ค.–ก.พ. หน้าร้อนเย็นกว่าโตเกียว" }
};
const seasonCountry = k => typeof countryOfCity === "function" ? countryOfCity(k) : "cn";
/* c = ประเทศ (ไม่ใส่ = จีน ผลเหมือนเดิมทุกอย่าง) · nodata = จำนวนวันที่ไม่มีข้อมูลวันหยุดของประเทศนั้น */
function recommendCities(a, b, cc) {
  cc = cc || "cn";
  const n0 = iso2n(a), n1 = Math.max(n0, iso2n(b)), days = n1 - n0 + 1;
  let nodata = 0; if (cc !== "cn") for (let n = n0; n <= n1; n++) if (!holCovered(cc, n2iso(n))) nodata++;
  return Object.keys(CITY_SEASON).filter(k => seasonCountry(k) === cc).map(k => {
    let sum = 0, crowd = 0, hol = 0;
    for (let n = n0; n <= n1; n++) { const iso = n2iso(n), c = crowdOf(cc, iso); sum += CITY_SEASON[k].s[+iso.slice(5, 7) - 1]; if (c && c.lv >= 2) crowd++; if (c && c.kind === "hol") hol++; }
    const score = sum / days - crowd / days * 1.2;
    return { k, score, crowd, hol, nodata, avg: sum / days, name: (CITIES[k] || {}).th || k, note: CITY_SEASON[k].n };
  }).sort((x, y) => y.score - x.score);
}
const recCountries = () => Object.keys(HOLIDAYS).filter(holShown).filter(c => Object.keys(CITY_SEASON).some(k => seasonCountry(k) === c));
function recommendDialog() {
  const a0 = typeof tripISO === "function" ? tripISO(0) : "2027-01-01", b0 = typeof tripISO === "function" ? tripISO(S.days.length - 1) : a0;
  const rcs = recCountries(), tc = typeof tripCountry === "function" ? tripCountry() : "cn"; let rcc = rcs.includes(tc) ? tc : "cn";
  dlg(`<h3 style="margin-top:0">🧭 ไปช่วงไหน ควรไปเมืองไหน</h3>
    ${rcs.length > 1 ? `<label class="lbl" for="rc-c">ประเทศ</label><select class="fld" id="rc-c" style="margin-bottom:8px">${rcs.map(c => `<option value="${c}" ${c === rcc ? "selected" : ""}>${HOLIDAYS[c].flag} ${esc(HOLIDAYS[c].th)}</option>`).join("")}</select>` : ""}
    <div class="row2"><div><label class="lbl" for="rc-a">วันไป</label>${dateInputHTML("rc-a", a0, "วันไป")}</div><div><label class="lbl" for="rc-b">วันกลับ</label>${dateInputHTML("rc-b", b0, "วันกลับ")}</div></div>
    <div id="rc-out"></div>
    <p class="mut" id="rc-note" style="font-size:15px;margin:10px 0">คะแนนจากภูมิอากาศทั่วไปและวันหยุด${esc(HOLIDAYS[rcc].th)}ที่ประกาศแล้ว เป็นแนวทางเท่านั้น ตรวจพยากรณ์อากาศจริงก่อนไปอีกครั้ง</p>
    <div class="acts"><button class="btn" id="rc-x">ปิด</button></div>`);
  const draw = () => {
    const a = dmyToISO($("#rc-a").value), b = dmyToISO($("#rc-b").value); if (!a || !b) return;
    const L = recommendCities(a, b, rcc), top = L[0].score, H = HOLIDAYS[rcc]; $("#rc-note").textContent = "คะแนนจากภูมิอากาศทั่วไปและวันหยุด" + H.th + "ที่ประกาศแล้ว เป็นแนวทางเท่านั้น ตรวจพยากรณ์อากาศจริงก่อนไปอีกครั้ง";
    $("#rc-out").innerHTML = L.map((c, i) => `<div class="rc-row${i === 0 ? " best" : ""}"><div><b>${i === 0 ? "👍 " : ""}${esc(c.name)}</b>${c.hol ? `<span class="hol-chip c3" style="display:inline-block;margin-left:6px">มีวันหยุด${esc(H.th)} ${c.hol} วัน</span>` : c.crowd ? `<span class="hol-chip c2" style="display:inline-block;margin-left:6px">คนเยอะ ${c.crowd} วัน</span>` : ""}</div><div class="mut" style="font-size:15px">${esc(c.note)}</div><div class="rc-bar"><i style="width:${Math.max(6, Math.round(Math.max(0, c.score) / 3 * 100))}%"></i></div></div>`).join("") + (L[0].nodata ? `<p class="mut" style="font-size:15px;margin:8px 0 0">ช่วงนี้ ${L[0].nodata} วันไม่มีข้อมูลวันหยุด${esc(H.th)} (${esc(H.noData)}) คะแนนส่วนนั้นใช้ภูมิอากาศอย่างเดียว</p>` : "");
  };
  if ($("#rc-c")) $("#rc-c").onchange = e => { rcc = e.target.value; draw(); };
  $("#rc-a").oninput = $("#rc-b").oninput = draw; draw();
  $("#rc-x").onclick = () => $("#dlg").close();
}

/* ---------- การ์ดปฏิทินวันหยุด (แท็บกระเป๋า) ---------- */
function holidayCardHTML() {
  let a = "", b = ""; try { a = tripISO(0); b = tripISO(S.days.length - 1); } catch (e) { }
  const hits = [];
  if (a) for (let n = iso2n(a); n <= iso2n(b); n++) { const iso = n2iso(n), cs = crowdsOn(iso), th = thHolOn(iso), my = myHolOn(iso); if (cs.length || th || my) hits.push({ iso, cs, th, my }); }
  const today = n2iso(Math.floor(Date.now() / 864e5)), from = a && a > today ? a : today;
  const upTh = []; for (let n = iso2n(from), k = 0; k < 800 && upTh.length < 14; n++, k++) { const iso = n2iso(n), t = thHolOn(iso); if (t && !(upTh.length && upTh[upTh.length - 1].t === t && iso2n(iso) - iso2n(upTh[upTh.length - 1].iso) < 3)) upTh.push({ iso, t }); }
  const mine = myHols(), wd = iso => ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][dow(iso)];
  return `<div class="card"><div class="panel">
    <h3 style="margin-top:0">🇹🇭 วันหยุดไทยที่จะมาถึง</h3>
    ${upTh.map(h => `<div class="hol-row"><b>${esc(thaiDate(h.iso))} <span class="mut" style="font-weight:400">${wd(h.iso)}</span></b><div>${esc(h.t)}</div></div>`).join("")}
    <p class="mut" style="font-size:15px;margin:6px 0 0">วันพุทธและวันชดเชยอาจต่างจากนี้เล็กน้อย ตรวจกับประกาศ ครม. อีกครั้ง</p>
    <h3>⭐ วันหยุดประจำปีของฉัน</h3>
    ${mine.length ? mine.map((h, i) => `<div class="hol-row"><b>${esc(h.date ? thaiDate(h.date) : thaiDate("2027-" + h.md))}${h.date ? "" : " (ทุกปี)"}</b><div>${esc(h.name)} <button class="btn sm ghost" data-hdel="${i}" aria-label="ลบ">✕</button></div></div>`).join("") : `<p class="mut" style="margin:0 0 8px">เพิ่มวันสำคัญของคุณ เช่น วันเกิด วันครบรอบ วันลาพักร้อนประจำปี</p>`}
    <div class="row2" style="margin-top:8px">${dateInputHTML("mh-d", "", "วันที่")}<input class="fld" id="mh-n" maxlength="40" placeholder="ชื่อวัน เช่น วันเกิดแม่"></div>
    <label class="chk" style="border:0;min-height:0;padding:2px 0 8px"><input type="checkbox" id="mh-y" checked><span>ซ้ำทุกปี</span></label>
    <button class="btn" id="mh-add">+ เพิ่มวันหยุดของฉัน</button>
    <h3>ในทริปนี้${a ? ` <span style="font-weight:400;font-size:15px;color:var(--muted)">${esc(thaiDate(a))} – ${esc(thaiDate(b))}</span>` : ""}</h3>
    ${hits.length ? hits.map(h => `<div class="hol-row"><b>${esc(thaiDate(h.iso))}</b><div>${h.th ? `<div class="hol-chip th">🇹🇭 ${esc(h.th)}</div>` : ""}${h.my ? `<div class="hol-chip my">⭐ ${esc(h.my)}</div>` : ""}${h.cs.map(c => `<div class="hol-chip c${c.lv}">👥 ${esc(c.txt)}</div>`).join("")}</div></div>`).join("") : `<p class="mut" style="margin:0 0 6px">ไม่มีวันหยุดไทย วันสำคัญของคุณ หรือวันที่${esc(holView().map(c => HOLIDAYS[c].th).join("/"))}คนเยอะในช่วงทริปนี้</p>`}
    ${holView().filter(c => a && HOLIDAYS[c].cover && !(holCovered(c, a) && holCovered(c, b))).map(c => `<p class="mut" style="font-size:15px;margin:0 0 6px">ช่วงทริปมีวันที่ไม่มีข้อมูลวันหยุด${esc(HOLIDAYS[c].th)} (${esc(HOLIDAYS[c].noData)})</p>`).join("")}
    <div class="acts" style="margin-top:10px"><button class="btn" id="hol-rec">🧭 ไปช่วงไหน ควรไปเมืองไหน</button></div>
    ${holView().map(c => holCountrySectionHTML(c, from)).join("")}
    </div></div>`;
}
/* หัวข้อ "เทียบความหนาแน่น" ของประเทศ c (จีน: ข้อความเดิม) */
function holCountrySectionHTML(c, from) {
  const H = HOLIDAYS[c], list = H.hols.map(h => Object.assign({ off: !!H.peaks.length }, h)).concat(H.peaks.map(h => Object.assign({ pk: true }, h))).filter(h => h.b >= from).sort((x, y) => x.a < y.a ? -1 : x.a > y.a ? 1 : 0);
  const head = `<h3>👥 เทียบความหนาแน่น: วันหยุด${esc(H.th)}${H.srcNote ? ` <span style="font-weight:400;font-size:15px;color:var(--muted)">${esc(H.srcNote)}</span>` : ""}</h3>
    <p class="mut" style="font-size:15px;margin:0 0 6px">ไว้เทียบว่าวันที่ไปจะเจอ${esc(H.people)}เที่ยวเยอะไหม ไม่ใช่วันหยุดของเรา</p>`;
  if (!H.hols.length) return head + `<p class="mut" style="margin:0 0 8px">ยังไม่มีข้อมูลวันหยุด${esc(H.th)}ในแอป (กำลังรวบรวมจากแหล่งทางการ)</p>`;
  const tag = h => h.pk ? ` <span class="mut" style="font-weight:400">(ช่วงคนแน่น ไม่ใช่วันหยุดราชการ)</span>` : h.off ? ` <span class="mut" style="font-weight:400">(วันหยุดราชการ)</span>` : "";
  return head + (H.noData ? `<p class="mut" style="font-size:15px;margin:0 0 6px">${esc(H.noData)} ปีอื่นยังไม่มีข้อมูล</p>` : "") + (list.length ? list.map(h => `<div class="hol-row"><b>${esc(thaiDate(h.a))}${h.a !== h.b ? " – " + esc(thaiDate(h.b)) : ""}</b><div>${esc(h.n)}${tag(h)}<div class="hol-chip c${h.lv}">${esc(H.lv[h.lv])}</div></div></div>`).join("") + (H.work.length ? `<p class="mut" style="font-size:15px;margin:6px 0 0">วันเสาร์-อาทิตย์ที่${esc(H.people)}ต้องไปทำงานชดเชย (ที่เที่ยวโล่งกว่า): ${H.work.filter(d => d >= from).map(thaiDate).join(", ") || "-"}${H.nextYear ? "<br>" + esc(H.nextYear) : ""}</p>` : "") : `<p class="mut" style="margin:0">ไม่มีวันหยุด${esc(H.th)}ที่ประกาศไว้หลังจากนี้</p>`);
}
function bindHolidayCard() {
  const g = id => document.getElementById(id);
  if (g("hol-rec")) g("hol-rec").onclick = recommendDialog;
  if (g("mh-add")) g("mh-add").onclick = () => {
    const d = dmyToISO(g("mh-d").value), n = g("mh-n").value.trim(); if (!d || !n) return toast("ใส่วันที่ (วว/ดด/ปปปป) และชื่อ");
    ALL.myHol = myHols(); ALL.myHol.push(g("mh-y").checked ? { md: d.slice(5), name: n } : { date: d, name: n });
    save(); renderCal(); if (typeof renderDays === "function") try { renderDays(); } catch (e) { }
  };
  document.querySelectorAll("[data-hdel]").forEach(b => b.onclick = () => { ALL.myHol = myHols(); ALL.myHol.splice(+b.dataset.hdel, 1); save(); renderCal(); });
}
