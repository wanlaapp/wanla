/* ===== หน้าสมาชิก "✨ AI & สมาชิก" (แถบหมวดในแท็บทริป) =====
   ฟีเจอร์ที่ต้องต่อบริการภายนอก (AI ของ Anthropic, API ของ Amap) ยังไม่เชื่อมจริง: กดแล้วบอกว่ากำลังเตรียม
   ส่วนที่ทำได้ในเครื่องโดยไม่ต้องใช้ AI/API ใช้ได้จริงแล้ว: เวลาพระอาทิตย์ขึ้น-ตก/แสงสวย, หาชื่อสถานที่จากข้อความรีวิวที่วาง, ระยะทางและเวลาโดยประมาณ */

/* พระอาทิตย์ขึ้น-ตก (สูตรประมาณของ NOAA) คืนค่าเป็นนาทีตามเวลาท้องถิ่นของประเทศ (tz = ชั่วโมงจาก UTC เช่น จีน 8 ญี่ปุ่น 9 ไม่ใส่ = 8) */
function sunTimes(iso, lng, lat, tz) {
  const [y, m, d] = iso.split("-").map(Number), N = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 864e5);
  const gm = 2 * Math.PI / 365 * (N - 1);
  const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(gm) - 0.032077 * Math.sin(gm) - 0.014615 * Math.cos(2 * gm) - 0.040849 * Math.sin(2 * gm));
  const de = 0.006918 - 0.399912 * Math.cos(gm) + 0.070257 * Math.sin(gm) - 0.006758 * Math.cos(2 * gm) + 0.000907 * Math.sin(2 * gm) - 0.002697 * Math.cos(3 * gm) + 0.00148 * Math.sin(3 * gm);
  const la = lat * Math.PI / 180, c = (Math.cos(90.833 * Math.PI / 180) / (Math.cos(la) * Math.cos(de))) - Math.tan(la) * Math.tan(de);
  if (c < -1 || c > 1) return null;
  const ha = Math.acos(c) * 180 / Math.PI, utc = mins => mins + (tz || 8) * 60;
  return { rise: utc(720 - 4 * (lng + ha) - eq), set: utc(720 - 4 * (lng - ha) - eq) };
}
const mm2 = n => { n = Math.round(n); return String(Math.floor(n / 60) % 24).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); };
const dayCity = di => { const d = S.days[di]; return d && d.city && CITIES[d.city] ? d.city : cityOf(activeTrip()); };

const AI_PREFS = [["photo", "📸 เน้นถ่ายรูปสวย"], ["crowd", "👥 เลี่ยงคนเยอะ"], ["walk", "🚶 เดินน้อย"], ["food", "🍜 เน้นของกิน"], ["kids", "🧒 มีเด็ก/ผู้สูงอายุ"]];
const FILL_STYLES = [["food", "🍜 กิน"], ["cafe", "☕ คาเฟ่"], ["photo", "📸 ถ่ายรูป"], ["nature", "🌿 ธรรมชาติ"], ["culture", "🏯 วัฒนธรรม"], ["shop", "🛍️ ช้อป"], ["daytrip", "🚌 ทริปนอกเมือง"], ["thai", "🇹🇭 ฮิตในหมู่คนไทย"]];
let AI_PREF_RESET = false;   // true = ค่าสไตล์ที่บันทึกไว้เสียและถูกรีเซ็ต: aiFillStart ต้องแจ้งผู้ใช้
let AI_FILL = { city: "", from: null, to: null };   // ตัวเลือกเติมทริป (ไม่เก็บถาวร)
let AI_UNDO = null;   // แผนก่อนให้ AI จัด (กดย้อนกลับได้จนกว่าจะปิดแอป)
function aiPrefs() { ALL.aiPrefs = ALL.aiPrefs || { pace: "normal", tags: ["photo"] }; if (!Array.isArray(ALL.aiPrefs.fillStyles)) { if (ALL.aiPrefs.fillStyles !== undefined) AI_PREF_RESET = true; ALL.aiPrefs.fillStyles = ["food", "photo"]; } return ALL.aiPrefs; }   // undefined = ผู้ใช้เก่ายังไม่เคยเลือก (ค่าเริ่มต้น) · ค่าเสีย = รีเซ็ตแล้วต้องแจ้ง (AI_PREF_RESET)
function soonDialog(title, body) {
  dlg(`<h3 style="margin-top:0">${title}</h3><div class="pw-lock" style="margin-bottom:10px">⏳ กำลังเตรียมเปิดใช้</div><p style="margin:0 0 10px;line-height:1.6">${body}</p><div class="acts"><button class="btn" id="sn-x">เข้าใจแล้ว</button></div>`);
  document.getElementById("sn-x").onclick = () => document.getElementById("dlg").close();
}

