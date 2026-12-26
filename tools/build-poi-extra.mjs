// สร้าง poi-extra.js จาก data/places-cn.json (Wikidata) + data/osm-extra.json (OpenStreetMap)
// ใส่เฉพาะที่อยู่ในกรอบเมืองของแอป ไม่ซ้ำกับ poi.js / ที่เที่ยวคัดมือ และไม่ถูกระบุว่าเลิกใช้
// ใช้: node tools/build-poi-extra.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import vm from "node:vm";
const read = f => readFileSync(f, "utf8"), json = f => JSON.parse(read(f));
const CITIES = new Function("window", "localStorage", read("cities.js").split("function cityAt")[0] + ";return CITIES")({}, { getItem: () => null });
const POI = new Function(read("poi.js") + ";return POI")();
const wd = json("data/places-cn.json").places;
const wdJp = existsSync("data/places-jp.json") ? json("data/places-jp.json").places : [];
const dead = existsSync("data/defunct.json") ? json("data/defunct.json").defunct : {};
const deadJp = existsSync("data/defunct-jp.json") ? json("data/defunct-jp.json").defunct : {};
const osm = existsSync("data/osm-extra.json") ? json("data/osm-extra.json").cities : {};

const norm = s => String(s || "").replace(/[\s·・()（）\-—]/g, "").replace(/(风景名胜区|风景区|景区|旅游区)$/, "");
const meters = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110540);
const inBox = (w, b) => w[0] >= b[0] && w[0] <= b[2] && w[1] >= b[1] && w[1] <= b[3];
const CJK = /[\u3400-\u9fff]/;
const normEn = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const coreEn = s => normEn(String(s || "").replace(/\([^)]*\)/g, "").replace(/\b(temple|shrine|park|ruins?|museum|palace|garden|tower|building|hall|castle)\b/gi, ""));
const isAdmin = z => /(市|县|省|自治区|自治州)$/.test(z) || (/区$/.test(z) && !/(景区|园区|护区|社区|旅游区|街区|度假区)$/.test(z));
const isAdminJp = z => /(都|府|県|市|区|丁目|北海道)$/.test(z) || (/(町|村)$/.test(z) && !/(映画村|国際村|民俗村|観光村|テーマ村|歴史村|ふるさと村|スポーツ村|自然村|童話村|動物村|牧場村|温泉村)$/.test(z));
const DISNEY = [121.665, 31.144];
// ไม่ใช่จุดที่ไปเที่ยวได้: เขตปกครอง/เขตอุตสาหกรรม, ชื่อรวมหลายแห่ง, ที่ทำการรัฐ
const NOT_A_PLACE = /(工业园区|开发区|高新区)$|^(苏州园林|中南海)$/;
const coarse = w => w.every(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6);   // พิกัดหยาบระดับกิโลเมตร
// ใช้เทียบซ้ำเท่านั้น: ตัดชื่อเมืองนำหน้า (成都武侯祠 = 武侯祠)
const bare = z => z.replace(/^(北京|上海|成都|重庆|广州|深圳|西安|杭州|哈尔滨|昆明|丽江|张家界|苏州)市?(?=.{2})/, "");

const curated = new Set();
for (const f of readdirSync(".").filter(f => /^(spots.*|suggest|japan)\.js$/.test(f)))
  for (const m of read(f).matchAll(/(?:\bzh|\bz)\s*:\s*["']([^"']+)["']/g)) curated.add(norm(m[1]));

// โหลด SUGGEST จริงผ่าน vm เพื่อให้เทียบชื่ออังกฤษและพิกัดซ้ำของเมืองญี่ปุ่นได้แม่นยำ
const sCtx = { window: {} };
vm.createContext(sCtx);
vm.runInContext(read("suggest.js") + "\n" + read("spots.js") + "\n" + read("japan.js") + "\n" + read("spots-more.js") + "\n;this.SUGGEST = SUGGEST;", sCtx);
const curatedByCity = {};
const curatedEn = new Map();
for (const [city, list] of Object.entries(sCtx.SUGGEST || {})) {
  curatedByCity[city] = list.map(s => ({
    zh: s.zh, en: s.en || "", tag: s.tag || "",
    w: Array.isArray(s.w) ? s.w : null
  }));
  for (const s of list) {
    if (s.en) {
      const k = city + "|" + normEn(s.en);
      if (normEn(s.en).length >= 3) curatedEn.set(k, s);
    }
  }
}

// รายชื่อที่คัดมือทั้งหมดตอนแอปรันจริง (SUGGEST หลัง loadAllCn) · บางไฟล์ประกอบข้อมูลตอนรัน จึงอ่านจากข้อความในไฟล์อย่างเดียวไม่ครบ
if (existsSync("data/curated-zh.json")) for (const z of json("data/curated-zh.json")) curated.add(norm(z));

