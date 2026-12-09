/* ===== พยากรณ์อากาศประจำวัน ตามที่เที่ยวที่ไปวันนั้น (Open-Meteo ฟรี ไม่ต้องใช้คีย์) =====
   - วันที่อยู่ในช่วง 16 วันข้างหน้า = พยากรณ์จริง
   - ไกลกว่านั้น = ค่าเฉลี่ยวันเดียวกันย้อนหลัง 5 ปี (ใช้คาดการณ์คร่าวๆ ว่าควรเตรียมเสื้อผ้าแบบไหน)
   - เก็บผลไว้ในเครื่อง เปิดดูตอนออฟไลน์ได้ (ข้อมูลล่าสุดที่โหลดไว้) */
const WX_KEY = "cd-wx-v1", WX_FC_TTL = 3 * 3600e3, WX_NORM_TTL = 30 * 86400e3;
let WX = {}; try { WX = JSON.parse(localStorage.getItem(WX_KEY)) || {}; } catch (e) { WX = {}; }
const wxSave = () => { try { localStorage.setItem(WX_KEY, JSON.stringify(WX)); } catch (e) { } };
const WX_CODE = c => c == null ? ["🌡️", ""] : c === 0 ? ["☀️", "แจ่มใส"] : c <= 2 ? ["🌤️", "มีเมฆบางส่วน"] : c === 3 ? ["☁️", "เมฆมาก"] : c <= 48 ? ["🌫️", "หมอก"] : c <= 57 ? ["🌦️", "ฝนปรอย"] : c <= 67 ? ["🌧️", "ฝน"] : c <= 77 ? ["🌨️", "หิมะ"] : c <= 82 ? ["🌧️", "ฝนเป็นช่วง"] : c <= 86 ? ["🌨️", "หิมะเป็นช่วง"] : ["⛈️", "พายุฝนฟ้าคะนอง"];

/* จุดที่จะดูอากาศของวัน: จุดแรกที่มีพิกัด + จุดที่ไกลจากจุดแรกเกิน 50 กม. (เช่น ขึ้นเขาแล้วกลับเมือง) วันบินใช้ปลายทาง */
function wxPlaces(di) {
  const day = S.days[di]; if (!day) return [];
  const seq = sequence(day).filter(p => p.ll);
  if (!seq.length) { const ci = CITIES[tripCity()]; return ci ? [{ ll: ci.center, name: ci.th }] : []; }
  const name = p => String(p.name).split(" · ")[0];
  const W = p => GEO.gcj2wgs(p.ll);
  if (seq.some(p => p.leg === "flight")) { const last = seq[seq.length - 1]; return [{ ll: W(last), name: name(last) }]; }
  const first = seq.find(p => p.kind === "stop") || seq[0];
  let far = null, fd = 0; seq.forEach(p => { const d = km(first.ll, p.ll); if (d > fd) { fd = d; far = p; } });
  const out = [{ ll: W(first), name: name(first) }];
  if (far && fd > 50) out.push({ ll: W(far), name: name(far) });
  return out;
}
/* รวมจุดที่อยู่ห่างกันไม่เกิน 15 กม. เป็นพื้นที่เดียว (ลดจำนวนครั้งที่ดึงข้อมูล) ภูเขาไกลจากเมืองยังแยกพื้นที่ */
function wxCell(ll) {
  WX._cells = WX._cells || [];
  const c = WX._cells.find(x => km(x, ll) < 15); if (c) return c;
  const n = [+ll[0].toFixed(3), +ll[1].toFixed(3)]; WX._cells.push(n); return n;
}
const wxKey = (ll, date) => { const c = wxCell(ll); return c[1].toFixed(3) + "," + c[0].toFixed(3) + "|" + date; };
const todayISO = () => isoOf(new Date());
const daysFromToday = iso => Math.round((parseISO(iso) - parseISO(todayISO())) / 86400e3);