function renderAI() {
  const el = document.getElementById("v-ai"); if (!el) return;
  const NV = navName(tripCountry()), JPM = tripCountry() === "jp";   // v115: ทริปญี่ปุ่นไม่ขึ้นคำของจีน (Amap / 小红书)
  const p = aiPrefs(), days = S.days.map((d, di) => {
    let iso = ""; try { iso = tripISO(di); } catch (e) { }
    const ci = CITIES[dayCity(di)], st = iso && ci ? sunTimes(iso, ci.center[0], ci.center[1], COUNTRIES[ci.country].utc) : null, cr = iso ? crowdsOn(iso, holViewForDay(di)).sort((x, y) => y.lv - x.lv)[0] || null : null;
    return `<div class="ai-day"><b>DAY ${esc(d.no)}</b> <span class="mut">${esc(iso ? thaiDate(iso) : "")} · ${esc(ci ? ci.th : "เมืองอื่น")}</span>
      <div class="ai-line">${st ? `🌅 ขึ้น ${mm2(st.rise)} · แสงเช้าสวย ${mm2(st.rise)}–${mm2(st.rise + 60)} · 🌇 แสงเย็น ${mm2(st.set - 60)}–${mm2(st.set)} · ตก ${mm2(st.set)}` : "ไม่มีข้อมูลเวลาแสงของเมืองนี้"}</div>
      <div class="ai-line">${typeof wxIcon === "function" && wxIcon(di) ? "อากาศ " + wxIcon(di) + " · " : ""}${d.points.length} จุด${cr ? ` · <span class="hol-chip c${cr.lv}" style="display:inline-block;padding:1px 8px">👥 ${esc(cr.txt.replace(/^🇨🇳 /, ""))}</span>` : ""}</div></div>`;
  }).join("");
  el.innerHTML = `<div class="page-h" style="padding-top:4px"><h1 style="font-size:22px">✨ AI & สมาชิก</h1><p class="mut">ไม่มีค่าใช้จ่ายเพิ่ม · ส่วนที่มี ⏳ กำลังเตรียมเปิดใช้</p></div>
  <div class="card"><div class="panel">
    <h3 style="margin-top:0">🤖 AI จัดเวลาและเส้นทาง</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">จัดลำดับสถานที่ของแต่ละวันให้เดินทางน้อยที่สุด วางร้านอาหารให้ตรงมื้อกลางวัน/เย็น เคารพเวลานัด บอกช่วงแสงเย็นสวยและวันคนเยอะ ดูแผนก่อนแล้วค่อยกดใช้ · คำนวณในเครื่อง ใช้ได้ทันทีแม้ไม่มีเน็ต</p>
    <label class="flab">สไตล์ทริปของคุณ</label>
    <div class="ai-tags">${AI_PREFS.map(([k, l]) => `<button class="${p.tags.includes(k) ? "on" : ""}" data-aitag="${k}">${l}</button>`).join("")}</div>
    <label class="flab">จังหวะ</label><div class="ai-tags">${[["slow", "สบายๆ"], ["normal", "ปกติ"], ["fast", "แน่นๆ"]].map(([k, l]) => `<button class="${p.pace === k ? "on" : ""}" data-aipace="${k}">${l}</button>`).join("")}</div>
    <div class="acts" style="margin-top:10px;flex-wrap:wrap"><button class="btn primary" id="ai-plan" style="--c:var(--accent)">🤖 จัดแผนทริปนี้อัตโนมัติ</button>${AI_UNDO ? `<button class="btn" id="ai-undo">↩ ย้อนเป็นแผนเดิม</button>` : ""}</div>
    <h3>✅ ข้อมูลที่ AI จะใช้ (ดูได้แล้วตอนนี้)</h3>
    <p class="mut" style="font-size:15px;margin:0 0 6px">เวลาพระอาทิตย์คำนวณจากใจกลางเมือง เป็นค่าประมาณ ใช้วางแผนถ่ายรูปช่วงแสงเช้า-เย็นได้</p>
    ${days}</div></div>
  ${aiFillCardHTML(p)}
  ${typeof ptCardHTML === "function" ? ptCardHTML() : ""}
  <div class="card"><div class="panel">
    <h3 style="margin-top:0">🎬 AI อ่านรีวิว คลิป และรูป</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">วางข้อความรีวิว (เช่น ใต้คลิป TikTok / ${JPM ? "Instagram" : "小红书"}) หรือลิงก์ TikTok (AI อ่านคำบรรยายใต้คลิปให้) หรืออัปโหลดคลิป แล้วเพิ่มสถานที่ที่เจอเข้าแผนได้</p>
    <textarea class="note-box" id="tk-t" placeholder="วางข้อความรีวิว หรือลิงก์ TikTok เช่น ${JPM ? "東京おすすめ：浅草寺、渋谷スカイ…" : "成都必去：宽窄巷子、锦里…"} หรือ https://vt.tiktok.com/…"></textarea>
    <div class="acts" style="margin-top:8px;flex-wrap:wrap"><button class="btn" id="tk-find" style="--c:var(--accent)">✅ หาชื่อทันที (ในเครื่อง)</button><button class="btn" id="tk-ai">🤖 ให้ AI อ่านละเอียด</button></div>
    <div id="tk-out"></div>
    <div class="aiq-up"><label class="btn" for="aiq-file">🎬 อัปโหลดคลิปให้ AI ดู</label><input type="file" id="aiq-file" accept="video/mp4,video/quicktime,video/webm" hidden></div>
    <p class="mut" style="font-size:15px;margin:6px 0 0;line-height:1.55">อัปโหลดเฉพาะคลิปที่คุณถ่ายเองหรือมีสิทธิ์ใช้ · ไม่เกิน 3 นาที / 50 MB · คลิปถูกลบทันทีหลังอ่าน เก็บแค่ชื่อสถานที่<br>ประมวลผลผ่าน Google Gemini AI ปกติได้ผลในราว 5–30 วินาที (คลิปวิดีโออาจนานกว่าเล็กน้อย) ผลจะขึ้นในรายการด้านล่าง</p>
    <div class="flab" style="margin-top:12px">📷 ถ่ายรูปให้ AI ช่วย</div>
    <div class="aiq-photo">
      <label><i>🍜</i>แปลเมนูอาหาร<input type="file" accept="image/*" data-aiqphoto="menu" hidden></label>
      <label><i>🎫</i>อ่านตั๋ว / ใบจอง<input type="file" accept="image/*" data-aiqphoto="ticket" hidden></label>
      <label><i>🔍</i>ป้ายนี้คืออะไร<input type="file" accept="image/*" data-aiqphoto="sign" hidden></label>
    </div>
    <p class="mut" style="font-size:15px;margin:6px 0 0;line-height:1.55">ถ่ายใหม่หรือเลือกรูป/ภาพหน้าจอได้ · รูปถูกลบทันทีหลังอ่าน · ตั๋ว: AI ไม่เก็บชื่อผู้โดยสาร เลขบัตร หรือเบอร์โทร</p>
    <div class="flab" style="margin-top:12px">งานที่ส่งให้ AI</div>
    <div id="aiq-jobs"><p class="mut" style="font-size:15px;margin:6px 0 0">กำลังโหลด…</p></div></div></div>
  <div class="card"><div class="panel">
    <h3 style="margin-top:0">🧭 นำทางในแอป <span class="ai-soon">⏳ รอเชื่อม ${NV}</span></h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">ดูเส้นทางตามถนนจริง เดิน รถไฟฟ้า รถยนต์ ในแอปโดยไม่ต้องสลับไป ${NV} ตอนนี้แสดงระยะเส้นตรงและเวลาโดยประมาณของวันที่เปิดอยู่</p>
    <div id="nv-out">${navEstimateHTML(cur)}</div>
    <div class="acts" style="margin-top:8px"><button class="btn" id="nv-soon">🧭 เปิดนำทางในแอป ⏳</button></div></div></div>
  <div class="card"><div class="panel">
    <h3 style="margin-top:0">🔎 ค้นจาก ${NV} (คะแนน รีวิว รูป) <span class="ai-soon">⏳ รอเชื่อม ${NV}</span></h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">ค้นร้านและที่เที่ยวจากฐานข้อมูล ${NV} พร้อมคะแนนและรูป ตอนนี้ใช้การค้นในเครื่องและปุ่ม "ค้นใน ${NV}" ในหน้าเพิ่มสถานที่ได้</p>
    <div class="acts"><button class="btn" id="am-soon">🔎 ค้นจาก ${NV} ⏳</button><button class="btn ghost" id="am-local">ใช้การค้นในเครื่อง</button></div></div></div>`;
  bindAI();
}
function navEstimateHTML(di) {
  const day = S.days[di]; if (!day) return "";
  const seq = typeof sequence === "function" ? sequence(day).filter(p => p.ll && p.kind !== "air") : [];
  if (seq.length < 2) return `<p class="mut" style="margin:0">วันนี้ยังมีจุดที่มีพิกัดไม่ถึง 2 จุด</p>`;
  const rows = []; for (let i = 1; i < seq.length; i++) {
    const a = seq[i - 1], b = seq[i], d = km(a.ll, b.ll); if (d < .03) continue;
    const walk = Math.round(d * 1.3 / 4.5 * 60), car = Math.round(d * 1.3 / 25 * 60 + 5);
    rows.push(`<div class="nv-row"><b>${esc(String(a.name).split(" · ")[0])} → ${esc(String(b.name).split(" · ")[0])}</b><span class="mut">${d.toFixed(1)} กม. (เส้นตรง) · 🚶 ~${walk} นาที · 🚗 ~${car} นาที</span></div>`);
  }
  return `<div class="mut" style="font-size:15px;margin-bottom:4px">DAY ${esc(day.no)} · เวลาประมาณจากระยะเส้นตรง x1.3 ไม่ใช่เส้นทางจริง</div>${rows.join("")}`;
}
/* หาชื่อสถานที่ที่แอปรู้จักในข้อความที่วาง (ไม่ใช้ AI ไม่ส่งข้อมูลออกนอกเครื่อง) */
function findPlacesInText(text) {
  const t = String(text || ""), tl = t.toLowerCase(), out = [], seen = new Set();
  const push = x => { if (!x.zh || seen.has(x.zh)) return; seen.add(x.zh); out.push(x); };
  /* ชื่อย่อที่คนเขียนในโพสต์: ตัดชื่อเมืองนำหน้า และคำท้ายอย่าง 古街 古镇 景区 (锦里古街→锦里, 成都大熊猫繁育研究基地→大熊猫基地) */
  const zhAliases = zh => {
    const out = new Set([zh]); let a = zh;
    Object.values(CITIES).forEach(c => { if (c.zh && a.startsWith(c.zh) && a.length > c.zh.length + 1) a = a.slice(c.zh.length); });
    out.add(a); out.add(a.replace(/繁育研究基地$/, "基地"));
    [/古街$/, /古镇$/, /风景区$/, /景区$/].forEach(re => { if (re.test(a)) out.add(a.replace(re, "")); });
    const generic = /^(博物馆|博物院|美术馆|公园|广场|大剧院|剧院|图书馆|动物园|植物园|火车站|大学|体育场|古城|古镇|老街|步行街|大街|寺|塔|站)$/;
    return [...out].filter(x => x.length >= 2 && !generic.test(x));
  };
  Object.keys(SUGGEST).forEach(c => SUGGEST[c].forEach(s => {
    const th = String(s.name).split(" (")[0];
    if ((s.zh && zhAliases(s.zh).some(a => t.includes(a))) || (s.en && s.en.length >= 5 && tl.includes(s.en.toLowerCase())) || (th.length >= 4 && t.includes(th)))
      push({ city: c, tag: s.tag, name: s.name, zh: s.zh, en: s.en || "", desc: s.desc || "", ll: suggestLL(s) });
  }));
  Object.keys(typeof POI !== "undefined" ? POI : {}).forEach(c => POI[c].forEach(r => {
    if (r[2] && r[2].length >= 3 && t.includes(r[2])) push({ city: c, tag: "see", name: r[4] || r[3] || r[2], zh: r[2], en: r[3] || "", desc: "", ll: GEO.wgs2gcj([r[0], r[1]]) });
  }));
  return out.slice(0, 40);
}
function bindAI() {
  const g = id => document.getElementById(id), p = aiPrefs();
  document.querySelectorAll("[data-aitag]").forEach(b => b.onclick = () => { const k = b.dataset.aitag, i = p.tags.indexOf(k); if (i >= 0) p.tags.splice(i, 1); else p.tags.push(k); save(); renderAI(); });
  document.querySelectorAll("[data-aipace]").forEach(b => b.onclick = () => { p.pace = b.dataset.aipace; save(); renderAI(); });
  g("ai-plan").onclick = aiPlanStart;
  if (g("ai-undo")) g("ai-undo").onclick = aiUndo;
  aiFillBind();
  g("tk-ai").onclick = () => { const t = g("tk-t").value.trim(); if (t.length < 4) return toast("วางข้อความรีวิวก่อน"); aiqSend("text", t.slice(0, 6000)); };
  g("aiq-file").onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) aiqSend("clip", f); };
  document.querySelectorAll("[data-aiqphoto]").forEach(inp => inp.onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) aiqSend(inp.dataset.aiqphoto, f); });
  aiqRefresh();
  g("nv-soon").onclick = () => soonDialog("🧭 นำทางในแอป", tripCountry() === "jp" ? "จะเปิดใช้หลังเชื่อมต่อ API เส้นทางแผนที่ ระหว่างนี้กด \"พาไปเลย\" ที่การ์ดสถานที่เพื่อเปิด Google Maps ดูสายรถไฟ" : "จะเปิดใช้หลังเชื่อมต่อ API เส้นทางของ Amap (กำลังติดต่อ Alibaba Cloud) ระหว่างนี้กด \"พาไปเลย\" ที่การ์ดสถานที่เพื่อเปิดแอป Amap หรือใช้รถไฟฟ้าในแอปได้");
  g("am-soon").onclick = () => { const nn = navName(tripCountry()); soonDialog("🔎 ค้นจาก " + nn, "จะเปิดใช้หลังเชื่อมต่อ API ค้นหาสถานที่ของ " + nn + " ระหว่างนี้ในหน้าเพิ่มสถานที่ มีปุ่ม \"ค้นใน " + nn + "\" ที่เปิดแอป " + nn + " ค้นให้"); }
  g("am-local").onclick = () => { show("days"); placeForm(null); };
  g("tk-find").onclick = () => {
    const txt = g("tk-t").value.trim(); if (!txt) return toast("วางข้อความรีวิวก่อน");
    const list = findPlacesInText(txt), links = (txt.match(/https?:\/\/\S+/g) || []).length;
    g("tk-out").innerHTML = `${links ? `<p class="mut" style="font-size:15px;margin:8px 0 4px">พบลิงก์ ${links} ลิงก์ (แอปไม่ได้เปิดอ่านลิงก์)</p>` : ""}${list.length ? list.map((x, i) => `<div class="nv-row"><b>${esc(String(x.name).split(" (")[0])}</b><span class="mut">${esc(x.zh)} · ${esc((CITIES[x.city] || {}).th || "")}${x.ll ? "" : " · ไม่มีพิกัด (Amap หาให้ตอนนำทาง)"}</span>${addDayHTML(x, "tk|" + i)}</div>`).join("") : `<p class="mut" style="margin:8px 0 0">ไม่พบชื่อสถานที่ที่แอปรู้จัก ลองวางชื่อภาษาจีนของสถานที่ (เช่น 宽窄巷子)</p>`}`;
    g("tk-out").querySelectorAll("[data-tkadd]").forEach(b => b.onclick = () => { const x = list[+b.dataset.tkadd]; S.days[cur].points.push({ tag: x.tag, name: x.name, zh: x.zh, en: x.en, desc: x.desc, ll: x.ll || undefined }); save(); renderDays(); renderHero(); b.disabled = true; b.textContent = "✓ เพิ่มแล้ว"; toast("เพิ่ม " + String(x.name).split(" (")[0] + " แล้ว"); });
  };
}
/* เมนู ⋯ ของสถานที่: นำทางในแอป (ตัวอย่างระยะและเวลาโดยประมาณ จนกว่าจะเชื่อม Amap) */
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-navin]"); if (!b) return;
  const i = +b.dataset.navin, s = SHEETS[i]; if (!s || !s.prev || !s.prev.ll || !s.p.ll) return;
  const d = km(s.prev.ll, s.p.ll), walk = Math.round(d * 1.3 / 4.5 * 60), car = Math.round(d * 1.3 / 25 * 60 + 5);
  DLG_NEXT = () => openSheet(i);
  soonDialog("🧭 นำทางในแอป", `จาก <b>${esc(String(s.prev.name).split(" · ")[0])}</b> ไป <b>${esc(String(s.p.name).split(" · ")[0])}</b><br>ระยะเส้นตรง ${d.toFixed(1)} กม. · เดินราว ${walk} นาที · รถยนต์ราว ${car} นาที (ประมาณ)<br><br>นำทางตามถนนจริงในแอปสำหรับสมาชิกจะเปิดใช้หลังเชื่อมต่อ ${navName(tripCountry())} ระหว่างนี้กด "พาไปเลย" เพื่อเปิดแอป ${navName(tripCountry())}`);
});

/* ===== AI ของ Wanla (ไม่เสียค่า API) =====
   1) จัดแผนอัตโนมัติ: คำนวณในเครื่องทันที (ลดเวลาเดินทาง วางมื้ออาหารให้ตรงเวลา เคารพเวลานัด) ไม่ส่งข้อมูลออก
   2) อ่านรีวิว/คลิป: ส่งเข้าคิวบน Supabase ให้ AI บนคอมของผู้ดูแล (tools/clip-reader/worker.py) อ่าน แล้วส่งชื่อสถานที่กลับ
      คลิปถูกลบทันทีหลังอ่าน ได้ผลเมื่อคอมเปิดอยู่ (ราว 1 นาที) ถ้าปิดอยู่จะได้ผลเมื่อเปิดครั้งถัดไป */
const aiLL = ll => Array.isArray(ll) ? [+(+ll[0]).toFixed(5), +(+ll[1]).toFixed(5)] : null;
const aiName = p => String(p.name || p.zh || "").split(" · ")[0].split(" (")[0];
function aiWait(title, sub) {
  dlg(`<h3 style="margin-top:0">${title}</h3><div class="ai-wait"><span class="ai-spin" aria-hidden="true"></span><span>${sub}</span></div>`);
}