const KIND = { museum: "museum", buddhist_temple: "temple", monastery: "temple", shrine: "temple", park: "park", garden: "park", national_park: "park", nature_reserve: "park",
  historic_site: "historic", archaeology: "historic", castle: "historic", palace: "historic", monument: "historic", zoo: "zoo", aquarium: "aquarium", theme_park: "theme_park",
  tower: "viewpoint", mountain: "viewpoint", waterfall: "attraction", lake: "attraction", hot_spring: "attraction", ski_resort: "attraction", square: "attraction" };
const score = n => n >= 20 ? 8 : n >= 8 ? 7 : n >= 3 ? 6 : n >= 1 ? 4 : 3;

function osmKind(t) {
  if (["museum", "zoo", "theme_park", "aquarium", "gallery", "viewpoint"].includes(t.tourism)) return t.tourism;
  if (t.historic) return /^(boundary_stone|milestone|plaque|wayside_cross|yes_no)$/.test(t.historic) ? null : "historic";
  if (t.tourism === "attraction") return "attraction";
  if (t.leisure === "park") return "park";
  if (t.amenity === "place_of_worship") return { buddhist: "temple", taoist: "taoist", muslim: "mosque", christian: "church", confucian: "confucian" }[t.religion] || "worship";
  if (t.shop === "mall") return "mall";
  if (t.amenity === "marketplace") return "market";
  if (t.highway === "pedestrian") return "street";
  return null;
}

const jpAudit = { defunct: [], admin: [], dupEn: [], dupNear: [], keptNear: [] };
const KIND_TAG = { museum: "see", gallery: "see", viewpoint: "see", zoo: "see", theme_park: "see", aquarium: "see",
  temple: "see", taoist: "see", church: "see", mosque: "see", confucian: "see", worship: "see", park: "see", historic: "see", attraction: "see",
  mall: "shop", market: "shop", street: "shop" };
const curatedBare = new Set([...curated].map(bare));
const extra = {}, thFill = {}, stat = {};
for (const [city, c] of Object.entries(CITIES)) {
  const cc = String(c.country || "CN").toUpperCase();
  const isJp = cc === "JP";
  if (!isJp && cc !== "CN") continue;
  const have = (POI[city] || []).map(r => ({ w: [r[0], r[1]], z: norm(r[2]), th: r[4] }));
  const rows = [], st = stat[city] = { wikidata: 0, osm: 0, dup: 0, filtered: 0, thFilled: 0 };
  const bOf = isJp ? (x => x) : bare;
  const dupOf = (w, z) => have.find(h => { const d = meters(w, h.w), a = bOf(h.z), b = bOf(z); return (a === b && d < 3000) || (d < 500 && Math.min(a.length, b.length) >= 3 && (a.includes(b) || b.includes(a))); });
  const add = (w, zh, en, th, kind, sc, src, py) => {
    const z = norm(zh);
    if (!z) { st.filtered++; return; }
    const d = dupOf(w, z);
    if (d) {
      st.dup++;
      if (!isJp && th && !d.th && bare(d.z) === bare(z)) { (thFill[city] ||= {})[d.z] = th; d.th = th; st.thFilled++; }
      return;
    }
    if (curated.has(z) || (!isJp && curatedBare.has(bare(z)))) { st.dup++; return; }
    if (isJp) {
      const enKey = normEn(en);
      if (enKey.length >= 3 && curatedEn.has(city + "|" + enKey)) {
        const s = curatedEn.get(city + "|" + enKey);
        jpAudit.dupEn.push(`${city}: ${zh} (${en}) == curated ${s.zh} (${s.en})`);
        st.dup++; return;
      }
      const pCore = coreEn(en), pTag = KIND_TAG[kind] || "see";
      const nearMatches = (curatedByCity[city] || []).filter(s => s.w && meters(w, s.w) < 120);
      let dropped = false;
      for (const s of nearMatches) {
        const dist = Math.round(meters(w, s.w));
        const sCore = coreEn(s.en), sJa = norm(s.zh), pJa = norm(zh);
        const jaOverlap = (sJa.includes("ハルカス") && pJa.includes("ハルカス")) || (pJa.length >= 3 && sJa.includes(pJa)) || (sJa.length >= 3 && pJa.includes(sJa));
        const enOverlap = pCore.length >= 4 && sCore.length >= 4 && (sCore.includes(pCore) || pCore.includes(sCore));
        const enFullOverlap = normEn(en).length >= 5 && normEn(s.en).length >= 5 && (normEn(s.en).includes(normEn(en)) || normEn(en).includes(normEn(s.en)));
        // Drop if: exact same coord (<15m) & same tag, OR <80m & same-entity overlap (en core/full or ja)
        if ((dist < 15 && s.tag === pTag) || (dist < 80 && (enOverlap || enFullOverlap || jaOverlap))) {
          jpAudit.dupNear.push(`${city} ${dist}m DROP: ${zh} (${en || ""}) [${kind}] <-> ${s.zh} (${s.en || ""}) [${s.tag}]`);
          st.dup++; dropped = true; break;
        }
        jpAudit.keptNear.push(`${city} ${dist}m KEEP: ${zh} (${en || ""}) [${kind}] <-> ${s.zh} (${s.en || ""}) [${s.tag}]`);
      }
      if (dropped) return;
    }
    have.push({ w, z, th });
    rows.push([w[0], w[1], zh, en || "", th || "", kind, sc].concat(!en && py ? [py] : []));
    st[src]++;
  };
  if (isJp) {
    for (const p of wdJp) {
      if (!inBox(p.w, c.bbox)) continue;
      const localName = p.ja || p.en;
      if ((p.n || 0) < 2 || coarse(p.w) || !localName) { st.filtered++; continue; }
      if (deadJp[p.wd] || dead[p.wd]) {
        jpAudit.defunct.push(`${city}: ${p.wd} ${localName} (${deadJp[p.wd] || dead[p.wd]})`);
        st.filtered++; continue;
      }
      if (isAdminJp(localName)) {
        jpAudit.admin.push(`${city}: ${p.wd} ${localName} [${p.kind}]`);
        st.filtered++; continue;
      }
      add(p.w, localName, p.en, p.th, KIND[p.kind] || "attraction", score(p.n), "wikidata", undefined);
    }
  } else {
    for (const p of wd) {
      if (!inBox(p.w, c.bbox)) continue;
      if (!p.zh || !CJK.test(p.zh) || dead[p.wd] || isAdmin(p.zh) || NOT_A_PLACE.test(p.zh) || coarse(p.w) || (city === "shanghai" && p.kind === "attraction" && meters(p.w, DISNEY) < 1200 && !/(乐园|度假区)/.test(p.zh))) { st.filtered++; continue; }
      add(p.w, p.zh, p.en, p.th, KIND[p.kind] || "attraction", score(p.n), "wikidata", p.py);
    }
    for (const e of osm[city] || []) {
      const t = e.tags, zh = t["name:zh"] || t.name, kind = osmKind(t);
      if (!kind || !zh || !CJK.test(zh) || NOT_A_PLACE.test(zh) || !inBox(e.w, c.bbox)) { st.filtered++; continue; }
      add(e.w, zh.split(/[;；/]/)[0].trim(), t["name:en"], t["name:th"], kind, t.wikidata || t.wikipedia ? 6 : 3, "osm", e.py);
    }
  }
  if (rows.length) extra[city] = rows.sort((a, b) => b[6] - a[6]);
}

