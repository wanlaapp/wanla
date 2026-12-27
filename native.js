/* ===== ความสามารถของเครื่อง: ใช้ได้ทั้งเว็บ (PWA) และแอปจริงที่ห่อด้วย Capacitor =====
   ในแอปจริงใช้ปลั๊กอินของเครื่อง (Geolocation, LocalNotifications, Share, Haptics, Preferences, AppLauncher)
   บนเว็บใช้ความสามารถของเบราว์เซอร์แทนเท่าที่มี */
const APP_VERSION = "1.0.0-beta (v128)";
const CAP = window.Capacitor;
const isNative = !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform());
const plug = n => (isNative && CAP.Plugins && CAP.Plugins[n]) || null;
if (isNative) document.documentElement.classList.add("native");

/* ---------- สั่นตอบรับ ---------- */
function haptic(kind) {
  try { const H = plug("Haptics"); if (H) H.impact({ style: kind === "heavy" ? "HEAVY" : "LIGHT" }); else if (navigator.vibrate) navigator.vibrate(kind === "heavy" ? 20 : 8); } catch (e) { }
}

/* ---------- ตำแหน่งฉัน (GPS ให้พิกัด WGS-84 ตรงกับแผนที่ OSM) ---------- */
async function getMyPos(maxAge = 30000) {
  const G = plug("Geolocation");
  if (G) {
    try { await G.requestPermissions(); } catch (e) { }
    const p = await G.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    return [p.coords.longitude, p.coords.latitude, p.coords.accuracy];
  }
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error("ไม่รองรับ"));
    navigator.geolocation.getCurrentPosition(p => res([p.coords.longitude, p.coords.latitude, p.coords.accuracy]), rej, { enableHighAccuracy: true, timeout: 15000, maximumAge: maxAge });
  });
}
const geoErrText = e => e && (e.code === 1 || /denied|permission/i.test(e.message || "")) ? "ยังไม่ได้อนุญาตตำแหน่ง เปิดได้ในการตั้งค่าของเครื่อง > แอปนี้ > ตำแหน่ง" : "หาตำแหน่งไม่ได้ ลองไปที่โล่งหรือเปิด GPS";
/* ไอคอนคนเดิน ใช้ทั้งตำแหน่งตามแผน (app.js) และตำแหน่ง GPS จริง */
const PERSON_PATH = '<circle cx="13" cy="4.5" r="2.7" fill="currentColor"/><path d="M12.5 9 11 14.5l3.5 3 .8 4.5M11 14.5l-3 7M12.5 9.5 8.2 11.5v3M12.5 9.5l2.3 3.2 3.2 1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
const personIcon = () => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${PERSON_PATH}</svg>`;
/* ปุ่ม 📍 บนแผนที่ (MapLibre) แสดงไอคอนคนที่ตำแหน่งปัจจุบัน
   near (ไม่บังคับ) = ฟังก์ชันคืนจุดของวัน (WGS-84): ถ้าเราอยู่ไกลทุกจุดเกิน FAR_KM จะไม่ลากแผนที่หลุดจากแผนของวัน */
function addLocateButton(o, near) {
  if (!o || !o.el || o.el.querySelector(".locate-btn")) return;
  const b = document.createElement("button");
  b.className = "locate-btn"; b.type = "button"; b.setAttribute("aria-label", "ตำแหน่งของฉัน"); b.textContent = "📍";
  b.onclick = async e => {
    e.stopPropagation(); b.classList.add("busy");
    try {
      const [lng, lat, acc] = await getMyPos();
      if (!o.me) { const el = document.createElement("div"); el.className = "me-dot"; el.innerHTML = personIcon(); o.me = new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(o.map); el.setAttribute("role", "img"); el.setAttribute("aria-label", "ตำแหน่ง GPS ของฉัน"); }
      else o.me.setLngLat([lng, lat]);
      const pts = near ? near() : [], away = pts.length ? Math.min(...pts.map(q => km([lng, lat], q))) : 0;   // GPS = WGS-84 อยู่แล้ว ห้ามแปลงซ้ำ
      if (away > FAR_KM) toast("คุณอยู่ห่างจากแผนวันนี้ ~" + Math.round(away).toLocaleString("en-US") + " กม. แผนที่จึงไม่เลื่อนตาม");
      else {
        o.map.easeTo({ center: [lng, lat], zoom: Math.max(o.map.getZoom(), 15), duration: 600 });
        if (b.dataset.whole && pts.length) { const bb = new maplibregl.LngLatBounds([lng, lat], [lng, lat]); pts.forEach(q => bb.extend(q)); o.map.fitBounds(bb, { padding: { top: 60, bottom: 60, left: 40, right: 60 }, maxZoom: 15, duration: 600 }); }   // แตะครั้งที่สอง = เห็นตัวเองพร้อมจุดของวันครบ
        else if (pts.length) toast("แตะ 📍 อีกครั้งเพื่อดูทั้งวัน");
        b.dataset.whole = b.dataset.whole ? "" : "1";
        if (acc > 200) toast("ตำแหน่งคลาดเคลื่อน ~" + Math.round(acc) + " ม.");
      }
    } catch (err) { toast(geoErrText(err)); }
    b.classList.remove("busy");
  };
  o.el.appendChild(b);
}

/* ---------- ติ๊ก "ไปแล้ว" ให้เองเมื่อถึง (ผู้ใช้กดเปิดเอง) ----------
   ทำงานเฉพาะตอนเปิดแอปค้างอยู่ และเฉพาะแผนของวันนี้ในช่วงเดินทาง · เช็กตอนเปิด/สลับกลับมา และทุก 30 วินาที */
const AUTO_KEY = "cd-autotick", AUTO_NEAR = 0.08, AUTO_ACC = 80, AUTO_CLOSER = 0.5;   // km · m · ต้องใกล้จุดใหม่กว่าจุดก่อนหน้าเกินครึ่ง (จุดห่างกันแค่ 70 ม. ไม่ติ๊กล่วงหน้า)
const autoOn = () => { try { return localStorage.getItem(AUTO_KEY) === "1"; } catch (e) { return false; } };
const autoSet = on => { try { localStorage.setItem(AUTO_KEY, on ? "1" : "0"); } catch (e) { } };
/* จุดที่ควรติ๊กจากตำแหน่ง pos [lng,lat] (WGS-84): จุดถัดจากที่ติ๊กล่าสุด (เผื่อข้ามได้ 1 จุด) อยู่ในระยะ และเราใกล้มันกว่าที่ที่เพิ่งออกมา */
function autoPick(day, seq, pos) {
  const stops = seq.filter(p => p.kind === "stop"), key = p => day.id + "|" + p.zh, done = S.done || {}, seen = S.autoSeen || {};
  let last = null, at = 0;
  stops.forEach(p => { const v = done[key(p)]; if (v && +v >= at) { last = p; at = +v; } });
  const from = last || (seq[0] && seq[0].kind !== "stop" ? seq[0] : null), dist = p => p && p.ll ? km(pos, GEO.gcj2wgs(p.ll)) : Infinity;
  const [a, b] = stops.slice(last ? stops.indexOf(last) + 1 : 0).filter(p => p.ll && !["area", "stn", "stn2"].includes(pinKind(p)) && !done[key(p)]);   // หมุดโดยประมาณ ไม่ใช้ติ๊กว่าถึงแล้ว
  const skip = b && km(a.ll, b.ll) > AUTO_NEAR ? b : null;   // ข้ามจุดได้เฉพาะเมื่อสองจุดไม่ติดกัน
  return [a, skip].filter(p => p && !seen[key(p)] && dist(p) <= AUTO_NEAR && dist(p) < dist(from) * AUTO_CLOSER).sort((x, y) => dist(x) - dist(y))[0] || null;
}
const autoDay = () => { if (!hasTrips()) return -1; const i = tripDayIndex(); return i >= 0 && i < S.days.length ? i : -1; };
function autoTick(pos, acc) {
  const di = autoDay(); if (di < 0 || acc > AUTO_ACC) return;
  const day = S.days[di], p = autoPick(day, sequence(day), pos); if (!p) return;
  const k = day.id + "|" + p.zh;
  (S.done = S.done || {})[k] = Date.now(); (S.autoSeen = S.autoSeen || {})[k] = 1;   // autoSeen: ยกเลิกติ๊กแล้วจะไม่ติ๊กซ้ำเอง
  save(); haptic(); toast(tl(`ถึงจุดที่ ${p.no} แล้ว ติ๊กให้เอง`) + " · " + String(p.name).split(" · ")[0]);
  if (cur !== di) return;
  if (view === "days") { const y = window.scrollY; renderDays(); window.scrollTo(0, y); } else daysStale = true;
}
const geoDenied = e => !!e && (e.code === 1 || /denied|permission/i.test(e.message || ""));
function autoStop(e) { if (!geoDenied(e)) return; autoSet(false); if (view === "days") renderDays(); toast(geoErrText(e)); }
let autoBusy = false, daysStale = false;   // daysStale: แผนรายวันต้องวาดใหม่เมื่อกลับมาเปิด
const typing = () => { const e = document.activeElement; return !!e && e.matches("textarea, select, input:not([type=checkbox]):not([type=radio])"); };
async function autoCheck() {
  if (!autoOn() || autoBusy || document.hidden || editing || autoDay() < 0) return;   // ไม่ใช่วันเดินทาง = ไม่ขอตำแหน่งเลย
  if (typing()) return;   // กำลังพิมพ์: การวาดหน้าใหม่จะทำให้ตัวอักษรหาย รอรอบถัดไป
  autoBusy = true;
  try { const [lng, lat, acc] = await getMyPos(0); if (autoOn() && !editing && !typing()) autoTick([lng, lat], acc); }
  catch (e) { autoStop(e); }
  autoBusy = false;
}
setInterval(autoCheck, 30000);
document.addEventListener("visibilitychange", autoCheck);
document.addEventListener("DOMContentLoaded", () => setTimeout(autoCheck, 1000));
document.addEventListener("click", e => {
  if (!e.target.closest("[data-autotick]")) return;
  const on = !autoOn(), y = window.scrollY; autoSet(on); renderDays(); window.scrollTo(0, y);
  if (!on) return toast("ปิดติ๊กอัตโนมัติแล้ว");
  if (autoDay() < 0) { toast("เปิดแล้ว จะเริ่มทำงานในวันเดินทาง"); getMyPos().catch(autoStop); return; }   // ขออนุญาตตำแหน่งไว้เลยตั้งแต่ตอนกดเปิด
  toast("เปิดแล้ว ตอนถึงให้เปิดแอปค้างไว้"); autoCheck();
});

/* ---------- แชร์แผนของวัน ---------- */
function dayShareText(di) {
  const day = S.days[di], seq = sequence(day), TL = dayTimeline(day, di);
  const lines = [`🗓️ DAY ${day.no} · ${tl(day.title)} (${tl(day.date)})`];
  seq.forEach((p, i) => {
    const r = TL[i], t = r ? (p.kind === "hotel" && r.dep != null ? tl("ออก") + " " + hhmm(r.dep) : hhmm(r.arr ?? r.dep)) : "";
    const n = tl(String(p.name).split(" · ")[0]), lab = p.kind === "stop" ? p.no + "." : p.kind === "hotel" ? "🏨" : "✈";
    lines.push(`${lab} ${t ? t + " " : ""}${n}${p.zh && p.zh !== n ? " · " + p.zh : ""}`);
  });
  const ll = pinOut(seq.filter(p => p.ll));
  if (ll.length) { const c = tripCountry(); lines.push("", tl(c === "cn" ? "เปิดทั้งวันใน Amap" : "เปิดเส้นทางทั้งวันใน Google Maps") + ": " + (c === "cn" ? "https://uri.amap.com/marker?markers=" + ll.map(p => `${p.ll[0]},${p.ll[1]},${enc(p.zh)}`).join("|") + "&coordinate=gaode" : NAV.all(ll, c))); }
  return lines.join("\n");
}
async function shareDay(di) {
  const text = dayShareText(di), title = tl("แผนเที่ยว DAY " + S.days[di].no);
  try {
    const Sh = plug("Share");
    if (Sh) await Sh.share({ title, text, dialogTitle: tl("แชร์แผนวันนี้") });
    else if (navigator.share) await navigator.share({ title, text });
    else copy(text);
  } catch (e) { if (!/abort|cancel/i.test(e && (e.name + e.message) || "")) copy(text); }
}

/* ---------- แจ้งเตือนตามแผน (เฉพาะแอปจริง) ---------- */
const NOTI_KEY = "cd-noti-v1";
const notiOn = () => { try { return localStorage.getItem(NOTI_KEY) === "1"; } catch (e) { return false; } };
const canNotify = () => !!plug("LocalNotifications");
/* เวลาในแผนเป็นเวลาท้องถิ่นของที่นั้น: จีน UTC+8, ญี่ปุ่น UTC+9, ไทย UTC+7 */
const tzOffset = ll => ll && ll[0] > 97 && ll[0] < 106 && ll[1] > 5 && ll[1] < 21 ? 7 : ((typeof COUNTRIES !== "undefined" && COUNTRIES[countryOfLL(ll)]) || { utc: 8 }).utc;
function localToDate(iso, min, ll) { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d, 0, 0) + (min - tzOffset(ll) * 60) * 60e3); }
async function scheduleNotis() {
  const L = plug("LocalNotifications"); if (!L) return 0;
  try { const pend = await L.getPending(); if (pend.notifications && pend.notifications.length) await L.cancel({ notifications: pend.notifications.map(n => ({ id: n.id })) }); } catch (e) { }
  if (!notiOn()) return 0;
  const list = [], now = Date.now(); let id = 1;
  // ไม่ขอสิทธิ์ exact alarm (Google Play จำกัด) เวลาแจ้งเตือนอาจคลาดเคลื่อนไม่กี่นาที
  const push = (date, title, body) => { if (date.getTime() > now + 60e3) list.push({ id: id++, title: tl(title), body: tl(body), schedule: { at: date } }); };
  S.days.forEach((day, di) => {
    const iso = tripISO(di), seq = sequence(day), TL = dayTimeline(day, di), nm = p => String(p.name).split(" · ")[0];
    const fi = TL.findIndex(r => r.dep != null || r.arr != null);
    if (fi >= 0 && !hasFlight(seq)) {
      const first = TL[fi], st = first.dep ?? first.arr, nextStop = seq.find(p => p.kind === "stop");
      push(localToDate(iso, st - 30, seq[fi].ll), `DAY ${day.no} · ${day.title}`, `อีก 30 นาทีเริ่มวัน (${hhmm(st)})${nextStop ? " · จุดแรก " + nm(nextStop) : ""}`);
    }
    seq.forEach((p, i) => {
      const r = TL[i];
      if (p.kind === "stop" && p.at) push(localToDate(iso, toMin(p.at) - 45, p.ll), "⏰ นัด " + p.at + " · " + nm(p), "อีก 45 นาที เผื่อเวลาเดินทาง");
      if (p.kind === "air" && r && r.fdep && p.leg !== "flight") {   // สนามบินขาออก (ไม่เตือนตอนต่อเครื่อง เพราะอยู่บนเครื่อง)
        push(localToDate(iso, toMin(r.fdep) - 180, p.ll), `✈ เครื่องออก ${r.fdep} (${p.code})`, "อีก 3 ชม. เครื่องออก ควรออกไปสนามบินหรืออยู่ที่สนามบินแล้ว เช็กเกตในแท็บกระเป๋า");
      }
    });
  });
  if (list.length) await L.schedule({ notifications: list.slice(0, 60) });
  return list.length;
}
async function setNoti(on) {
  const L = plug("LocalNotifications"); if (!L) return toast("แจ้งเตือนใช้ได้ในแอปที่ติดตั้งจาก App Store / Google Play");
  if (on) { const p = await L.requestPermissions().catch(() => ({})); if (p.display !== "granted") { toast("ยังไม่ได้อนุญาตการแจ้งเตือน เปิดได้ในการตั้งค่าของเครื่อง"); on = false; } }
  try { localStorage.setItem(NOTI_KEY, on ? "1" : "0"); } catch (e) { }
  const n = await scheduleNotis(); if (on) toast(`ตั้งแจ้งเตือน ${n} รายการตามแผนแล้ว`); renderAcct();
}
function notiCardHTML() {
  return `<div class="card"><div class="panel"><h3 style="margin-top:0">🔔 แจ้งเตือนตามแผน</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">เตือนก่อนเริ่มวัน 30 นาที ก่อนเวลานัด 45 นาที และก่อนเครื่องออก 3 ชม. (ตามไทม์ไลน์ อัปเดตเองเมื่อแก้แผน)</p>
    ${canNotify() ? `<label class="chk" style="border:0"><input type="checkbox" id="noti-on" ${notiOn() ? "checked" : ""}><span>เปิดการแจ้งเตือน</span></label>` : `<p class="mut" style="margin:0;font-size:15px">ใช้ได้ในแอปที่ติดตั้งจาก App Store / Google Play</p>`}</div></div>`;
}

/* ---------- ในแอปจริง: สำรองข้อมูลทริปไว้ในที่เก็บของแอปด้วย (กันข้อมูลเว็บวิวหาย) + แจ้งเตือนตามแผนใหม่หลังแก้ ---------- */
let _nativeTimer = 0;
if (typeof save === "function") {
  const _save = save;
  save = function () {
    _save.apply(this, arguments);
    clearTimeout(_nativeTimer);
    _nativeTimer = setTimeout(() => {
      const P = plug("Preferences"); if (P) { try { P.set({ key: KEY2, value: JSON.stringify(ALL) }); } catch (e) { } }
      if (notiOn()) scheduleNotis().catch(() => { });
    }, 1500);
  };
}
(async function restoreNative() {   // เปิดแอปแล้วข้อมูลหาย แต่มีสำรองในที่เก็บของแอป = กู้คืน
  const P = plug("Preferences"); if (!P) return;
  try {
    const cur = localStorage.getItem(KEY2), r = await P.get({ key: KEY2 });
    if (!cur && r && r.value) { localStorage.setItem(KEY2, r.value); location.reload(); }
  } catch (e) { }
})();

/* ---------- ในแอปจริง: ลิงก์ภายนอก (Amap, Trip.com, FlightAware) เปิดด้วยแอป/เบราว์เซอร์ของเครื่อง ---------- */
/* แปลงลิงก์เว็บ Amap / 小红书 เป็นลิงก์เปิดแอปตรงๆ (ไม่ผ่านเบราว์เซอร์) · ไม่รู้จัก/ทำไม่ได้ = null แล้วใช้ลิงก์เว็บตามเดิม
   พิกัดในแอปเป็น GCJ-02 ตรงกับ Amap อยู่แล้ว จึงใส่ dev=0 (ไม่ต้องแปลงซ้ำ) */
function appLinkFor(url) {
  try {
    const u = new URL(url), q = u.searchParams, ios = typeof OS !== "undefined" && OS === "ios", enc = encodeURIComponent;
    if (u.hostname === "www.xiaohongshu.com" && q.get("keyword")) return "xhsdiscover://search/result?keyword=" + enc(q.get("keyword"));
    if (u.hostname !== "uri.amap.com") return null;
    const pt = s => { const a = String(s || "").split(","); return a.length >= 2 && isFinite(a[0]) && isFinite(a[1]) ? { lng: a[0], lat: a[1], name: a.slice(2).join(",") } : null; };
    const src = "sourceApplication=Wanla", T = { car: 0, bus: 1, walk: 2, ride: 3 };
    if (u.pathname === "/navigation") {
      const to = pt(q.get("to")), from = pt(q.get("from")); if (!to) return null;
      const t = T[q.get("mode")] ?? 1;
      const s = from ? (ios ? `&sid=BGVIS1&slat=${from.lat}&slon=${from.lng}&sname=${enc(from.name)}` : `&slat=${from.lat}&slon=${from.lng}&sname=${enc(from.name)}`) : "";
      return ios ? `iosamap://path?${src}${s}&did=BGVIS2&dlat=${to.lat}&dlon=${to.lng}&dname=${enc(to.name)}&dev=0&t=${t}`
        : `androidamap://route?${src}${s}&dlat=${to.lat}&dlon=${to.lng}&dname=${enc(to.name)}&dev=0&t=${t}`;
    }
    if (u.pathname === "/marker" && q.get("position")) {
      const p = pt(q.get("position")); if (!p) return null;
      return `${ios ? "iosamap" : "androidamap"}://viewMap?${src}&poiname=${enc(q.get("name") || "")}&lat=${p.lat}&lon=${p.lng}&dev=0`;
    }
    if (u.pathname === "/search" && q.get("keyword")) return `${ios ? "iosamap" : "androidamap"}://poi?${src}&keywords=${enc(q.get("keyword"))}&dev=0`;
  } catch (e) { }
  return null;
}
/* เปิดลิงก์ด้วยปลั๊กอิน: คืน "ok" (เปิดแล้ว) · "no" (เปิดไม่ได้/ปฏิเสธ) · "timeout" (ปลั๊กอินเงียบเกิน 2.5 วิ แล้วแอปยังอยู่หน้าจอ = ไม่ปล่อยให้ค้างเฉยๆ) */
const EXT_WAIT_MS = 2500;
function extLaunch(AL, u, ms) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v); } };
    const tm = setTimeout(() => fin(document.hidden ? "ok" : "timeout"), ms || EXT_WAIT_MS);   // แอปอื่นขึ้นมาแล้ว (หน้านี้ถูกซ่อน) = ถือว่าเปิดสำเร็จ
    try { Promise.resolve(AL.openUrl({ url: u })).then(r => { clearTimeout(tm); fin(r && r.completed === false ? "no" : "ok"); }, () => { clearTimeout(tm); fin("no"); }); }
    catch (e) { clearTimeout(tm); fin("no"); }
  });
}
async function openExternal(url) {
  const AL = plug("AppLauncher"), B = plug("Browser"), app = appLinkFor(url);
  const web = () => { try { if (B) return B.open({ url }); } catch (e) { } window.open(url, "_blank"); };   // ทางสำรองเสมอ: เบราว์เซอร์ในแอป → หน้าต่างใหม่
  if (AL && app && (await extLaunch(AL, app, 1500)) === "ok") return;   // เปิดแอป (小红书/Amap) ไม่ได้หรือยังไม่ติดตั้ง → ใช้ลิงก์เว็บ
  if (AL && (await extLaunch(AL, url)) === "ok") return;
  web();
}
if (isNative) document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
  const url = a.href; if (!/^https?:/i.test(url) || url.startsWith(location.origin)) return;
  e.preventDefault(); openExternal(url);
}, true);