const wxTz = ll => ((typeof COUNTRIES !== "undefined" && COUNTRIES[countryOfLL(ll)]) || { tz: "Asia/Shanghai" }).tz;   // เขตเวลาของประเทศที่พิกัดอยู่
async function wxFetchForecast(ll, dates) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${ll[1].toFixed(3)}&longitude=${ll[0].toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=${encodeURIComponent(wxTz(ll))}&start_date=${dates[0]}&end_date=${dates[dates.length - 1]}`;
  const j = await (await fetch(u)).json(); const d = j.daily || {};
  (d.time || []).forEach((t, i) => { WX[wxKey(ll, t)] = { k: "fc", ts: Date.now(), code: d.weather_code[i], hi: d.temperature_2m_max[i], lo: d.temperature_2m_min[i], pop: d.precipitation_probability_max[i] }; });
}
async function wxFetchNormals(ll, dates) {   // ค่าเฉลี่ย 5 ปีย้อนหลังของวันเดียวกัน
  const acc = {}; dates.forEach(t => acc[t] = { hi: [], lo: [], wet: 0, snow: 0, n: 0, codes: {} });
  const y0 = parseISO(dates[0]).getFullYear(), span = dates.length;
  for (let back = 1; back <= 5; back++) {
    const s = parseISO(dates[0]); s.setFullYear(y0 - back); const e = new Date(s); e.setDate(e.getDate() + span - 1);
    const u = `https://archive-api.open-meteo.com/v1/archive?latitude=${ll[1].toFixed(3)}&longitude=${ll[0].toFixed(3)}&start_date=${isoOf(s)}&end_date=${isoOf(e)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum&timezone=${encodeURIComponent(wxTz(ll))}`;
    try {
      const d = ((await (await fetch(u)).json()).daily) || {};
      (d.time || []).forEach((_, i) => {
        const a = acc[dates[i]]; if (!a || d.temperature_2m_max[i] == null) return;
        a.hi.push(d.temperature_2m_max[i]); a.lo.push(d.temperature_2m_min[i]); a.n++;
        if ((d.precipitation_sum[i] || 0) >= 1) a.wet++; if ((d.snowfall_sum[i] || 0) > 0) a.snow++;
        const c = d.weather_code[i]; a.codes[c] = (a.codes[c] || 0) + 1;
      });
    } catch (e) { }
  }
  const avg = x => x.reduce((s, v) => s + v, 0) / x.length;
  dates.forEach(t => {
    const a = acc[t]; if (!a.n) return;
    const code = +Object.entries(a.codes).sort((x, y) => y[1] - x[1])[0][0];
    WX[wxKey(ll, t)] = { k: "norm", ts: Date.now(), code, hi: avg(a.hi), lo: avg(a.lo), pop: Math.round(a.wet / a.n * 100), snow: Math.round(a.snow / a.n * 100), n: a.n };
  });
}
/* โหลดอากาศทุกวันของทริป (เฉพาะที่ยังไม่มี/หมดอายุ) แล้วเรียก onDone */
let wxBusy = null;
function loadWeather(onDone) {
  if (wxBusy) return wxBusy.then(onDone);
  if (navigator.onLine === false) return Promise.resolve().then(onDone);
  const need = {};   // ll -> { fc:[dates], norm:[dates] }
  S.days.forEach((_, di) => {
    const iso = tripISO(di), dd = daysFromToday(iso); if (dd < -1) return;
    wxPlaces(di).forEach(p => {
      const c = WX[wxKey(p.ll, iso)], kind = dd <= 15 ? "fc" : "norm";
      const fresh = c && c.k === kind && Date.now() - c.ts < (kind === "fc" ? WX_FC_TTL : WX_NORM_TTL);
      if (fresh) return;
      const cell = wxCell(p.ll), k = cell.join(","); need[k] = need[k] || { ll: cell, fc: [], norm: [] }; if (!need[k][kind].includes(iso)) need[k][kind].push(iso);
    });
  });
  const jobs = Object.values(need).flatMap(n => {
    const j = [];
    if (n.fc.length) { n.fc.sort(); j.push(wxFetchForecast(n.ll, n.fc).catch(() => { })); }
    if (n.norm.length) {
      n.norm.sort(); const all = []; for (let d = parseISO(n.norm[0]); isoOf(d) <= n.norm[n.norm.length - 1]; d.setDate(d.getDate() + 1)) all.push(isoOf(d));
      j.push(wxFetchNormals(n.ll, all).catch(() => { }));
    }
    return j;
  });
  if (!jobs.length) return Promise.resolve().then(onDone);
  wxBusy = Promise.all(jobs).then(() => { wxSave(); wxBusy = null; });
  return wxBusy.then(onDone);
}