// ชื่อไทยเติมให้รายการเดิมใน poi.js: เทียบชื่อจีนหลังตัดอักขระคั่น
const out = `/* สร้างโดย tools/build-poi-extra.mjs · ห้ามแก้มือ
   ที่เที่ยวเพิ่มจาก Wikidata (CC0) และ OpenStreetMap (© ผู้ร่วมพัฒนา OpenStreetMap, ODbL) · รูปแถวเดียวกับ poi.js */
(() => {
  const EXTRA = ${JSON.stringify(extra)};
  const TH = ${JSON.stringify(thFill)};
  const norm = ${norm.toString()};
  for (const [c, th] of Object.entries(TH)) (POI[c] || []).forEach(r => { if (!r[4] && th[norm(r[2])]) r[4] = th[norm(r[2])]; });
  for (const [c, rows] of Object.entries(EXTRA)) POI[c] = (POI[c] || []).concat(rows);
})();
`;
writeFileSync("poi-extra.js", out);
console.table(stat);
console.log("เพิ่มรวม", Object.values(extra).reduce((a, l) => a + l.length, 0), "แห่ง · เติมชื่อไทย", Object.values(stat).reduce((a, s) => a + s.thFilled, 0), "·", Buffer.byteLength(out), "bytes");
console.log(`\nJP defunct dropped (${jpAudit.defunct.length}):`, jpAudit.defunct.slice(0, 20).join(" | "));
console.log(`JP admin dropped (${jpAudit.admin.length}):`, jpAudit.admin.join(" | "));
console.log(`JP dupEn dropped (${jpAudit.dupEn.length}):`, jpAudit.dupEn.join(" | "));
console.log(`JP dupNear dropped (${jpAudit.dupNear.length}):`);
for (const x of jpAudit.dupNear) console.log("  " + x);
console.log(`JP <120m kept (${jpAudit.keptNear.length}):`);
for (const x of jpAudit.keptNear) console.log("  " + x);