/* ----- จัดแผนอัตโนมัติ (ในเครื่อง) ----- */
function aiTripPayload() {
  const ids = {};
  S.days.forEach((d, di) => d.points.forEach((p, pi) => { if (!p.kind || p.kind === "stop") ids["d" + di + "p" + pi] = { di, pi, p }; }));
  return { ids };
}
/* ตรวจแผน: ทุก id อยู่ครั้งเดียว id ที่ไม่รู้จักทิ้ง id ที่หายไปคืนวันเดิมท้ายรายการ */
function aiCheckPlan(res, ids) {
  const seen = new Set(), un = new Set((res.unplaced || []).filter(x => x && ids[x.id]).map(x => x.id)), days = S.days.map(() => ({ items: [], tips: [], keep: [] }));
  const unWhy = {}; (res.unplaced || []).forEach(x => { if (x && ids[x.id]) unWhy[x.id] = String(x.why || "").slice(0, 120); });
  (res.days || []).forEach(d => {
    const di = +d.day; if (!days[di]) return;
    days[di].tips = (d.tips || []).map(String).slice(0, 8); days[di].airAfter = !!d.airAfter; days[di].blocked = !!d.blocked;
    (d.items || []).forEach(it => { if (ids[it.id] && !seen.has(it.id) && !un.has(it.id)) { seen.add(it.id); days[di].items.push({ id: it.id, stay: +it.stay > 0 ? Math.max(10, Math.min(300, Math.round(+it.stay))) : null, why: String(it.why || "").slice(0, 80) }); } });
  });
  /* จุดที่ยังไม่มีวันลง: คงไว้วันเดิมท้ายวัน แยกจากแผนที่จัดแล้ว (พรีวิวแสดงแยก ไม่นับว่าผ่านเพดาน) */
  Object.keys(ids).forEach(id => { if (seen.has(id)) return; if (un.has(id)) days[ids[id].di].keep.push({ id, why: unWhy[id] }); else days[ids[id].di].items.push({ id, stay: null, why: "" }); });
  return { summary: String(res.summary || ""), days, unplaced: Array.from(un) };
}
let TM_WALK = 1.2;   // เดินได้ไกลสุด (กม.) ถ้าเลือก "เดินน้อย" ลดเหลือ 0.6
const tMove = (a, b) => { const k = km(a, b); return k < TM_WALK ? k * 1.3 / 4.5 * 60 : k * 1.3 / 22 * 60 + 8; };
function autoPlan(ids) {
  /* v129: อ่านเที่ยวบิน+ที่พัก แบ่งที่เที่ยวข้ามวัน แล้วเรียงในแต่ละวัน (ตัวคิดอยู่ใน aiplan.js) */
  const pf = aiPrefs().tags; TM_WALK = pf.includes("walk") ? 0.6 : 1.2;
  const inp = aiBuildInput(ids); inp.mealW = pf.includes("food") ? 1.2 : 0.6;
  const r = AIPLAN.plan(inp), mv = r.moves.length;
  const days = r.days.map(d => {
    const di = d.day, its = d.items, tips = d.tips.slice(); let iso = ""; try { iso = tripISO(di); } catch (e) { }
    const ci = CITIES[dayCity(di)], sun = iso && ci && d.win ? sunTimes(iso, ci.center[0], ci.center[1], COUNTRIES[ci.country].utc) : null, cr = iso && d.win && typeof crowdsOn === "function" ? crowdsOn(iso, holViewForDay(di)).sort((x, y) => y.lv - x.lv)[0] || null : null;
    if (sun && its.some(x => ids[x.id].p.tag === "see")) tips.push(`แสงเย็นสวย ${mm2(sun.set - 60)}–${mm2(sun.set)} เหมาะกับจุดถ่ายรูป`);
    if (cr && cr.lv >= 2) tips.push(String(cr.txt).replace(/^🇨🇳 /, ""));
    return { day: di, items: its.map(x => ({ id: x.id, stay: null, why: x.why })), tips, blocked: !d.win, airAfter: !!(d.win && d.win.kind === "pre") };
  });
  const emp = r.days.filter(d => !d.win).length, tot = Object.keys(ids).length;
  const summary = mv ? `ย้ายข้ามวัน ${mv} จุด จากเวลาบิน/ที่พักของแต่ละคืน (${r.moves.slice(0, 3).map(m => aiName(ids[m.id].p) + " DAY " + S.days[m.from].no + "→" + S.days[m.to].no).join(", ")}${mv > 3 ? " …" : ""}) แล้วเรียงลำดับในแต่ละวัน` : `จัดลำดับ ${tot} จุดตามเวลาบิน ที่พัก และเวลาเดินทาง${emp ? " · " + emp + " วันไม่มีเวลาเที่ยว" : ""}`;
  const nUn = r.unplaced.length, extra = (nUn ? ` · ${nUn} จุดยังไม่มีวันลง (คงไว้วันเดิม): เลือกจังหวะเร็วขึ้นหรือเพิ่มวัน` : "") + (r.notes.length ? " · " + r.notes.join(" · ") : "");
  return { summary: summary + extra, days, unplaced: r.unplaced };
}
function aiPlanStart() {
  if (gated("ai")) { show("ai"); return; }
  if (!AIPLAN.PACE[aiPrefs().pace]) return toast("จังหวะไม่ถูกต้อง เลือกจังหวะใหม่");
  const { ids } = aiTripPayload();
  if (Object.keys(ids).length < 2) return toast("ต้องมีสถานที่ในทริปอย่างน้อย 2 ที่");
  aiPlanPreview(aiCheckPlan(autoPlan(ids), ids), ids);
}
function aiPlanPreview(plan, ids) {
  const body = plan.days.map((d, di) => {
    if (!d.items.length && !d.tips.length && !(d.keep || []).length) return "";
    const keepN = (d.keep || []).length, rows = d.items.map((it, n) => { const x = ids[it.id]; return `<li><b>${n + 1}. ${esc(aiName(x.p))}</b>${x.isNew ? ` <span class="ai-new">✨ เติมให้</span>` : ""}${!x.isNew && x.di !== di ? ` <span class="ai-mv">↪ ย้ายจาก DAY ${esc(S.days[x.di].no)}</span>` : ""}${it.why || it.stay ? `<br><span class="mut">${esc(it.why)}${it.stay ? ` · อยู่ ~${fmtMin(it.stay)}` : ""}</span>` : ""}</li>`; }).join("");
    return `<div class="ai-pd"><div class="ai-pd-h">DAY ${esc(S.days[di].no)} <span class="mut">${esc(S.days[di].title || "")}</span></div><ol>${rows}</ol>${!d.items.length && d.blocked ? `<div class="ai-tip">🚫 วันนี้ไม่มีเวลาเที่ยว (แผนของวันนี้ 0 จุด)</div>` : ""}${keepN ? `<div class="ai-keep"><b>📌 ค้างไว้ ${keepN} จุด (ยังไม่มีวันลง ไม่ใช่แผนของวันนี้)</b>${d.blocked ? `<br><span class="mut">วันนี้เที่ยวไม่ได้ จุดนี้แค่ถูกเก็บไว้ที่วันเดิมท้ายรายการ ไม่ได้ถูกจัดเวลา</span>` : ""}<br>${d.keep.map(k => esc(aiName(ids[k.id].p))).join(", ")}</div>` : ""}${d.tips.map(t => `<div class="ai-tip">💡 ${esc(t)}</div>`).join("")}</div>`;
  }).join("");
  dlg(`<h3 style="margin-top:0">🤖 แผนที่แนะนำ</h3>${plan.summary ? `<p style="margin:0 0 8px;line-height:1.6">${esc(plan.summary)}</p>` : ""}<div class="ai-prev">${body}</div>
    <p class="mut" style="font-size:15px;margin:8px 0">เวลาเดินทางเป็นค่าประมาณ เวลาเปิด-ปิดตรวจกับสถานที่อีกครั้ง</p>
    <div class="acts"><button class="btn primary" id="ai-ok" style="--c:var(--accent)">✅ ใช้แผนนี้</button><button class="btn" id="ai-x">ยังไม่ใช้</button></div>`);
  const d = document.getElementById("dlg");
  document.getElementById("ai-x").onclick = () => d.close();
  document.getElementById("ai-ok").onclick = () => { aiApplyPlan(plan, ids); d.close(); };
}
function aiApplyPlan(plan, ids) {
  AI_UNDO = JSON.stringify(S.days.map(d => ({ points: d.points, aiTips: d.aiTips })));
  const fixed = S.days.map(d => d.points.map((p, pi) => ({ p, pi })).filter(x => x.p.kind && x.p.kind !== "stop"));
  S.days.forEach((d, di) => {
    const pts = plan.days[di].items.map(it => { const p = Object.assign({}, ids[it.id].p); if (it.stay) p.stay = it.stay; return p; });
    (plan.days[di].keep || []).forEach(k => pts.push(Object.assign({}, ids[k.id].p)));   // ยังไม่มีวันลง: คงวันเดิมท้ายวัน
    const late = plan.days[di].airAfter ? fixed[di].filter(x => x.p.kind === "air") : [];   // วันบินเย็น: เที่ยวก่อน แล้วค่อยไปสนามบิน
    fixed[di].filter(x => !late.includes(x)).forEach(x => pts.splice(Math.min(x.pi, pts.length), 0, x.p));   // สนามบิน/จุดพิเศษ คงตำแหน่งเดิม
    late.forEach(x => pts.push(x.p));
    d.points = pts;
    if (plan.days[di].tips.length) d.aiTips = plan.days[di].tips; else delete d.aiTips;
  });
  save(); renderAll(); if (view === "ai") renderAI();
  toast("ใช้แผนใหม่แล้ว · ย้อนกลับได้ในหน้า AI & สมาชิก");
}
function aiUndo() {
  if (!AI_UNDO) return;
  const old = JSON.parse(AI_UNDO);
  S.days.forEach((d, i) => { if (!old[i]) return; d.points = old[i].points; if (old[i].aiTips) d.aiTips = old[i].aiTips; else delete d.aiTips; });
  AI_UNDO = null; save(); renderAll(); renderAI(); toast("ย้อนเป็นแผนเดิมแล้ว");
}
/* ----- เติมทริปให้เอง: เลือกที่เที่ยว/ร้านจากข้อมูลในแอป (มีพิกัดจริงเท่านั้น) ลงวันที่เลือก แล้วให้ AI จัดเวลา/เส้นทางต่อ ผ่านหน้าพรีวิว "ใช้แผนนี้" และย้อนกลับได้ ----- */
function aiFillCardHTML(p) {
  const n = S.days.length, cs = []; S.days.forEach((_, di) => { const c = dayCity(di); if (c && !cs.includes(c)) cs.push(c); });
  const f = AI_FILL, from = f.from == null ? 0 : Math.min(+f.from, n - 1), to = f.to == null ? n - 1 : Math.min(+f.to, n - 1), opt = (v, sel, l) => `<option value="${v}"${sel ? " selected" : ""}>${esc(l)}</option>`;
  const dayOpts = sel => S.days.map((d, i) => opt(i, i === sel, "DAY " + d.no)).join("");
  const pl = { slow: "สบายๆ", normal: "ปกติ", fast: "แน่นๆ" }[p.pace] || "ไม่ถูกต้อง (เลือกจังหวะใหม่)";
  return `<div class="card"><div class="panel" id="ai-fill-card">
    <h3 style="margin-top:0">✨ เติมทริปให้เอง</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">เลือกเมือง วัน และสไตล์ แล้ว AI เลือกที่เที่ยว/ร้านอาหาร/คาเฟ่ที่มีพิกัดจริงในแอปใกล้ที่พักของแต่ละคืน มาเติมให้ แล้วจัดเวลาและเส้นทางให้ ดูแผนก่อนแล้วค่อยกดใช้ · ไม่ลบสถานที่ที่คุณใส่ไว้ · ไม่มีค่าใช้จ่ายเพิ่ม</p>
    <p class="mut" style="margin:0 0 8px;font-size:14px">ระยะ: จุดปกติต้องอยู่เมืองเดียวกับวันนั้นและห่างที่พักไม่เกิน 45 กม. · สไตล์ทริปนอกเมืองเลือกจุดวันเที่ยวไกลได้ไม่เกิน 150 กม. วันละ 1 จุด และมีป้ายบอกระยะจากที่พักทุกครั้ง</p>
    <label class="flab">เมือง</label>
    <select id="fill-city" class="inp"><option value="">ทุกเมืองในทริป</option>${cs.map(c => opt(c, f.city === c, (CITIES[c] || {}).th || c)).join("")}</select>
    <label class="flab">ช่วงวันที่เติม</label>
    <div class="acts" style="gap:6px"><select id="fill-from" class="inp">${dayOpts(from)}</select><span class="mut">ถึง</span><select id="fill-to" class="inp">${dayOpts(to)}</select></div>
    <label class="flab">สไตล์ (เลือกได้หลายอย่าง)</label>
    <div class="ai-tags">${FILL_STYLES.map(([k, l]) => `<button class="${p.fillStyles.includes(k) ? "on" : ""}" data-fillstyle="${k}">${l}</button>`).join("")}</div>
    <label class="flab">จังหวะ</label><div class="ai-tags">${[["slow", "สบายๆ"], ["normal", "ปกติ"], ["fast", "แน่นๆ"]].map(([k, l]) => `<button class="${p.pace === k ? "on" : ""}" data-aipace="${k}">${l}</button>`).join("")}</div>
    <p class="mut" style="font-size:14px;margin:6px 0 0">จังหวะที่เลือก: ${pl} · จุดที่ข้อมูลไม่ครบ (เช่น ยังไม่มีเวลาเปิด-ปิด) จะถูกเลือกหลังจุดที่ครบ และบอกว่า "ยังไม่มีข้อมูลยืนยัน"</p>
    <div class="acts" style="margin-top:10px"><button class="btn primary" id="ai-fill" style="--c:var(--accent)">✨ เติมทริปให้เอง</button></div></div></div>`;
}
function aiFillBind() {
  const g = id => document.getElementById(id); if (!g("ai-fill")) return;
  document.querySelectorAll("[data-fillstyle]").forEach(b => b.onclick = () => { const p = aiPrefs(), k = b.dataset.fillstyle, i = p.fillStyles.indexOf(k); if (i >= 0) p.fillStyles.splice(i, 1); else p.fillStyles.push(k); save(); renderAI(); });
  g("fill-city").onchange = e => { AI_FILL.city = e.target.value; };
  g("fill-from").onchange = e => { AI_FILL.from = +e.target.value; };
  g("fill-to").onchange = e => { AI_FILL.to = +e.target.value; };
  g("ai-fill").onclick = aiFillStart;
}
const FILL_SKIP = /机场|航站楼|火车站|高铁站|[东南西北]站$/;
function aiFillPool(cities) {
  const out = [];
  cities.forEach(c => (SUGGEST[c] || []).forEach((s, i) => {
    if (!["see", "eat", "cafe", "shop"].includes(s.tag) || FILL_SKIP.test(s.zh || "")) return;
    const ll = suggestLL(s); if (!ll) return;   // ไม่มีพิกัดจริง = ไม่เลือก ไม่เดาให้
    out.push({ key: c + "#" + i, city: c, tag: s.tag, sub: s.sub, ll, name: s.name, zh: s.zh, en: s.en, desc: s.desc, day: s.day > 0 ? +s.day : 0, th: s.th, tr: s.tr, photo: s.photo, ps: s.ps, hr: s.hr, status: s.status, hidden: !cityShown(c) });
  }));
  return out;
}
let AI_FILL_BUSY = false;
async function aiFillStart() {
  if (gated("ai")) { show("ai"); return; }
  if (AI_FILL_BUSY) return;
  const p = aiPrefs(), styles = p.fillStyles, n = S.days.length, f = AI_FILL;
  if (AI_PREF_RESET) { AI_PREF_RESET = false; save(); renderAI(); return toast("ค่าสไตล์ที่บันทึกไว้เสีย จึงรีเซ็ตเป็น กิน+ถ่ายรูป แล้ว ตรวจสไตล์แล้วกดเติมอีกครั้ง"); }
  const bad = styles.filter(k => !FILL_STYLES.some(x => x[0] === k));   // สไตล์ที่ไม่รู้จัก (เช่นค่าเก่าที่ถูกลบไปแล้ว): ห้ามกรองทิ้งเงียบๆ แล้วเติมต่อ
  if (bad.length) { p.fillStyles = styles.filter(k => !bad.includes(k)); save(); renderAI(); return toast("พบสไตล์ที่ไม่รู้จัก (" + bad.map(String).join(", ") + ") ลบออกจากที่เลือกแล้ว ตรวจสไตล์แล้วกดเติมอีกครั้ง"); }
  if (!AIPLAN.PACE[p.pace]) return toast("จังหวะไม่ถูกต้อง เลือกจังหวะใหม่");
  if (!styles.length) return toast("เลือกสไตล์อย่างน้อย 1 อย่าง");
  const okDay = v => v == null || (Number.isInteger(+v) && +v >= 0 && +v < n);
  if (!okDay(f.from) || !okDay(f.to)) { AI_FILL.from = null; AI_FILL.to = null; renderAI(); return toast("ช่วงวันที่ที่เลือกไม่ตรงกับทริปแล้ว (จำนวนวันเปลี่ยน) รีเซ็ตเป็นทุกวัน ตรวจแล้วกดเติมอีกครั้ง"); }
  if (f.city && !S.days.some((_, di) => dayCity(di) === f.city)) { AI_FILL.city = ""; renderAI(); return toast("เมืองที่เลือกไม่อยู่ในทริปแล้ว รีเซ็ตเป็นทุกเมือง ตรวจแล้วกดเติมอีกครั้ง"); }
  const a = f.from == null ? 0 : +f.from, b = f.to == null ? n - 1 : +f.to, lo = Math.min(a, b), hi = Math.max(a, b);
  const fillDays = S.days.map((_, di) => di >= lo && di <= hi && (!f.city || dayCity(di) === f.city));
  if (!fillDays.some(Boolean)) return toast("ไม่มีวันที่ตรงกับเมือง/ช่วงวันที่เลือก");
  AI_FILL_BUSY = true;
  try {
    const stays = aiStaysOf(), cs = new Set();
    S.days.forEach((_, di) => {
      if (!fillDays[di]) return; const c = dayCity(di); if (c) cs.add(c);   // พูล = เฉพาะเมืองของวันที่เติม (ตัวเติมตรวจเมืองตรงกันด้วย จึงไม่ดึงเมืองข้างเคียง)
    });
    const list = Array.from(cs).filter(c => SUGGEST[c] && cityShown(c)), lost = Array.from(cs).filter(c => !list.includes(c));   // เมืองที่ไม่มีข้อมูลที่เที่ยวในแอป/ถูกซ่อน: ต้องบอก ไม่ทำเป็นไม่มี
    if (!list.length) return toast("เมืองที่เลือกยังไม่มีข้อมูลที่เที่ยวในแอป (หรือถูกซ่อนอยู่) จึงเติมให้ไม่ได้");
    await Promise.all(list.filter(c => typeof cnPending === "function" && cnPending(c)).map(c => loadCnSpots(c)));
    const { ids } = aiTripPayload(), used = [];
    S.days.forEach(d => d.points.forEach(q => { if (q.zh) used.push(q.zh); if (q.name) used.push(q.name); }));
    const pool = aiFillPool(list), inp = aiBuildInput(ids);
    inp.pool = pool; inp.styles = styles; inp.fillDays = fillDays; inp.used = used; inp.dayCity = S.days.map((_, di) => dayCity(di));
    const fr = AIPLAN.fill(inp), byKey = {}; pool.forEach(c => { byKey[c.key] = c; });
    const newIds = new Set(); let k = 0;
    fr.picks.forEach((arr, di) => arr.forEach(pk => {
      const c = byKey[pk.key], id = "f" + (k++);
      ids[id] = { di, pi: 1000 + k, isNew: true, why: pk.why, p: { tag: c.tag, name: c.name, zh: c.zh, en: c.en || "", desc: c.desc || "", ll: c.ll } }; newIds.add(id);
    }));
    const lostTxt = lost.length ? "เมืองที่ไม่มีข้อมูลในแอป ข้ามไป: " + lost.map(c => (CITIES[c] || {}).th || c).join(", ") : "";
    const skipTips = fr.skipped.filter(x => x.partial || /ไม่มีเวลาเที่ยว|ไม่ทราบที่พัก/.test(x.why));
    if (!newIds.size) {
      toast(skipTips.length ? "เติมไม่ได้: " + skipTips[0].why : "ทริปนี้เต็มตามจังหวะที่เลือกแล้ว ไม่มีที่ให้เติม");
      return;
    }
    const plan = aiCheckPlan(autoPlan(ids), ids);
    let dropped = 0;
    plan.days.forEach(d => { const k0 = (d.keep || []).length; d.keep = (d.keep || []).filter(x => !newIds.has(x.id)); dropped += k0 - d.keep.length; });
    plan.days.forEach(d => d.items.forEach(it => { if (ids[it.id].isNew) it.why = ids[it.id].why + (it.why ? " · " + it.why : ""); }));
    const placed = plan.days.reduce((s2, d) => s2 + d.items.filter(it => ids[it.id].isNew).length, 0);
    if (!placed) { toast("เติมไม่ได้: ทุกวันเต็มเวลาหรือจังหวะแล้ว"); return; }
    skipTips.forEach(x => plan.days[x.day].tips.unshift("เติมไม่ครบ: " + x.why));
    const stl = FILL_STYLES.filter(([k2]) => styles.includes(k2)).map(([, l]) => l.replace(/^\S+\s/, "")).join(", ");
    plan.summary = `✨ เติมให้ ${placed} จุด (สไตล์: ${stl} · จังหวะ${{ slow: "สบายๆ", normal: "ปกติ", fast: "แน่นๆ" }[p.pace]})${lostTxt ? " · " + lostTxt : ""}${dropped ? ` · ${dropped} จุดที่เติมไม่ลงเวลา จึงไม่ใส่` : ""} · ` + plan.summary;
    aiPlanPreview(plan, ids);
  } finally { AI_FILL_BUSY = false; }
}
function aiTipsHTML(day) {
  return day && day.aiTips && day.aiTips.length ? `<div class="ai-tips-day">${day.aiTips.map(t => `<div>💡 ${esc(t)}</div>`).join("")}</div>` : "";
}