/* คำแนะนำการแต่งตัว */
function wxTip(w) {
  const t = [];
  if (w.lo <= -5) t.push("หนาวจัด: ฮีทเทค + เสื้อโค้ทหนา ถุงมือ หมวก ผ้าพันคอ");
  else if (w.lo <= 3) t.push("หนาว: เสื้อกันหนาวหนา ถุงมือ");
  else if (w.lo <= 12) t.push("เย็น: เสื้อกันหนาว/แจ็กเก็ต");
  else if (w.hi >= 32) t.push("ร้อน: เสื้อบาง ดื่มน้ำเยอะ");
  if ((w.snow || 0) >= 30 || (w.code >= 71 && w.code <= 86)) t.push("อาจมีหิมะ รองเท้ากันลื่น");
  else if ((w.pop || 0) >= 50) t.push("พกร่ม");
  return t.join(" · ");
}
/* HTML ของวัน (จากข้อมูลที่โหลดไว้) */
function weatherHTML(di) {
  const iso = tripISO(di), places = wxPlaces(di); if (!places.length) return "";
  const rows = places.map(p => ({ p, w: WX[wxKey(p.ll, iso)] })).filter(x => x.w);
  if (!rows.length) return navigator.onLine === false ? "" : `<div class="wx wx-load">🌡️ กำลังโหลดอากาศ…</div>`;
  const r = x => Math.round(x);
  const norm = rows.some(x => x.w.k === "norm");
  return `<div class="wx">${rows.map(({ p, w }) => {
    const [ic, txt] = WX_CODE(w.code), tip = wxTip(w);
    return `<div class="wx-row"><span class="wx-ic">${ic}</span><div class="wx-b"><div><b>${r(w.lo)}° – ${r(w.hi)}°C</b> ${txt}${w.pop != null ? ` · ${w.k === "norm" ? "มีฝน" : "โอกาสฝน"} ${w.pop}%` : ""}${rows.length > 1 ? ` <span class="mut">· ${esc(p.name)}</span>` : ""}</div>${tip ? `<div class="wx-tip">👕 ${tip}</div>` : ""}</div></div>`;
  }).join("")}<div class="wx-src">${norm ? "ค่าเฉลี่ยวันเดียวกันย้อนหลัง 5 ปี (ยังไกลเกินพยากรณ์ จะเปลี่ยนเป็นพยากรณ์จริงเมื่อเหลือไม่ถึง 16 วัน)" : "พยากรณ์จาก Open-Meteo อัปเดต " + new Date(rows[0].w.ts).toLocaleString(typeof LANG !== "undefined" && LANG === "en" ? "en-GB" : "th-TH", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })}</div></div>`;
}
const wxIcon = di => { const p = wxPlaces(di)[0]; const w = p && WX[wxKey(p.ll, tripISO(di))]; return w ? WX_CODE(w.code)[0] + Math.round(w.hi) + "°" : ""; };

/* พยากรณ์แบบย่อ: ไอคอนอากาศ (แดด/เมฆ/ฝน/หิมะ) + อุณหภูมิ ต่อท้ายชื่อวัน/เมือง · แตะดูรายละเอียดและคำแนะนำเสื้อผ้า */
function wxPill(di) {
  let iso, places; try { iso = tripISO(di); places = wxPlaces(di); } catch (e) { return ""; }
  if (!places.length) return "";
  const w = WX[wxKey(places[0].ll, iso)];
  if (!w) return navigator.onLine === false ? "" : `<span class="wx-pill load">🌡️ …</span>`;
  const [ic, txt] = WX_CODE(w.code), r = Math.round;
  return `<button class="wx-pill" data-wxd="${di}" aria-label="อากาศ ${esc(txt)} ${r(w.lo)} ถึง ${r(w.hi)} องศา แตะดูรายละเอียด"><span class="wx-i">${ic}</span>${r(w.lo)}–${r(w.hi)}°</button>`;
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-wxd]"); if (b) dlg(`<h3 style="margin-top:0">🌡️ อากาศวันนี้</h3>${weatherHTML(+b.dataset.wxd)}<div class="acts" style="margin-top:12px"><button class="btn" id="wx-x">ปิด</button></div>`), b && (document.getElementById("wx-x").onclick = () => document.getElementById("dlg").close()); });