/* ----- คิว AI อ่านรีวิว/คลิป (Supabase: clip_jobs, text_submit, clip_submit) ----- */
const AIQ_ERR = {
  sign_in: "ต้องเข้าสู่ระบบบัญชีออนไลน์ก่อน (แท็บบัญชี)",
  quota_day: "วันนี้ส่งครบโควตาแล้ว ลองใหม่พรุ่งนี้",
  quota_month: "เดือนนี้ส่งครบโควตาแล้ว",
  too_many_pending: "มีงานรออยู่ 3 งานแล้ว รอให้เสร็จก่อนค่อยส่งเพิ่ม",
  not_ready: "ระบบ AI อ่านรีวิว/คลิปยังไม่เปิดที่เซิร์ฟเวอร์",
  net: "เชื่อมต่อไม่ได้ ตรวจอินเทอร์เน็ต (ในจีนอาจต้องใช้ eSIM/VPN)",
  too_big: "ไฟล์ใหญ่เกิน 50 MB",
  bad_type: "รองรับเฉพาะวิดีโอ mp4 / mov / webm",
  bad_text: "ข้อความสั้นหรือยาวเกินไป (ไม่เกิน 6,000 ตัวอักษร)",
  upload_failed: "อัปโหลดไม่สำเร็จ ลองใหม่อีกครั้ง",
  bad_image: "เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกรูป JPG/PNG",
  failed: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง"
};
const JOB_ERR = e => /^clip_too_long:(\d+)/.test(e || "") ? `คลิปยาวเกิน 3 นาที (${RegExp.$1} วินาที) ตัดให้สั้นลงแล้วส่งใหม่` : e === "download_failed" ? "เปิดไฟล์ไม่ได้ ลองส่งใหม่" : e === "not_a_menu" ? "ไม่เห็นเมนูอาหารในรูปนี้ ลองถ่ายให้ชัดและเต็มหน้า" : e === "not_a_ticket" ? "ไม่เห็นตั๋วหรือใบจองในรูปนี้" : "อ่านไม่สำเร็จ ลองส่งใหม่";
const JOB_KIND = { text: "📝 ข้อความ", clip: "🎬 คลิป", menu: "🍜 เมนู", ticket: "🎫 ตั๋ว/ใบจอง", sign: "🔍 ป้าย" };
const MEAT = { pork: "หมู", beef: "เนื้อวัว", chicken: "ไก่", lamb: "แกะ", fish: "ปลา", seafood: "ทะเล", offal: "เครื่องใน", none: "ไม่มีเนื้อ" };
let AIQ_TIMER = null, AIQ_JOBS = null, AIQ_HAS_KIND = true;
async function aiqToken() {
  if (!cloudOn() || !ACCT || ACCT.demo) throw { code: "sign_in" };
  try { return await acctToken(); } catch (e) { throw { code: e && e.net ? "net" : "sign_in" }; }
}
function aiqCode(e) {
  const m = String((e && (e.message || "")) + " " + (e && e.code || ""));
  for (const k of ["quota_day", "quota_month", "too_many_pending", "bad_text"]) if (m.includes(k)) return k;
  if (e && e.net) return "net";
  if (e && (e.status === 401 || /not signed in|28000/.test(m))) return "sign_in";
  if (e && (e.status === 404 || /PGRST202|42883|42P01|does not exist|Could not find/i.test(m))) return "not_ready";
  return e && AIQ_ERR[e.code] ? e.code : "failed";
}
/* สะกิด Edge Function (ai-worker) แบบ non-blocking หลังส่งงานเข้าคิว (ถ้าพลาดไม่ให้หน้าจอพัง เพราะงานอยู่ในคิวแล้ว) */
const AIQ_RETRIES = new Map();
function aiqKick(jid, tok, extra) {
  if (typeof jid !== "string" || !/^[0-9a-f-]{36}$/i.test(jid) || !tok || !CFG || !CFG.supabaseUrl) return;
  const base = CFG.supabaseUrl.replace(/\/$/, "");
  fetch(base + "/functions/v1/ai-worker", {
    method: "POST",
    headers: { Authorization: "Bearer " + tok, apikey: CFG.supabaseAnonKey, "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ job_id: jid }, extra || {}))
  }).catch(() => { });
}
/* กู้งานค้าง: ถ้า aiqKick รอบแรกพลาด (เน็ตหลุด) ให้สะกิดซ้ำงาน queued (>20 วิ) หรือ processing เก่าเกิน 7 นาที (จำกัด ≤3 ครั้งต่องาน) */
async function aiqRecoverStuck(jobs) {
  if (!Array.isArray(jobs) || !jobs.length) return;
  const now = Date.now(), due = [];
  for (const j of jobs) {
    if (!j || (j.status !== "queued" && j.status !== "processing")) continue;
    const rec = AIQ_RETRIES.get(j.id) || { n: 0, at: 0 };
    if (rec.n >= 3) continue;
    if (j.status === "queued") {
      const age = now - Date.parse(j.created_at || "");
      if (age >= 20000 && now - rec.at >= 20000) due.push({ id: j.id, extra: null, rec });
    } else {
      const age = now - Date.parse(j.started_at || j.created_at || "");
      if (age >= 420000 && now - rec.at >= 60000) due.push({ id: j.id, extra: { retry_stale: true }, rec });
    }
  }
  if (!due.length) return;
  let tok; try { tok = await aiqToken(); } catch (e) { return; }
  due.forEach(x => { AIQ_RETRIES.set(x.id, { n: x.rec.n + 1, at: now }); aiqKick(x.id, tok, x.extra); });
}
async function aiqSubmitText(text) {
  const tok = await aiqToken();
  try { const jid = await sb("/rest/v1/rpc/text_submit", { method: "POST", token: tok, body: { p_text: text } }); aiqKick(jid, tok); return jid; } catch (e) { throw { code: aiqCode(e) }; }
}
/* อัปไฟล์ขึ้น bucket แล้วเรียก RPC ส่งงาน ถ้าส่งงานไม่ผ่านจะลบไฟล์ทิ้ง */
async function aiqUpload(bucket, blob, type, ext, rpc, args) {
  const tok = await aiqToken(), base = CFG.supabaseUrl.replace(/\/$/, "");
  const path = ACCT.id + "/" + crypto.randomUUID() + "." + ext, hdr = { Authorization: "Bearer " + tok, apikey: CFG.supabaseAnonKey };
  let r; try { r = await fetch(base + "/storage/v1/object/" + bucket + "/" + path, { method: "POST", headers: Object.assign({ "Content-Type": type, "x-upsert": "false" }, hdr), body: blob }); } catch (e) { throw { code: "net" }; }
  if (!r.ok) { const t = await r.text().catch(() => ""); throw { code: r.status === 413 || /too large|exceeded/i.test(t) ? "too_big" : /bucket not found|not found/i.test(t) ? "not_ready" : /mime|type/i.test(t) ? "bad_type" : "upload_failed" }; }
  try { const jid = await sb("/rest/v1/rpc/" + rpc, { method: "POST", token: tok, body: Object.assign({ p_path: path }, args || {}) }); aiqKick(jid, tok); return jid; }
  catch (e) { fetch(base + "/storage/v1/object/" + bucket + "/" + path, { method: "DELETE", headers: hdr }).catch(() => { }); throw { code: aiqCode(e) }; }
}
async function aiqSubmitClip(file) {
  if (!/^video\/(mp4|quicktime|webm)$/.test(file.type)) throw { code: "bad_type" };
  if (file.size > 50 * 1024 * 1024) throw { code: "too_big" };
  const ext = file.type === "video/quicktime" ? "mov" : file.type === "video/webm" ? "webm" : "mp4";
  return aiqUpload("clips", file, file.type, ext, "clip_submit");
}
/* ย่อรูปเหลือด้านยาวไม่เกิน 1600px เป็น JPEG (เร็วขึ้น และลบข้อมูล EXIF/GPS ในรูปไปด้วย) */
async function aiqShrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85)); if (!b) throw 0; return b;
  } catch (e) { throw { code: "bad_image" }; } finally { URL.revokeObjectURL(url); }
}
const aiqIsImageFile = f => !!f && (/^image\//.test(f.type || "") || (!f.type && /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(f.name || "")));
async function aiqSubmitPhoto(kind, file) {
  if (!aiqIsImageFile(file)) throw { code: "bad_image" };
  const blob = await aiqShrink(file);
  if (blob.size > 5 * 1024 * 1024) throw { code: "too_big" };
  return aiqUpload("photos", blob, "image/jpeg", "jpg", "photo_submit", { p_kind: kind });
}
async function aiqList() {
  const tok = await aiqToken(), q = "&order=created_at.desc&limit=10";
  try { return await sb("/rest/v1/clip_jobs?select=id," + (AIQ_HAS_KIND ? "kind," : "") + "status,result,error,started_at,created_at" + q, { token: tok }); }
  catch (e) { if (AIQ_HAS_KIND && /42703|kind/.test(String(e.message) + e.code)) { AIQ_HAS_KIND = false; return aiqList(); } throw { code: aiqCode(e) }; }
}
async function aiqDelete(id) { const tok = await aiqToken(); await sb("/rest/v1/clip_jobs?id=eq." + encodeURIComponent(id), { method: "DELETE", token: tok }); }
/* ----- แปลงผล ticket จาก Gemini (รองรับต่อเครื่อง legs[] และทุกประเภทการจอง) ----- */
const _aiqCleanStr = (v, n) => (typeof v === "string" || typeof v === "number") ? String(v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 120) : "";
const _aiqCleanDate = v => { const s = _aiqCleanStr(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; };
const _aiqCleanTime = v => { const m = _aiqCleanStr(v, 8).match(/^([01]?\d|2[0-3]):([0-5]\d)/); return m ? m[1].padStart(2, "0") + ":" + m[2] : ""; };
const _aiqCleanAp = v => { const s = _aiqCleanStr(v, 60); return /^[A-Za-z]{3}$/.test(s) ? s.toUpperCase() : s; };
function aiqExtractFlights(r) {
  if (!r || typeof r !== "object") return [];
  const pnr = _aiqCleanStr(r.ref, 40), d0 = _aiqCleanDate(r.date), airline0 = _aiqCleanStr(r.airline, 60), bag0 = _aiqCleanStr(r.bag, 40);
  const mk = (x, fb) => {
    const no = _aiqCleanStr(x.number || x.no, 16).replace(/\s+/g, "").toUpperCase().slice(0, 10);
    const from = _aiqCleanAp(x.from).slice(0, 3).toUpperCase(), to = _aiqCleanAp(x.to).slice(0, 3).toUpperCase();
    const dep = _aiqCleanTime(x.time || x.dep), arr = _aiqCleanTime(x.end_time || x.arr);
    const date = _aiqCleanDate(x.date) || (fb ? d0 : "");
    return { type: "flight", no, date, from: /^[A-Z]{3}$/.test(from) ? from : "", to: /^[A-Z]{3}$/.test(to) ? to : "", dep, arr, termD: _aiqCleanStr(x.term_d || x.termD, 10).toUpperCase(), termA: _aiqCleanStr(x.term_a || x.termA, 10).toUpperCase(), gate: _aiqCleanStr(x.gate, 12).toUpperCase(), seat: _aiqCleanStr(x.seat, 20).toUpperCase(), pnr: _aiqCleanStr(x.ref || x.pnr, 40) || pnr, airline: _aiqCleanStr(x.airline, 60) || airline0, bag: _aiqCleanStr(x.bag, 40) || bag0 };
  };
  if (Array.isArray(r.legs) && r.legs.length) {
    return r.legs.filter(x => x && typeof x === "object").slice(0, 6).map(x => mk(x, true)).filter(x => x.no || x.from || x.to);
  }
  if (r.type !== "flight") return [];
  const out = [], first = mk(r, false);
  if (first.no || first.from || first.to) out.push(first);
  const noteTxt = [r.note_th, r.note_en].filter(Boolean).join("\n");
  if (noteTxt && typeof parseTicket === "function") {
    parseTicket(noteTxt, d0 || undefined).forEach(x => {
      const f = mk(x, true);
      if (!f.no && !f.from && !f.to) return;
      const dup = out.some(e => (f.no && e.no === f.no && e.date === f.date) || (f.from && f.to && e.from === f.from && e.to === f.to && e.date === f.date));
      if (!dup) out.push(f);
    });
  }
  return out;
}
function aiqExtractBookingItems(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return [];
  const ty = _aiqCleanStr(r.type, 20);
  if (ty === "flight") return aiqExtractFlights(r);
  const num = _aiqCleanStr(r.number, 40), place = _aiqCleanStr(r.place_zh, 120), addr = _aiqCleanStr(r.address_zh, 160), ref = _aiqCleanStr(r.ref, 40), seat = _aiqCleanStr(r.seat, 40);
  const date = _aiqCleanDate(r.date), endDate = _aiqCleanDate(r.end_date), time = _aiqCleanTime(r.time), endTime = _aiqCleanTime(r.end_time);
  const from = _aiqCleanAp(r.from), to = _aiqCleanAp(r.to), note = _aiqCleanStr(typeof LANG !== "undefined" && LANG === "en" && r.note_en ? r.note_en : r.note_th, 300);
  const phone = _aiqCleanStr(r.phone, 40), price = _aiqCleanStr(r.price, 60), freeCancel = _aiqCleanDate(r.free_cancel);
  if (!ty && !date && !num && !place && !ref) return [];
  if (ty === "hotel") return [{ type: "hotel", name: place || num, zh: place, cin: date, cout: endDate, tin: time, tout: endTime, addr, ref: ref || num, room: seat, phone, price, freeCancel, note }];
  if (ty === "train") return [{ type: "train", no: num, from, to, date, dep: time, arr: endTime, seat, ref, price, note }];
  if (ty === "transfer") return [{ type: "transfer", title: place || num || "รถรับส่ง", pickup: from || addr, dropoff: to, date, time, code: ref, phone, price, note }];
  if (ty === "attraction") return [{ type: "ticket", title: place || num || "ตั๋ว/กิจกรรม", place: addr, date, time, code: ref || num, phone, price, note }];
  if (ty === "doc") return [{ type: "doc", title: place || num || "เอกสาร", date, endDate, code: ref, phone, note }];
  return [{ type: "other", title: place || num || "การจอง", date, time, endDate, endTime, addr, code: ref, price, note }];
}
async function aiqReadTicketPhotos(fileList, opts) {
  opts = opts || {};
  const onStatus = opts.onStatus || (() => { }), shouldStop = opts.shouldStop || (() => false), maxFiles = opts.maxFiles || 4;
  if (typeof gated === "function" && gated("ai")) throw { code: "gated" };
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw { code: "offline" };
  if (!cloudOn() || !ACCT || ACCT.demo) throw { code: "sign_in" };
  const files = Array.from(fileList || []).filter(aiqIsImageFile).slice(0, maxFiles);
  if (!files.length) throw { code: "bad_image" };
  const jids = [], errors = [];
  for (let i = 0; i < files.length; i++) {
    if (shouldStop()) return { items: [], rawResults: [], jids, errors, stopped: true };
    onStatus(files.length > 1 ? `กำลังย่อและส่งรูป ${i + 1}/${files.length}…` : "กำลังย่อรูปและส่ง…");
    try { const id = await aiqSubmitPhoto("ticket", files[i]); if (typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id)) jids.push(id); }
    catch (e) { errors.push({ code: (e && e.code) || "failed", name: files[i].name }); }
  }
  if (!jids.length) throw { code: (errors[0] && errors[0].code) || "failed" };
  onStatus(jids.length > 1 ? `Gemini กำลังอ่าน ${jids.length} รูป…` : "Gemini กำลังอ่านรูป…");
  const doneMap = new Map(), errMap = new Map(), sleep = ms => new Promise(r => setTimeout(r, ms));
  for (let round = 0; round < 45; round++) {
    await sleep(round === 0 ? 1500 : 1800);
    if (shouldStop()) return { items: [], rawResults: [], jids, errors, stopped: true };
    const pending = jids.filter(id => !doneMap.has(id) && !errMap.has(id));
    if (!pending.length) break;
    let tok; try { tok = await aiqToken(); } catch (e) { throw { code: (e && e.code) || "sign_in" }; }
    const qIds = pending.map(id => encodeURIComponent(id)).join(",");
    let rows = [];
    try { rows = await sb(`/rest/v1/clip_jobs?select=id,status,result,error,started_at,created_at&id=in.(${qIds})`, { token: tok }); }
    catch (e) { if (e && e.code === "sign_in") throw { code: "sign_in" }; continue; }
    const arr = Array.isArray(rows) ? rows : [];
    const stillQueued = [];
    pending.forEach(id => {
      const j = arr.find(x => x.id === id);
      if (!j) { errMap.set(id, "not_found"); return; }
      if (j.status === "done") doneMap.set(id, j.result || {});
      else if (j.status === "error") errMap.set(id, typeof j.error === "string" ? j.error : "failed");
      else if (j.status === "queued") stillQueued.push(j);
    });
    if (stillQueued.length && typeof aiqRecoverStuck === "function") aiqRecoverStuck(stillQueued);
    const fin = doneMap.size + errMap.size;
    if (fin < jids.length) onStatus(jids.length > 1 ? `Gemini อ่านเสร็จ ${fin}/${jids.length} รูป…` : "Gemini กำลังอ่านรูป… (ราว 5–30 วินาที)");
  }
  const items = [], rawResults = [];
  jids.forEach(id => {
    if (doneMap.has(id)) { const r = doneMap.get(id); rawResults.push({ jid: id, result: r }); items.push(...aiqExtractBookingItems(r)); }
    else if (errMap.has(id)) errors.push({ code: errMap.get(id), jid: id });
    else errors.push({ code: "timeout", jid: id });
  });
  return { items, rawResults, jids, errors };
}
/* หาสถานที่ที่แอปรู้จักจากชื่อจีน (ใช้ข้อมูลและพิกัดของแอป) */
function knownSpot(zh) {
  if (!zh) return null;
  for (const c of Object.keys(SUGGEST)) { const s = SUGGEST[c].find(x => x.zh === zh); if (s) return { tag: s.tag, name: s.name, zh: s.zh, en: s.en || "", desc: s.desc || "", ll: suggestLL(s), city: c }; }
  return findPlacesInText(zh).find(s => s.zh === zh) || null;
}
const aiqPlaces = j => ((j.result && j.result.places) || []).filter((x, i, all) => x && x.zh && all.findIndex(y => y && y.zh === x.zh) === i).slice(0, 30).map(x => {
  const k = knownSpot(x.known) || knownSpot(x.zh);
  return { tag: k ? k.tag : ["see", "eat", "shop", "cafe"].includes(x.tag) ? x.tag : "see", name: k ? k.name : x.zh + (x.en ? " · " + x.en : ""), zh: k ? k.zh : x.zh, en: k ? k.en : x.en || "", desc: k ? k.desc : "", ll: k ? k.ll : null, city: (k && k.city) || (j.result && j.result.city) || "", sure: !!k || x.sure !== false, as: String(x.as || "").slice(0, 60) };
});
function aiqJobsHTML(jobs) {
  if (!jobs.length) return `<p class="mut" style="font-size:15px;margin:6px 0 0">ยังไม่มีงานที่ส่ง</p>`;
  const ST = { queued: ["⏳", "รอคิว"], processing: ["🔄", "กำลังอ่าน"], done: ["✅", "เสร็จแล้ว"], error: ["⚠️", "ไม่สำเร็จ"] };
  return jobs.map(j => {
    const s = ST[j.status] || ["•", j.status], when = new Date(j.created_at), kind = JOB_KIND[j.kind || "clip"] || j.kind;
    const pl = j.status === "done" ? aiqPlaces(j) : [];
    const res = j.status === "done" && j.kind === "menu" ? aiqMenuHTML(j) : j.status === "done" && j.kind === "ticket" ? aiqTicketHTML(j) : j.status === "done" ? (j.kind === "sign" ? aiqSignHTML(j) : aiqLinksHTML(j)) + (pl.length ? pl.map((x, i) => `<div class="aiq-pl"><span><b>${TAGI[x.tag] || ""} ${esc(aiName(x))}</b> <span class="mut">${esc(x.zh !== aiName(x) ? x.zh : x.en)}${x.ll ? "" : " · Amap หาตำแหน่งให้"}</span>${x.sure ? "" : `<br><span class="aiq-warn">⚠️ ตรวจชื่อก่อนเพิ่ม${x.as ? ` (จากคำว่า "${esc(x.as)}")` : ""}</span>`}</span>${addDayHTML(x, j.id + "|" + i)}</div>`).join("") : j.kind === "sign" ? "" : `<p class="mut" style="margin:4px 0 0;font-size:15px">ไม่พบชื่อสถานที่</p>`) : j.status === "error" ? `<p class="mut" style="margin:4px 0 0;font-size:15px">${esc(JOB_ERR(j.error))}</p>` : "";
    return `<div class="aiq-job"><div class="aiq-h"><span>${s[0]} ${kind} · ${s[1]}</span><span class="mut">${when.toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span><button class="aiq-del" data-aiqdel="${esc(j.id)}" aria-label="ลบงานนี้">✕</button></div>${res}</div>`;
  }).join("");
}
async function aiqRefresh() {
  const box = document.getElementById("aiq-jobs"); if (!box) return;
  if (!cloudOn() || !ACCT || ACCT.demo) { box.innerHTML = `<p class="mut" style="font-size:15px;margin:6px 0 0">เข้าสู่ระบบบัญชีออนไลน์เพื่อส่งงานให้ AI</p>`; return; }
  try { AIQ_JOBS = await aiqList(); } catch (e) { box.innerHTML = `<p class="mut" style="font-size:15px;margin:6px 0 0">${esc(AIQ_ERR[e.code] || AIQ_ERR.failed)}</p>`; return; }
  aiqRecoverStuck(AIQ_JOBS);
  if (TKV) tkvRender();
  if (!document.getElementById("aiq-jobs")) return;
  document.getElementById("aiq-jobs").innerHTML = aiqJobsHTML(AIQ_JOBS);
  clearTimeout(AIQ_TIMER);
  if (AIQ_JOBS.some(j => j.status === "queued" || j.status === "processing")) AIQ_TIMER = setTimeout(() => { if (view === "ai" && !document.hidden) aiqRefresh(); }, 3000);
}
async function aiqSend(kind, val) {
  if (gated("ai")) { show("ai"); return; }
  aiWait(kind === "text" ? "📝 ส่งข้อความให้ AI" : (JOB_KIND[kind] || "") + " ส่งให้ AI", kind === "text" ? "กำลังส่ง…" : kind === "clip" ? "กำลังอัปโหลด… (คลิปใหญ่อาจใช้เวลาสักครู่)" : "กำลังย่อรูปและอัปโหลด…");
  const d = document.getElementById("dlg");
  let jid = null;
  try { if (kind === "text") jid = await aiqSubmitText(val); else if (kind === "clip") await aiqSubmitClip(val); else await aiqSubmitPhoto(kind, val); }
  catch (e) {
    const c = (e && e.code) || "failed";
    dlg(`<h3 style="margin-top:0">ส่งไม่สำเร็จ</h3><p style="line-height:1.6;margin:0 0 12px">${esc(AIQ_ERR[c] || AIQ_ERR.failed)}</p><div class="acts">${c === "sign_in" ? `<button class="btn primary" id="aiq-acct" style="--c:var(--accent)">ไปหน้าบัญชี</button>` : ""}<button class="btn" id="aiq-x">ปิด</button></div>`);
    document.getElementById("aiq-x").onclick = () => d.close();
    const ga = document.getElementById("aiq-acct"); if (ga) ga.onclick = () => { d.close(); show("acct"); };
    return;
  }
  if (kind === "text" && jid && TIKTOK_RE.test(val)) return tkViewer(val.match(TIKTOK_RE)[0], jid);   // ลิงก์ TikTok: เปิดคลิปในแอป + AI อ่านไปพร้อมกัน
  d.close(); toast("ส่งแล้ว ผลจะขึ้นในรายการด้านล่าง"); aiqRefresh();
}
document.addEventListener("click", async e => {
  const a = e.target.closest && e.target.closest("[data-aiqadd]");
  if (a) {
    const [id, i] = a.dataset.aiqadd.split("|"), j = (AIQ_JOBS || []).find(x => x.id === id), x = j && aiqPlaces(j)[+i]; if (!x) return;
    S.days[cur].points.push({ tag: x.tag, name: x.name, zh: x.zh, en: x.en, desc: x.desc, ll: x.ll || undefined });
    save(); renderDays(); renderHero(); a.disabled = true; a.textContent = "✓ เพิ่มแล้ว"; toast("เพิ่ม " + aiName(x) + " แล้ว");
    return;
  }
  const del = e.target.closest && e.target.closest("[data-aiqdel]");
  if (del) { del.disabled = true; try { await aiqDelete(del.dataset.aiqdel); } catch (err) { } aiqRefresh(); }
});
/* ----- ผลจากรูป: เมนู / ตั๋ว / ป้าย ----- */
const aiqJob = id => (AIQ_JOBS || []).find(x => x.id === id);
function aiqMenuHTML(j) {
  const it = ((j.result && j.result.items) || []).filter(x => x && (x.zh || x.th)).slice(0, 60);
  if (!it.length) return `<p class="mut" style="margin:4px 0 0;font-size:15px">ไม่พบรายการอาหาร</p>`;
  return it.map((x, i) => {
    const meat = (Array.isArray(x.meat) ? x.meat : []).map(m => MEAT[m]).filter(Boolean).map(tl).join(" · ");
    const sp = Math.max(0, Math.min(3, +x.spicy || 0));
    return `<div class="aiq-pl"><span><b>${esc(LANG === "en" ? (x.en || x.th || x.zh) : (x.th || x.en || x.zh))}</b>${sp ? ` <span class="mn-sp" aria-label="เผ็ดระดับ ${sp}">${"🌶️".repeat(sp)}</span>` : ""}${x.price ? ` <span class="mut">¥${esc(String(x.price).replace(/^¥/, ""))}</span>` : ""}<br><span class="mut">${esc(x.zh || "")}${x.py ? " · " + esc(x.py) : ""}${LANG !== "en" && x.th && x.en ? " · " + esc(x.en) : ""}</span>${(LANG === "en" ? x.desc_en : x.desc) || meat ? `<br><span style="font-size:15px">${esc(LANG === "en" ? (x.desc_en || "") : (x.desc || ""))}${(LANG === "en" ? x.desc_en : x.desc) && meat ? " · " : ""}${meat ? (LANG === "en" ? "Contains " : "มี ") + esc(meat) : ""}</span>` : ""}</span>${x.zh ? `<button class="btn sm" data-mnshow="${esc(j.id)}|${i}">ชี้ให้ร้านดู</button>` : ""}</div>`;
  }).join("") + `<p class="aiq-warn" style="margin:6px 0 0">AI ประเมินจากสูตรทั่วไป ถามร้านก่อนถ้าแพ้อาหาร/ไม่ทานหมู-เนื้อ (ใช้ประโยคในหน้า "พูดจีน")</p>`;
}
const TK_TYPE = { flight: "✈️ เที่ยวบิน", train: "🚄 รถไฟ", hotel: "🏨 ที่พัก", transfer: "🚕 รถรับส่ง", attraction: "🎟️ บัตรเข้าชม", doc: "📑 เอกสาร", other: "🎫 การจอง" };
function aiqTicketHTML(j) {
  const r = j.result || {};
  if (!r.type && !r.date && !r.number && !r.place_zh && !(Array.isArray(r.legs) && r.legs.length)) return `<p class="mut" style="margin:4px 0 0;font-size:15px">อ่านรายละเอียดไม่ได้</p>`;
  const row = (k, v) => v ? `<div class="tk-r"><span class="mut">${k}</span><span>${esc(v)}</span></div>` : "";
  const legs = r.type === "flight" ? aiqExtractFlights(r) : [];
  if (legs.length > 1) {
    return `<div class="tk-box"><b>${TK_TYPE.flight} · ${legs.length} ขา (ต่อเครื่อง)</b>${legs.map((l, i) => `<div class="tk-r"><span class="mut">${i ? "ต่อเครื่องขา " + (i + 1) : "ขา 1"}</span><span><b>${esc(l.no || "-")}</b> ${esc(l.from || "?")} → ${esc(l.to || "?")}${l.date ? " · " + esc(dmyOf(l.date)) : ""}${l.dep ? " " + esc(l.dep) : ""}${l.arr ? "–" + esc(l.arr) : ""}</span></div>`).join("")}${row("รหัสจอง", r.ref)}${row("หมายเหตุ", LANG === "en" && r.note_en ? r.note_en : r.note_th)}
    <button class="btn sm primary" data-tkai="${esc(j.id)}" style="--c:var(--accent);margin-top:6px">+ เพิ่มทั้ง ${legs.length} ขาเข้าทริป</button></div>`;
  }
  return `<div class="tk-box"><b>${TK_TYPE[r.type] || TK_TYPE.other}${r.number ? " " + esc(r.number) : ""}</b>
    ${row("วันที่", [r.date ? dmyOf(r.date) : "", r.time].filter(Boolean).join(" "))}${row("ถึง/สิ้นสุด", [r.end_date ? dmyOf(r.end_date) : "", r.end_time].filter(Boolean).join(" "))}
    ${row("จาก → ถึง", r.from || r.to ? (r.from || "?") + " → " + (r.to || "?") : "")}${row("ที่", r.place_zh)}${row("ที่อยู่", r.address_zh)}${row("ที่นั่ง", r.seat)}${row("รหัสจอง", r.ref)}${row("หมายเหตุ", LANG === "en" && r.note_en ? r.note_en : r.note_th)}
    <button class="btn sm primary" data-tkai="${esc(j.id)}" style="--c:var(--accent);margin-top:6px">+ เพิ่มเข้าทริป</button></div>`;
}
/* ลิงก์ TikTok ที่ AI อ่านคำบรรยายให้: ปุ่มเปิดคลิปต้นฉบับ (ไม่ได้โหลดวิดีโอ) */
function aiqLinksHTML(j) {
  const ls = (j.result && Array.isArray(j.result.links) ? j.result.links : []).filter(l => l && /^https:\/\/(www\.|vt\.|vm\.)?tiktok\.com\//.test(l.url || "")).slice(0, 3);
  if (!ls.length) return "";
  return `<div class="aiq-links">${ls.map(l => `${tkId(l.url) ? `<button class="btn sm" data-tkv="${esc(j.id)}|${esc(l.url)}">▶ ดูคลิปในแอป</button>` : ""}<a class="btn sm" href="${esc(l.url)}" target="_blank" rel="noopener">เปิดใน TikTok${l.author ? " · " + esc(l.author) : ""}</a>`).join("")}</div>${ls.some(l => l.ok === false) ? `<p class="aiq-warn" style="margin:4px 0 0">TikTok ไม่ส่งคำบรรยายให้ อ่านจากลิงก์อย่างเดียวไม่ได้ · วางคำบรรยายใต้คลิปลงในช่องข้อความก่อน (เร็วและแม่นที่สุด) · ถ้ายังไม่พอ ค่อยแคปหน้าจอหรือบันทึกวิดีโอแล้วแชร์ไฟล์เข้ามา</p>` : ""}`;
}
const TIKTOK_RE = /https?:\/\/(www\.|vt\.|vm\.|m\.)?tiktok\.com\/\S+/i;
function aiqSignHTML(j) {
  const r = j.result || {}, tx = (Array.isArray(r.texts) ? r.texts : []).slice(0, 8);
  return `${(LANG === "en" && r.en ? r.en : r.th) ? `<p style="margin:4px 0 2px;font-size:15px"><b>แปล:</b> ${esc(LANG === "en" && r.en ? r.en : r.th)}</p>` : ""}${tx.length ? `<p class="mut" style="margin:0 0 4px;font-size:15px">${tx.map(esc).join(" · ")}</p>` : ""}`;
}
/* เพิ่มตั๋วเข้าทริป: เที่ยวบิน (รองรับต่อเครื่อง legs[]) → รายการเที่ยวบิน (+สนามบินในวันบิน) อื่นๆ → รายการจอง */
function aiqAddFlightLegs(r) {
  const placed = [], mk = x => ({ no: String(x.number || x.no || "").replace(/\s+/g, "").toUpperCase(), date: x.date || r.date || "", from: String(x.from || "").toUpperCase().slice(0, 3), to: String(x.to || "").toUpperCase().slice(0, 3), dep: x.time || x.dep || "", arr: x.end_time || x.arr || "", termD: String(x.term_d || x.termD || "").toUpperCase(), termA: String(x.term_a || x.termA || "").toUpperCase(), gate: String(x.gate || "").toUpperCase(), seat: x.seat || "", pnr: x.ref || x.pnr || r.ref || "" });
  r.legs.filter(x => x && (x.number || x.no || x.from)).map(mk).forEach(n => { const old = n.no && S.flights.find(f => f.no === n.no && f.date === n.date); if (old) { const m = Object.assign({}, old); Object.keys(n).forEach(k => { if (n[k]) m[k] = n[k]; }); flApply(old, m); placed.push(old); } else { S.flights.push(n); placed.push(n); } });
  const a = typeof addFlightsToDays === "function" ? addFlightsToDays(placed.filter(n => /^[A-Z]{3}$/.test(n.from) && /^[A-Z]{3}$/.test(n.to))) : 0;
  return "เพิ่ม " + placed.length + " เที่ยวบิน (รวมต่อเครื่อง) แล้ว" + (a ? " และใส่สนามบินลงวันบิน" : "");
}
function aiqAddTicket(r) {
  const when = [r.date ? dmyOf(r.date) : "", r.time].filter(Boolean).join(" ");
  if (r.type === "flight" && Array.isArray(r.legs) && r.legs.length > 1) return aiqAddFlightLegs(r);
  if (r.type === "flight" && (r.number || r.from)) {
    const n = { no: String(r.number || "").replace(/\s+/g, "").toUpperCase(), date: r.date || "", from: String(r.from || "").toUpperCase().slice(0, 3), to: String(r.to || "").toUpperCase().slice(0, 3), dep: r.time || "", arr: r.end_time || "", seat: r.seat || "", pnr: r.ref || "" };
    const old = n.no && S.flights.find(f => f.no === n.no && f.date === n.date);
    if (old) { const m = Object.assign({}, old); Object.keys(n).forEach(k => { if (n[k]) m[k] = n[k]; }); flApply(old, m); } else S.flights.push(n);
    const added = typeof addFlightsToDays === "function" && /^[A-Z]{3}$/.test(n.from) && /^[A-Z]{3}$/.test(n.to) ? addFlightsToDays([old || n]) : 0;
    return "เพิ่มเที่ยวบิน " + (n.no || "") + " แล้ว" + (added ? " และใส่สนามบินลงวันบิน" : "");
  }
  if (r.type === "hotel" && typeof brSaveHotel === "function" && (r.place_zh || r.number)) {
    const n = brSaveHotel({ name: r.place_zh || "", cin: r.date || "", cout: r.end_date || "", tin: r.time || "", addr: r.address_zh || "", ref: r.ref || r.number || "", room: "" }, true);
    return "เพิ่มที่พักแล้ว" + (n ? " และใส่เป็นที่พักของ " + n + " วัน" : " (แท็บกระเป๋า)");
  }
  const t = [TK_TYPE[r.type] || TK_TYPE.other, r.number, r.place_zh, r.from || r.to ? (r.from || "?") + " → " + (r.to || "?") : "", r.seat ? "ที่นั่ง " + r.seat : "", r.ref ? "รหัส " + r.ref : "", r.end_date ? "ถึง " + dmyOf(r.end_date) : ""].filter(Boolean).join(" · ");
  S.bookings.push({ d: when, t });
  return "เพิ่มในรายการจองแล้ว (แท็บกระเป๋า)";
}
document.addEventListener("click", e => {
  const m = e.target.closest && e.target.closest("[data-mnshow]");
  if (m) {
    const [id, i] = m.dataset.mnshow.split("|"), j = aiqJob(id), x = j && j.result && j.result.items && j.result.items[+i]; if (!x) return;
    dlg(`<div class="mn-big"><div class="mn-zh">我要这个：</div><div class="mn-dish">${esc(x.zh)}</div><div class="mut">${esc(x.py || "")}</div><div style="margin-top:10px;font-size:15px">ขอสั่งอันนี้: ${esc(x.th || x.en || "")}</div></div><div class="acts" style="margin-top:12px"><button class="btn" id="mn-x">ปิด</button></div>`);
    document.getElementById("mn-x").onclick = () => document.getElementById("dlg").close();
    return;
  }
  const k = e.target.closest && e.target.closest("[data-tkai]");
  if (k) { const j = aiqJob(k.dataset.tkai); if (!j || !j.result) return; const msg = aiqAddTicket(j.result); save(); renderAll(); k.disabled = true; k.textContent = "✓ เพิ่มแล้ว"; toast(msg); }
});
/* ----- รับของที่ "แชร์" เข้าแอป (Android: แกลเลอรี/TikTok/Files → แชร์ → Wanla) -----
   คลิป → ถามแล้วส่งให้ AI อ่าน · รูป → เลือกว่าเป็นเมนู/ตั๋ว/ป้าย · ข้อความ/ลิงก์ → วางในช่องรีวิว */
function shareInConfirmClip(file) {
  const mb = (file.size / 1048576).toFixed(1);
  dlg(`<h3 style="margin-top:0">🎬 ส่งคลิปนี้ให้ AI อ่าน?</h3><p style="margin:0 0 8px;line-height:1.6">${esc(file.name)} · ${mb} MB</p><p class="mut" style="font-size:15px;margin:0 0 12px;line-height:1.55">อัปโหลดเฉพาะคลิปที่คุณถ่ายเองหรือมีสิทธิ์ใช้ · ไม่เกิน 3 นาที / 50 MB · คลิปถูกลบทันทีหลังอ่าน</p><div class="acts"><button class="btn primary" id="si-ok" style="--c:var(--accent)">ส่งให้ AI อ่าน</button><button class="btn" id="si-x">ยกเลิก</button></div>`);
  const d = document.getElementById("dlg");
  document.getElementById("si-x").onclick = () => d.close();
  document.getElementById("si-ok").onclick = () => aiqSend("clip", file);
}
function shareInPickPhoto(file) {
  dlg(`<h3 style="margin-top:0">📷 ให้ AI ช่วยอะไรกับรูปนี้?</h3><div class="aiq-photo"><button class="btn" data-sik="menu"><i>🍜</i>แปลเมนู</button><button class="btn" data-sik="ticket"><i>🎫</i>อ่านตั๋ว/ใบจอง</button><button class="btn" data-sik="sign"><i>🔍</i>ป้ายนี้คืออะไร</button></div><div class="acts" style="margin-top:10px"><button class="btn ghost" id="si-x">ยกเลิก</button></div>`);
  const d = document.getElementById("dlg");
  document.getElementById("si-x").onclick = () => d.close();
  d.querySelectorAll("[data-sik]").forEach(b => b.onclick = () => aiqSend(b.dataset.sik, file));
}
async function shareInHandle(x) {
  if (!x || (!x.path && !x.text && !x.error)) return;
  show("ai");
  if (x.error) return toast(x.error === "too_big" ? "ไฟล์ใหญ่เกินไป (คลิปไม่เกิน 50 MB)" : "เปิดไฟล์ที่แชร์มาไม่ได้");
  if (x.path) {
    let blob; try { blob = await (await fetch(CAP.convertFileSrc("file://" + x.path))).blob(); } catch (e) { return toast("เปิดไฟล์ที่แชร์มาไม่ได้"); }
    const type = x.type && !/\*/.test(x.type) ? x.type : blob.type || "";
    const file = new File([blob], x.name || "shared", { type });
    if (/^video\//.test(type)) return shareInConfirmClip(file);
    if (/^image\//.test(type)) return shareInPickPhoto(file);
    return toast("ไฟล์ชนิดนี้ยังไม่รองรับ");
  }
  if (x.text && TIKTOK_RE.test(x.text)) {
    const link = x.text.match(TIKTOK_RE)[0];
    dlg(`<h3 style="margin-top:0">🎬 ให้ AI อ่านคลิป TikTok นี้?</h3><p class="mut" style="margin:0 0 8px;font-size:15px;word-break:break-all">${esc(link)}</p><p style="margin:0 0 12px;line-height:1.6;font-size:15px">AI จะอ่านคำบรรยายใต้คลิปแล้วหาชื่อสถานที่ให้ (ไม่ได้ดูวิดีโอ) ถ้าอยากให้อ่านป้ายและเสียงในคลิปด้วย ให้บันทึกวิดีโอแล้วแชร์ไฟล์เข้ามา</p><div class="acts"><button class="btn primary" id="si-ok" style="--c:var(--accent)">อ่านคำบรรยาย</button><button class="btn" id="si-x">ยกเลิก</button></div>`);
    const d = document.getElementById("dlg");
    document.getElementById("si-x").onclick = () => d.close();
    document.getElementById("si-ok").onclick = () => aiqSend("text", String(x.text).slice(0, 6000));
    return;
  }
  if (x.text) {
    const ta = document.getElementById("tk-t");
    if (ta) { ta.value = String(x.text).slice(0, 6000); ta.scrollIntoView({ block: "center" }); }
    toast(/tiktok\.com|xhslink|xiaohongshu/i.test(x.text) ? "วางลิงก์แล้ว · ถ้าอ่านไม่ได้ ให้วางคำบรรยายใต้คลิปแทน · ยังไม่พอค่อยแชร์ไฟล์วิดีโอเข้ามา" : "วางข้อความที่แชร์มาแล้ว กด \"ให้ AI อ่านละเอียด\"");
  }
}
addEventListener("load", () => {
  if (typeof isNative === "undefined" || !isNative || !CAP) return;
  const SI = CAP.registerPlugin ? CAP.registerPlugin("ShareIn") : plug("ShareIn"); if (!SI) return;
  try { SI.addListener("shared", shareInHandle); SI.take().then(shareInHandle).catch(() => { }); } catch (e) { }
});
/* ----- ดูคลิป TikTok ในแอป (ตัวเล่นทางการของ TikTok) + อ่านไปพร้อมดู -----
   TikTok ไม่ส่งคำบรรยายคลิปให้ และ AI ดูภาพ/เสียงในตัวเล่นไม่ได้ (TikTok ไม่อนุญาต)
   วิธีอ่านไปพร้อมดู: เห็นชื่อร้าน/ป้ายในคลิป → แคปหน้าจอ → กด "ส่งภาพแคป" ใต้คลิป → AI อ่านแล้วขึ้นสถานที่ใต้คลิปเลย */
let TKV = null;   // { jobId, url, id, shots: [jobId ของภาพแคป] }
const tkId = u => { const m = String(u || "").match(/\/video\/(\d{6,})/) || String(u || "").match(/\/player\/v1\/(\d{6,})/); return m ? m[1] : null; };
const aiqPlaceRows = j => aiqPlaces(j).map((x, i) => `<div class="aiq-pl"><span><b>${TAGI[x.tag] || ""} ${esc(aiName(x))}</b> <span class="mut">${esc(x.zh !== aiName(x) ? x.zh : x.en)}${x.ll ? "" : " · Amap หาตำแหน่งให้"}</span>${x.sure ? "" : `<br><span class="aiq-warn">⚠️ ตรวจชื่อก่อนเพิ่ม${x.as ? ` (จากคำว่า "${esc(x.as)}")` : ""}</span>`}</span>${addDayHTML(x, j.id + "|" + i)}</div>`).join("");
const tkvWait = t => `<div class="ai-wait"><span class="ai-spin" aria-hidden="true"></span><span>${t}</span></div>`;
function tkViewer(url, jobId) {
  TKV = { jobId, url, id: tkId(url), shots: [] };
  dlg(`<h3 style="margin-top:0">🎬 คลิป TikTok</h3><div id="tkv-player" class="tkv-player"></div>
    <div class="tkv-shot"><label class="btn sm primary" style="--c:var(--accent)">📸 ส่งภาพแคปจากคลิปให้ AI อ่าน<input type="file" accept="image/*" id="tkv-file" hidden></label>
    <span class="mut">เห็นชื่อร้าน ป้าย หรือซับที่บอกสถานที่: แคปหน้าจอแล้วกดปุ่มนี้ ทำได้หลายรูป</span></div>
    <div class="flab" style="margin-top:10px">🤖 สถานที่ที่ AI เจอ</div><div id="tkv-places"></div>
    <p class="mut" style="font-size:15px;margin:8px 0 0;line-height:1.55">วางคำบรรยาย: คัดลอกข้อความใต้คลิปมาวางในช่องรีวิวก่อน เร็วและแม่นที่สุด · อยากให้ AI ดูทั้งคลิป (ป้าย + เสียงพูด): บันทึกวิดีโอใน TikTok แล้วแชร์ไฟล์เข้า Wanla · ในจีนต้องใช้ VPN ถึงจะเล่นคลิป TikTok ได้</p>
    <div class="acts" style="margin-top:10px"><a class="btn" href="${esc(url)}" target="_blank" rel="noopener">เปิดใน TikTok</a><button class="btn" id="tkv-x">ปิด</button></div>`);
  document.getElementById("tkv-x").onclick = () => { TKV = null; document.getElementById("dlg").close(); };
  document.getElementById("tkv-file").onchange = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f || !TKV) return;
    const box = document.getElementById("tkv-places"), tmp = document.createElement("div"); tmp.innerHTML = tkvWait("กำลังส่งภาพแคป…"); box.prepend(tmp);
    try { const id = await aiqSubmitPhoto("sign", f); if (TKV) TKV.shots.push(id); toast("ส่งภาพแล้ว AI กำลังอ่าน"); }
    catch (err) { toast(AIQ_ERR[err && err.code] || AIQ_ERR.failed); }
    tmp.remove(); aiqRefresh();
  };
  tkvRender(); aiqRefresh();
}
function tkvRender() {
  if (!TKV) return;
  const pl = document.getElementById("tkv-player"), box = document.getElementById("tkv-places");
  if (!pl || !box) { TKV = null; return; }
  const find = id => (AIQ_JOBS || []).find(x => x.id === id), j = find(TKV.jobId);
  const links = j && j.result && Array.isArray(j.result.links) ? j.result.links : [];
  const link = links.find(l => l && tkId(l.url)) || null, done = j && (j.status === "done" || j.status === "error");
  if (!TKV.id && link) TKV.id = tkId(link.url);
  if (TKV.id && !pl.querySelector("iframe")) pl.innerHTML = `<iframe src="https://www.tiktok.com/player/v1/${TKV.id}?description=1&music_info=1&rel=0" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen title="คลิป TikTok"></iframe>`;
  else if (!TKV.id) pl.innerHTML = done ? `<p class="mut" style="margin:0">เปิดคลิปในแอปไม่ได้ (คลิปส่วนตัวหรือถูกลบ) ลองกด "เปิดใน TikTok"</p>` : tkvWait("กำลังเปิดคลิป… (รอ AI ของ Wanla หาลิงก์เต็ม)");
  const parts = [];
  TKV.shots.slice().reverse().forEach((sid, n) => {
    const s = find(sid), lab = `<div class="tkv-lab">📸 ภาพแคป ${TKV.shots.length - n}</div>`;
    if (!s || s.status === "queued" || s.status === "processing") parts.push(lab + tkvWait("AI กำลังอ่านภาพแคป… (ราว 5–30 วินาที)"));
    else if (s.status === "error") parts.push(lab + `<p class="mut" style="margin:2px 0 0;font-size:15px">${esc(JOB_ERR(s.error))}</p>`);
    else { const rows = aiqPlaceRows(s); parts.push(lab + aiqSignHTML(s) + (rows || `<p class="mut" style="margin:2px 0 0;font-size:15px">ไม่พบชื่อสถานที่ในภาพนี้</p>`)); }
  });
  if (j && j.status === "done") { const rows = aiqPlaceRows(j); if (rows) parts.push(`<div class="tkv-lab">📝 จากข้อความที่แชร์มา</div>` + rows); }
  else if (!done) parts.push(tkvWait("กำลังเตรียมคลิป…"));
  box.innerHTML = parts.length ? parts.join("") : `<p class="mut" style="margin:4px 0 0;font-size:15px">ยังไม่มี · ดูคลิปแล้วแคปหน้าจอตอนเห็นชื่อสถานที่ แล้วกด "📸 ส่งภาพแคป" ด้านบน</p>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-tkv]"); if (!b) return;
  const i = b.dataset.tkv.indexOf("|"); tkViewer(b.dataset.tkv.slice(i + 1), b.dataset.tkv.slice(0, i));
});
/* ----- เพิ่มสถานที่จากผล AI: แนะนำวันที่เหมาะสุดให้เลย + ปุ่ม ▾ เลือกวันอื่น -----
   เทียบระยะจากที่ใหม่ไปถึงสถานที่/ที่พักเดิมของแต่ละวัน วันที่ใกล้สุดคือวันที่แนะนำ
   ถ้าที่ใหม่ไม่มีพิกัด: เลือกวันในเมืองเดียวกันที่มีที่เที่ยวน้อยสุด แล้วแทรกในตำแหน่งที่อ้อมน้อยสุดของวันนั้น */
const PICKS = new Map();
function dayFit(p) {
  return S.days.map((d, di) => {
    const pts = [d.start, ...d.points, d.end].filter(x => x && x.ll && x.kind !== "air");
    let best = null;
    if (p.ll) pts.forEach(x => { const k = km(p.ll, x.ll); if (!best || k < best.km) best = { km: k, near: x }; });
    return { di, km: best ? best.km : null, near: best ? best.near : null, city: dayCity(di), n: d.points.filter(x => !x.kind || x.kind === "stop").length };
  });
}
function suggestDay(p) {
  const f = dayFit(p), close = f.filter(x => x.km != null && x.km < 25).sort((a, b) => a.km - b.km);
  const near = close.length ? close.filter(x => x.km <= close[0].km + 0.5).sort((a, b) => a.n - b.n || a.km - b.km)[0] : null;   // ใกล้พอๆ กัน → เลือกวันที่ว่างกว่า
  if (near) return { di: near.di, why: `ใกล้ ${aiName(near.near)} ${fmtKm(near.km)}` };
  const same = p.city ? f.filter(x => x.city === p.city).sort((a, b) => a.n - b.n)[0] : null;
  if (same) return { di: same.di, why: `วันใน${(CITIES[p.city] || {}).th || "เมืองนี้"} ที่ยังว่างสุด` };
  if (p.city && CITIES[p.city]) return { di: cur, why: `ทริปนี้ไม่มีวันใน${CITIES[p.city].th}` };
  return { di: cur, why: "" };
}
/* แทรกในลำดับที่ทำให้ระยะทางทั้งวันเพิ่มน้อยที่สุด (ไม่มีพิกัด = ต่อท้าย) */
function bestSlot(day, ll) {
  const pts = day.points; if (!ll) return pts.length;
  const at = i => i < 0 ? day.start && day.start.ll : i >= pts.length ? day.end && day.end.ll : pts[i].ll;
  let bi = pts.length, bc = Infinity;
  for (let i = 0; i <= pts.length; i++) {
    if (pts[i - 1] && pts[i - 1].kind === "air" && i < pts.length) continue;   // ไม่แทรกหลังสนามบินขาออก
    const a = at(i - 1), b = at(i), c = (a ? km(a, ll) : 0) + (b ? km(ll, b) : 0) - (a && b ? km(a, b) : 0);
    if (c <= bc) { bc = c; bi = i; }
  }
  return bi;
}
function addPlaceToDay(p, di) {
  const day = S.days[di]; if (!day) return;
  const i = bestSlot(day, p.ll);
  day.points.splice(i, 0, { tag: p.tag || "see", name: p.name, zh: p.zh, en: p.en || "", desc: p.desc || "", ll: p.ll || undefined });
  save(); renderDays(); renderHero();
  toast(`เพิ่ม ${aiName(p)} ไว้ DAY ${day.no} ลำดับที่ ${day.points.slice(0, i + 1).filter(x => !x.kind || x.kind === "stop").length}`);
}
function addDayHTML(p, key) {
  PICKS.set(key, p);
  const s = suggestDay(p);
  return `<span class="addday"><span class="addday-row"><button class="btn sm primary" style="--c:var(--accent)" data-addto="${esc(key)}|${s.di}">+ DAY ${esc(S.days[s.di].no)}</button><button class="btn sm addday-more" data-addpick="${esc(key)}" aria-label="เลือกวันอื่น" aria-expanded="false">▾</button></span>${s.why ? `<span class="addday-why">${esc(s.why)}</span>` : ""}</span>`;
}
function dayPickHTML(key) {
  const p = PICKS.get(key); if (!p) return "";
  const s = suggestDay(p);
  return `<div class="daypick">${dayFit(p).map(f => {
    const d = S.days[f.di], info = f.km != null ? `ใกล้สุด ${fmtKm(f.km)} จาก ${aiName(f.near)}` : (CITIES[f.city] || {}).th || "";
    return `<button class="dp-b ${f.di === s.di ? "on" : ""}" data-addto="${esc(key)}|${f.di}"><b>DAY ${esc(d.no)}</b> ${esc(d.title || "")}${f.di === s.di ? " ⭐ แนะนำ" : ""}<span>${esc(info)} · ${f.n} ที่</span></button>`;
  }).join("")}</div>`;
}
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-addto],[data-addpick]"); if (!t) return;
  if (t.dataset.addpick) {
    const row = t.closest(".aiq-pl, .nv-row"), open = row && row.nextElementSibling && row.nextElementSibling.classList.contains("daypick");
    document.querySelectorAll(".daypick").forEach(x => x.remove()); document.querySelectorAll("[data-addpick]").forEach(x => x.setAttribute("aria-expanded", "false"));
    if (row && !open) { row.insertAdjacentHTML("afterend", dayPickHTML(t.dataset.addpick)); t.setAttribute("aria-expanded", "true"); }
    return;
  }
  const k = t.dataset.addto, i = k.lastIndexOf("|"), key = k.slice(0, i), di = +k.slice(i + 1), p = PICKS.get(key); if (!p) return;
  addPlaceToDay(p, di);
  const pick = t.closest(".daypick"), row = pick ? pick.previousElementSibling : t.closest(".aiq-pl, .nv-row");
  if (pick) pick.remove();
  const main = row && row.querySelector(".addday-row .btn.primary"); if (main) { main.disabled = true; main.textContent = "✓ DAY " + S.days[di].no; }
});