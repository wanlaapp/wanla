/* ===== ทริปร่วมหลายบัญชี (v171) · หน้าจอ + ซิงก์ · เปิด/ปิดที่ config.js: sharedTripsOn (v142 เปิด) =====
   ทริปยังอยู่ในเครื่องเป็นหลัก (offline-first) · ซิงก์ขึ้นตาราง shared_trips เมื่อมีเน็ต · ดึงใหม่ทุก ~20 วินาทีตอนเปิดทริปร่วมอยู่ และเมื่อกลับมาโฟกัสแอป
   ส่วนคำนวณ (รวมรายวัน / รวมสามทาง / รหัสเชิญ) อยู่ใน shared-core.js · SQL อยู่ใน supabase/shared-trips.sql */
const stFlag = () => !!(CFG.sharedTripsOn && cloudOn());
const stOn = () => stFlag() && !!ACCT && !ACCT.demo;
const stCanRemote = () => cloudOn() && !!ACCT && !ACCT.demo;
const stReadOnly = () => { try { const t = activeTrip(); return !!(t && t.shared && t.shared.role === "viewer"); } catch (e) { return false; } };
const ST_WEB = "https://wanlaapp.github.io/wanla/", ST_POLL = 20000, ST_JOIN_KEY = "cd-st-join-v1";
const ST_FL_TXT = "✈️ เพื่อนในทริปเห็นชื่อเล่น เลขเที่ยวบิน วันที่ เส้นทาง เวลา และที่นั่งของกันและกัน · ปิดสรุปเที่ยวบินของตัวเองได้ที่ปุ่ม 👥 สมาชิก";
const ST_LABEL = {
  rsv: "ที่พัก ใบจอง และเลขใบจอง (รวมเที่ยวบิน รถรับส่ง ตั๋ว เอกสาร)",
  ins: "ประกันการเดินทาง (เลขกรมธรรม์ เบอร์ฉุกเฉิน รูปบัตร)",
  expenses: "ค่าใช้จ่าย",
  notes: "โน้ตและเช็กลิสต์",
  emg: "เบอร์ฉุกเฉินส่วนตัว"
};
const stReq = async (path, o) => sb(path, Object.assign({}, o, { token: await acctToken() }));
const stTrip = sid => ALL.trips.find(t => t.shared && t.shared.id === sid);
const stUuid = () => { if (crypto.randomUUID) return crypto.randomUUID(); const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, x => x.toString(16).padStart(2, "0")).join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); };
const stErr = e => e && e.net ? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่" : /version conflict/i.test(String(e && e.message)) ? "มีคนแก้ทริปนี้พร้อมกัน ลองอีกครั้ง" : /PGRST20[25]|42P01|42883|Could not find the (?:table|function)/i.test(String(e && e.code) + " " + String(e && e.message)) ? "ระบบแชร์ทริปยังไม่เปิดที่เซิร์ฟเวอร์ ลองใหม่ภายหลัง" : "ทำรายการไม่สำเร็จ (" + String(e && e.message || "").slice(0, 60) + ")";
/* สมาชิกที่ไม่ใช่เจ้าของอ่านหมวดที่เจ้าของเปิดแชร์จาก share หรือจากข้อมูลรุ่น v2 (รุ่นเก่า = เปิดครบเป็นค่าเริ่มต้น) */
const stShareFromRemote = rem => {
  if (rem && rem.v >= 2) {
    if (rem.share && typeof rem.share === "object") return stShareOf(rem.share);
    const s = { v: 2 }; ST_CATS.forEach(c => { s[c] = ST_CAT_FIELDS[c].some(f => rem[f] !== undefined); }); return s;
  }
  return { v: 0, rsv: false, ins: false, expenses: !!(rem && rem.expenses !== undefined), notes: !!(rem && rem.notes !== undefined), emg: !!(rem && rem.emg !== undefined) };
};
/* v155: ธง "กำลังซิงก์" อยู่ในหน่วยความจำเท่านั้น · เดิมเก็บไปกับทริป แอปถูกปิดกลางคัน = ค้างตลอดไป ไม่ซิงก์อีกเลย */
const ST_BUSY = new Set();
let ST_SAVING = false, ST_TIMER = 0, ST_DIRTY = false;

const stMe = sh => { if (ACCT && !ACCT.demo) { sh.uid = ACCT.id; sh.me = String(ACCT.name || "").slice(0, 40); } return sh; };

/* ---------- ซิงก์ ---------- */
function stApply(t, merged, crewWas, mixed, dated) {
  const typed = typeof uiTyped === "function" ? uiTyped() : () => { };
  const sh = t.shared, days0 = stClone(t.data.days || []), lm = new Map((t.data.days || []).map(d => [d.id, d])), start0 = t.start;
  const legacy = !(merged && merged.v >= 2);
  const days = stRestorePub(t.data.days, merged.days.map(md => { const x = stClone(md); stReinjectHotels(lm.get(md.id), x, legacy); return x; }));
  t.data.days = days.map(x => { const o = lm.get(x.id); if (!o) return x; Object.keys(o).forEach(k => { delete o[k]; }); return Object.assign(o, x); });
  stMoveTicks(t.data, days0, t.data.days, true);
  ST_META.forEach(k => { if (merged.meta && merged.meta[k] !== undefined) t[k] = stClone(merged.meta[k]); });
  ST_CATS.forEach(c => ST_CAT_FIELDS[c].forEach(f => { if (merged[f] !== undefined) t.data[f] = stClone(merged[f]); }));
  if (typeof rsvApplyTrip === "function" && merged.rsv !== undefined) rsvApplyTrip(t);
  if (typeof insApplyTrip === "function" && merged.ins !== undefined) insApplyTrip(t);
  const crew0 = crewWas || sh.crew; if (merged.crew) sh.crew = stClone(merged.crew); else delete sh.crew;
  if (sh.role !== "viewer" && typeof rpKeepMine === "function") { try { rpKeepMine(t, days0, crew0); } catch (e) { console.warn("st keep", e && e.name); } }
  if (t.id === ALL.active) S = normalize(t.data);
  if (sh.role !== "viewer" && typeof rsvPlanDates === "function") { try {
    const at = (s, i) => Math.round(parseISO(s) / 864e5) + i, day0 = new Map(days0.map((d, i) => [d.id, at(start0, i)]));
    if (dated || days0.length !== t.data.days.length || t.data.days.some((d, i) => day0.has(d.id) && day0.get(d.id) !== at(t.start, i))) rsvPlanDates(t, false, null, rpWas(days0, start0), days0);
    else if (t.id === ALL.active && rpPlaceStops(!!mixed)) save();
  } catch (e) { console.warn("st dates", e && e.name); } }
  if (t.id === ALL.active) {
    S = normalize(t.data); if (cur >= S.days.length) cur = Math.max(0, S.days.length - 1);
    try {
      if (view === "trips") renderTrips();
      else if (view === "rsv" && typeof renderRsv === "function") renderRsv();
      else if (view === "notes" && typeof renderNotes === "function") renderNotes();
      else renderAll();
    } catch (e) { console.warn("st render", e); }
  }
  typed();
}
function stLose(t, conflicts, localDays) {
  const sh = t.shared; sh.lost = sh.lost || []; const n0 = sh.lost.length;
  conflicts.forEach(c => { const d = c.lost; sh.lost.unshift({ at: Date.now(), dayId: c.id, no: d.no, title: d.title || "", day: stClone(d), from: c.lostFrom }); });
  try { localStorage.setItem(KEY2, JSON.stringify(ALL)); } catch (e) {
    sh.lost.splice(0, sh.lost.length - n0);
    if (!sh.lostBlocked) { sh.lostBlocked = true; toast("พื้นที่เก็บในเครื่องเต็ม จึงยังไม่รวมทริปร่วม เพื่อไม่ให้วันของคุณหาย ลบทริปที่ไม่ใช้หรือกด ส่งออกสำรอง ใน 👥 สมาชิก แล้วลบรายการเก่า จากนั้นระบบจะรวมให้เอง"); }
    return false;
  }
  sh.lostBlocked = false;
  if (sh.lost.length > 300 && !sh.lostWarned) { sh.lostWarned = true; setTimeout(() => toast("วันที่ถูกแทนที่สะสมเกิน 300 รายการ เปิด 👥 สมาชิกแล้วกด ส่งออกสำรอง เพื่อเก็บไว้ในไฟล์"), 1500); }
  return true;
}
async function stPush(t, payload, ver, round) {
  const sh = t.shared, rows = await stReq("/rest/v1/shared_trips?id=eq." + encodeURIComponent(sh.id) + "&version=eq." + encodeURIComponent(ver), { method: "PATCH", headers: { Prefer: "return=representation" }, body: { data: payload, title: String(payload.meta.name || t.name || "ทริป").slice(0, 120), version: ver + 1 } });
  if (!Array.isArray(rows) || !rows.length) return false;
  sh.version = rows[0].version; sh.base = stClone(payload); sh.localAt = 0; return true;
}
async function stSyncTrip(t, round, force) {
  const sh = t.shared, bid = sh && sh.id; if (!sh || !stOn() || ST_BUSY.has(bid)) return;
  const snap = () => JSON.stringify(t, (k, v) => k === "checkedAt" || k === "err" ? undefined : v), was = snap();
  stMe(sh); delete sh.busy; ST_BUSY.add(bid); ST_SAVING = true; let note = "";
  try {
    if (sh.role === "owner" && (!sh.share || sh.share.v !== 2)) sh.share = stShareOf(sh.share);
    if (sh.role !== "viewer") {
      if (typeof rsvMirrorToTrip === "function") rsvMirrorToTrip(t);
      if (typeof insMirrorToTrip === "function") insMirrorToTrip(t);
    }
    for (round = round || 0; round < 3; round++) {
      const rows = await stReq("/rest/v1/shared_trips?id=eq." + encodeURIComponent(sh.id) + "&select=id,owner_id,owner_name,title,data,version,updated_at");
      if (!Array.isArray(rows) || !rows.length) {
        delete t.shared; save(); toast("ทริปนี้หยุดแชร์แล้ว ทริปยังอยู่ในเครื่องของคุณ"); if (view === "trips") renderTrips(); return;
      }
      if (rows[0].version !== sh.version && !force && t.id === ALL.active && typeof uiBusy === "function" && uiBusy()) { uiIdle("st" + bid, () => { if (t.shared) stSyncTrip(t); }); break; }
      const row = rows[0], remRaw = row.data || { days: [], meta: {} }, rem = stCleanRemote(remRaw); sh.owner = row.owner_name || sh.owner || "";
      if (sh.role !== "owner" && (rem.v >= 2 || !(sh.base && sh.base.v >= 2))) sh.share = stShareFromRemote(rem);
      if (sh.role !== "viewer" && !rem.crew && sh.base && sh.base.crew && row.version !== sh.version && !sh.noFl && (Object.keys(sh.base.crew).length > 1 || sh.base.crew[sh.uid])) {
        const o = stCrewClean(sh.crew); delete o[sh.uid]; sh.oldCrew = { at: Date.now(), c: o }; sh.hold = Date.now() + 600000; delete sh.crew; delete sh.base.crew; delete sh.mineLast;
      }
      if (rem.crew) { delete sh.hold; if (sh.oldCrew) { Object.keys(rem.crew).forEach(k => { delete sh.oldCrew.c[k]; }); if (!Object.keys(sh.oldCrew.c).length) delete sh.oldCrew; } }
      const crew0 = stClone(sh.crew);
      if (sh.role !== "viewer" && sh.uid && rem.crew) { sh.crew = sh.crew || {}; if (rem.crew[sh.uid]) sh.crew[sh.uid] = stClone(rem.crew[sh.uid]); else delete sh.crew[sh.uid]; }
      const loc = stPayload(t, sh.share), mine = stCrewMine(t), sent = p => { if (sh.hold > Date.now()) return; if (p.crew) sh.crew = stClone(p.crew); else delete sh.crew; if (mine) sh.mineLast = stClone(mine); else delete sh.mineLast; }, remoteAt = Date.parse(row.updated_at) || 0;
      if (sh.role === "viewer") {
        if (!stSameP(loc, rem)) { stApply(t, rem, crew0); note = "มีคนแก้ทริปนี้ อัปเดตให้แล้ว"; }
        sh.version = row.version; sh.base = stClone(rem); sh.localAt = 0; break;
      }
      if (row.version === sh.version) {
        if (stSameP(loc, sh.base) && stSameP(loc, remRaw)) { sent(loc); break; }
        if (await stPush(t, loc, row.version)) { sent(loc); break; } continue;
      }
      const res = stMerge(sh.base, loc, rem, { role: sh.role, localAt: sh.localAt, remoteAt, uid: sh.uid, label: typeof dayLabels === "function" ? dayLabels : null, quiet: ["rsv", "rsvCo", "rsvOwn", "bkOn", "bkAt", "bkId", "bkIn"], point: typeof rpMergeIds === "function" ? rpMergeIds : null, apart: typeof rpApart === "function" ? rpApart : null, left: typeof rpLeft === "function" ? rpLeft : null });
      if (res.conflicts.length && !stLose(t, res.conflicts)) { note = ""; break; }
      if (res.changedLocal) { if (typeof RP_OUT !== "undefined") RP_OUT = ""; const span = p => [((p || {}).meta || {}).start].concat(((p || {}).days || []).map(d => d.id)).join("|"), was0 = span(sh.base); stApply(t, res.merged, crew0, !stSameP(loc, sh.base), span(loc) !== was0 || span(rem) !== was0); const leg0 = !(res.merged && res.merged.v >= 2); res.merged.days = stClone((t.data.days || []).map(d => leg0 ? stStripHotels(stSafeDay(d)) : stSafeDay(d))); if (!leg0 && sh.share && sh.share.rsv && Array.isArray(t.data.flights)) res.merged.flights = stClone(t.data.flights); stTrimPayload(res.merged); note = typeof RP_OUT !== "undefined" && RP_OUT || "มีคนแก้ทริปนี้ อัปเดตให้แล้ว"; }
      if (res.conflicts.length) note = "คุณกับเพื่อนแก้จุดเดียวกัน ใช้อันที่แก้ทีหลัง อีกแบบเก็บไว้ที่ 👥 สมาชิก";
      if (sh.role !== "viewer" && !stSameP(res.merged, remRaw)) res.needPush = true;
      if (res.needPush) { if (await stPush(t, res.merged, row.version)) { sent(res.merged); break; } continue; }
      sh.version = row.version; sh.base = stClone(res.merged); sh.localAt = 0; sent(res.merged); break;
    }
    sh.err = ""; sh.checkedAt = Date.now();
  } catch (e) { sh.err = e.net ? "offline" : stErr(e); }
  finally {
    const edited = ST_DIRTY; ST_BUSY.delete(bid); ST_SAVING = false; ST_DIRTY = false; if (edited || snap() !== was) save();
    if (note) toast(note); if (view === "trips") renderTrips();
  }
}
const stSyncAll = () => { if (stOn()) ALL.trips.filter(t => t.shared).forEach(t => stSyncTrip(t)); };
/* เรียกจาก save() ทุกครั้ง: ถ้าทริปร่วมที่เปิดอยู่ถูกแก้ ตั้งเวลาส่งขึ้นเซิร์ฟเวอร์ (หน่วง 4 วินาที) */
function stOnSave() {
  if (!stFlag()) return;
  const t = ALL.trips.find(x => x.id === ALL.active); if (!t || !t.shared || t.shared.role === "viewer") return;
  if (ST_SAVING) { ST_DIRTY = true; return; }
  if (typeof rsvMirrorToTrip === "function") rsvMirrorToTrip(t);
  if (typeof insMirrorToTrip === "function") insMirrorToTrip(t);
  if (stSameP(stPayload(t, t.shared.share), t.shared.base)) { t.shared.localAt = 0; return; }
  if (!t.shared.localAt) t.shared.localAt = Date.now();
  clearTimeout(ST_TIMER); ST_TIMER = setTimeout(() => { if (navigator.onLine !== false) stSyncTrip(t); }, 4000);
}

/* v151: ออกจากทริป = เอาเที่ยวบินของตัวเองออกจากข้อมูลร่วมก่อน (ออกแล้วแก้บนเซิร์ฟเวอร์ไม่ได้) · ไม่สำเร็จก็ยังออกได้ */
async function stCrewOut(t) {
  const sh = t.shared; if (!sh || sh.role === "viewer" || !stOn() || !stCrewMine(t)) return;
  for (let w = 0; w < 30 && ST_BUSY.has(sh.id); w++) await new Promise(r => setTimeout(r, 100));   // v170: รอรอบซิงก์เดิมจบก่อน ไม่ข้ามเงียบๆ
  const was = sh.noFl; sh.noFl = true; try { await stSyncTrip(t, 0, true); } catch (e) { } finally { if (was) sh.noFl = was; else delete sh.noFl; }
}

/* v119: ลบ/ออกจากทริปร่วมให้ตรงความจริง: เจ้าของ = ลบบนเซิร์ฟเวอร์ (ข้อมูล+ลิงก์เชิญ) ด้วยสิทธิ์ "st delete" · สมาชิก = ออกจากรายชื่อ · ลบฝั่งเซิร์ฟเวอร์ไม่สำเร็จ = ไม่ลบในเครื่อง */
async function stDeleteTrip(t) {
  const sh = t.shared, owner = sh.role === "owner";
  if (!stCanRemote()) {
    if (!(await askYes("ทริปนี้เป็นทริปร่วม แต่ตอนนี้ยังไม่ได้เข้าสู่ระบบ จึงลบบนเซิร์ฟเวอร์ไม่ได้ ลบเฉพาะสำเนาในเครื่องนี้ไหม? (ข้อมูลบนเซิร์ฟเวอร์และลิงก์เชิญยังอยู่ ลบจริงได้เมื่อเข้าสู่ระบบ)", "ลบเฉพาะในเครื่อง", "ยกเลิก", true))) return;
    if (typeof rsvAskDrop === "function" && !(await rsvAskDrop(t.id))) return;
    return dropTrip(t.id);
  }
  const msg = owner
    ? "ลบทริปร่วม ‘" + t.name + "’ ถาวรสำหรับทุกคน? ข้อมูลบนเซิร์ฟเวอร์และลิงก์เชิญจะถูกลบ เพื่อนที่ซิงก์ไว้แล้วจะเหลือสำเนาในเครื่องตัวเองเป็นทริปธรรมดา ย้อนกลับไม่ได้"
    : "ออกจากทริปร่วม ‘" + t.name + "’ และลบสำเนาในเครื่องของคุณ? ทริปยังอยู่กับเพื่อน ต้องขอลิงก์ใหม่ถ้าอยากกลับเข้ามา";
  if (!(await askYes(msg, owner ? "ลบทริปร่วม" : "ออกและลบ", "ยกเลิก", true))) return;
  if (typeof rsvAskDrop === "function" && !(await rsvAskDrop(t.id))) return;
  const prevRsv = typeof rsvAll === "function" ? rsvAll()[t.id] : undefined;
  const prevKeep = typeof RP_KEEP !== "undefined" ? RP_KEEP.all() : null;
  if (typeof rsvDropTrip === "function" && !rsvDropTrip(t.id)) return toast("ลบรายการจองของทริปนี้ไม่สำเร็จ (พื้นที่เครื่องอาจเต็ม) จึงยังไม่ลบทริป ลองใหม่หรือเคลียร์พื้นที่ก่อน");   // v128: ลบจองก่อนยิงลบบนเซิร์ฟเวอร์ (ถ้าเซิร์ฟเวอร์ล้มเหลวจะคืนรายการจองกลับ)
  try {
    if (owner) await stReq("/rest/v1/shared_trips?id=eq." + encodeURIComponent(sh.id), { method: "DELETE" });
    else { await stCrewOut(t); await stReq("/rest/v1/shared_trip_members?trip_id=eq." + encodeURIComponent(sh.id) + "&user_id=eq." + encodeURIComponent(ACCT.id), { method: "DELETE" }); }
  } catch (e) {
    if (prevRsv !== undefined && typeof rsvAll === "function") { try { const o = rsvAll(); o[t.id] = prevRsv; localStorage.setItem(acctKey(RSV_KEY), JSON.stringify(o)); } catch (_) { } }
    if (prevKeep !== null && typeof RP_KEEP !== "undefined") { try { RP_KEEP.put(prevKeep); } catch (_) { } }
    return toast(stErr(e) + " · ยังไม่ได้ลบทริป");
  }
  dropTrip(t.id);
}

/* ---------- ป้ายและปุ่มในการ์ดทริป ---------- */
const stTagHTML = t => t.shared && stFlag() ? `<span class="tag st-badge">ทริปร่วม</span>${t.shared.role === "viewer" ? `<span class="tag">ดูอย่างเดียว</span>` : ""}` : "";
function stStatusText(t) {
  const s = t.shared; if (ST_BUSY.has(s.id)) return "กำลังซิงก์…";
  if (s.err === "offline") return "ออฟไลน์ แก้ไขในเครื่องได้ จะซิงก์เมื่อมีเน็ต";
  if (s.err) return "⚠️ " + s.err;
  return s.checkedAt ? "ซิงก์แล้ว " + new Date(s.checkedAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }) : "ยังไม่ได้ซิงก์";
}
function stCardHTML(t) {
  if (!stFlag()) return "";
  if (t.shared) return `<div class="st-line mut">👥 เจ้าของ: ${esc(t.shared.owner || "—")} · ${esc(stStatusText(t))}</div><div class="acts"><button class="btn" data-st="members" data-id="${esc(t.id)}">👥 สมาชิก</button>${t.shared.role === "owner" ? `<button class="btn" data-st="invite" data-id="${esc(t.id)}">+ ชวนเพื่อน</button>` : ""}</div>`;
  return `<div class="acts"><button class="btn" data-st="invite" data-id="${esc(t.id)}">👥 ชวนเพื่อน</button></div>`;
}

/* ---------- ชวนเพื่อน ---------- */
const stLink = code => (typeof isNative !== "undefined" && isNative ? ST_WEB : location.origin + location.pathname) + "#join=" + code;
function stNeedLogin(msg) {
  dlg(`<h3 style="margin-top:0">ต้องเข้าสู่ระบบก่อน</h3><p class="mut" style="margin:0 0 12px">${esc(msg)}</p><div class="acts"><button class="btn primary" id="st-li" style="--c:var(--accent)">เข้าสู่ระบบ</button><button class="btn" id="st-su">สมัครสมาชิก</button></div><div class="acts"><button class="btn ghost" id="st-lx">ไว้ทีหลัง</button></div>`);
  $("#st-li").onclick = () => authDialog("in"); $("#st-su").onclick = () => authDialog("up"); $("#st-lx").onclick = () => $("#dlg").close();
}
function stInviteSheet(id) {
  const t = ALL.trips.find(x => x.id === id); if (!t) return;
  if (!ACCT || ACCT.demo) return stNeedLogin("ทริปร่วมใช้บัญชีจริงเพื่อให้เพื่อนเข้าทริปเดียวกันได้ เข้าสู่ระบบก่อนแล้วกลับมากด \"ชวนเพื่อน\"");
  if (t.shared && t.shared.role !== "owner") return toast("เฉพาะเจ้าของทริปเท่านั้นที่ชวนเพื่อนได้");
  const cur0 = stShareOf(t.shared && t.shared.share);
  const emPref = ACCT && ACCT.email ? String(ACCT.email).split("@")[0] : "";
  const isEmName = !!(emPref && ACCT && ACCT.name === emPref);
  dlg(`<h3 style="margin-top:0">ชวนเพื่อนเข้าทริป</h3><p class="mut" style="margin:0 0 10px;font-size:15px">${esc(t.name)} · เพื่อนเห็นแผนรายวัน ที่พัก ใบจอง และข้อมูลที่เปิดด้านล่าง</p>
    <label class="flab" for="st-myname">ชื่อที่เพื่อนเห็น</label><input class="fld" id="st-myname" maxlength="40" autocomplete="off" value="${esc(ACCT.name || "")}" placeholder="ชื่อเล่น">${isEmName ? `<p class="mut" style="margin:4px 0 8px;font-size:var(--f15,15px)">ชื่อเริ่มต้นมาจากอีเมล เปลี่ยนเป็นชื่อเล่นก่อนแชร์ได้</p>` : ""}
    <label class="flab">สิทธิ์ของเพื่อน</label><div class="seg" id="st-role" role="group" aria-label="สิทธิ์ของเพื่อน"><button type="button" class="on" data-r="editor">แก้ไขได้</button><button type="button" data-r="viewer">ดูอย่างเดียว</button></div>
    <label class="flab" style="margin-top:10px">ลิงก์หมดอายุใน</label><select class="fld" id="st-exp"><option value="1">1 วัน</option><option value="7" selected>7 วัน</option><option value="30">30 วัน</option></select>
    <div class="section-title" style="margin:12px 0 0">ข้อมูลที่แชร์ในทริปนี้ (ค่าเริ่มต้น: แชร์ทั้งหมด)</div>
    ${ST_CATS.map(c => `<label class="chk"><input type="checkbox" data-cat="${c}" ${cur0[c] ? "checked" : ""}><span>${ST_LABEL[c]}</span></label>`).join("")}
    <p class="mut" style="margin:6px 0 0;font-size:15px">${ST_FL_TXT}</p>
    <p class="mut" style="margin:6px 0 0;font-size:15px">เพื่อนที่เข้าร่วมด้วยลิงก์นี้จะเห็นข้อมูลทุกหมวดที่ติ๊กไว้ (รวมที่พัก เลขใบจอง ที่อยู่ เบอร์โทร และประกัน) · สิทธิ์ "แก้ไขได้" ช่วยเพิ่มหรือแก้ไขได้ทั้งสองฝั่ง · ส่งลิงก์ให้เฉพาะคนที่ไว้ใจ</p>
    <div class="au-err" id="st-err" role="alert" aria-live="polite"></div>
    <div class="acts" style="margin-top:10px"><button class="btn primary" id="st-mk" style="--c:var(--accent)">สร้างลิงก์เชิญ</button><button class="btn" id="st-x">ยกเลิก</button></div>`);
  let role = "editor";
  $("#st-role").onclick = e => { const b = e.target.closest("button[data-r]"); if (!b) return; role = b.dataset.r; document.querySelectorAll("#st-role button").forEach(x => x.classList.toggle("on", x === b)); };
  $("#st-x").onclick = () => $("#dlg").close();
  $("#st-mk").onclick = async () => {
    const btn = $("#st-mk"), err = $("#st-err"); btn.disabled = true; err.textContent = "";
    const myEl = document.getElementById("st-myname"), myName = (myEl ? myEl.value.trim() : String(ACCT.name || "")).slice(0, 40);
    if (myName && myName !== ACCT.name && typeof acctRename === "function") await acctRename(myName);
    const share = { v: 2 }; document.querySelectorAll("[data-cat]").forEach(c => { share[c.dataset.cat] = c.checked; });
    const days = +$("#st-exp").value;
    try {
      if (typeof rsvMirrorToTrip === "function") rsvMirrorToTrip(t);
      if (typeof insMirrorToTrip === "function") insMirrorToTrip(t);
      const payload = stPayload(t, share);
      if (!t.shared) {
        const sid = stUuid();
        await stReq("/rest/v1/shared_trips", { method: "POST", body: { id: sid, owner_id: ACCT.id, owner_name: String(myName || ACCT.name || "").slice(0, 40), title: String(t.name || "ทริป").slice(0, 120), data: payload, version: 1 } });
        t.shared = { id: sid, role: "owner", version: 1, share: stShareOf(share), base: stClone(payload), owner: myName || ACCT.name || "", localAt: 0, checkedAt: Date.now() }; stMe(t.shared);
        save();
      } else {
        t.shared.share = stShareOf(share); t.shared.localAt = Date.now(); save(); await stSyncTrip(t, 0, true);
        if (t.shared.err && t.shared.err !== "offline") throw new Error(t.shared.err); if (t.shared.err === "offline") { const e = new Error("net"); e.net = true; throw e; }
      }
      const code = stNewCode(crypto.getRandomValues(new Uint8Array(20)));
      await stReq("/rest/v1/shared_trip_invites", { method: "POST", body: { code, trip_id: t.shared.id, role, expires_at: new Date(Date.now() + days * 86400000).toISOString(), max_uses: 10 } });
      save(); if (view === "trips") renderTrips(); stLinkSheet(t, stLink(code), role, days);
    } catch (e) { err.textContent = stErr(e); btn.disabled = false; }
  };
}
function stLinkSheet(t, link, role, days) {
  dlg(`<h3 style="margin-top:0">ลิงก์เชิญพร้อมแล้ว</h3><p class="mut" style="margin:0 0 8px;font-size:15px">${role === "viewer" ? "เพื่อนดูอย่างเดียว" : "เพื่อนแก้ไขได้"} · ใช้ได้ไม่เกิน 10 คน · หมดอายุใน ${days} วัน</p>
    <input class="fld" id="st-lnk" readonly value="${esc(link)}" aria-label="ลิงก์เชิญ" style="font-size:15px">
    <p class="mut" style="margin:8px 0 0;font-size:15px">ผู้รับต้องเข้าสู่ระบบก่อน แล้วกด \"เข้าร่วมทริป\" · ใครมีลิงก์นี้เข้าร่วมได้ ส่งให้เฉพาะคนที่ไว้ใจ</p>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="st-sh" style="--c:var(--accent)">แชร์ลิงก์</button><button class="btn" id="st-cp">คัดลอกลิงก์</button></div>
    <div class="acts"><button class="btn ghost" id="st-done">เสร็จแล้ว</button></div>`);
  $("#st-done").onclick = () => $("#dlg").close();
  $("#st-cp").onclick = () => { try { copy(link); } catch (e) { $("#st-lnk").select(); } };
  $("#st-sh").onclick = async () => {
    const text = "ชวนเข้าทริป \"" + t.name + "\" ใน Wanla\n" + link;
    try { const Sh = plug("Share"); if (Sh) await Sh.share({ title: "ชวนเข้าทริป", text, dialogTitle: "ชวนเพื่อน" }); else if (navigator.share) await navigator.share({ title: "ชวนเข้าทริป", text }); else copy(link); }
    catch (e) { if (!/abort|cancel/i.test(String(e && (e.name + e.message)))) copy(link); }
  };
}

/* ---------- เข้าร่วมทริปจากลิงก์ ---------- */
function stJoinFromHash() {
  const c = stCodeFromHash(location.hash); if (!c) return;
  try { localStorage.setItem(ST_JOIN_KEY, c); } catch (e) { }
  history.replaceState(null, "", location.pathname + location.search);
}
async function stJoinFlow() {
  let code = ""; try { code = localStorage.getItem(ST_JOIN_KEY) || ""; } catch (e) { }
  if (!stCodeOK(code)) return;
  const drop = () => { try { localStorage.removeItem(ST_JOIN_KEY); } catch (e) { } };
  if (!ACCT || ACCT.demo) return stNeedLogin("มีเพื่อนชวนคุณเข้าทริปร่วม เข้าสู่ระบบก่อน แล้วเปิดลิงก์นี้ต่อให้อัตโนมัติ");
  dlg(`<h3 style="margin-top:0">คำเชิญเข้าทริป</h3><div class="mut" id="st-pk">กำลังตรวจลิงก์…</div><div class="acts" id="st-pa"><button class="btn ghost" id="st-no">ไว้ทีหลัง</button></div>`, true);
  $("#st-no").onclick = () => { drop(); $("#dlg").close(); };
  try {
    const r = await stReq("/rest/v1/rpc/peek_trip_invite", { method: "POST", body: { p_code: code } }), v = Array.isArray(r) ? r[0] : null;
    if (!v || !v.valid) { drop(); $("#st-pk").textContent = "ลิงก์นี้หมดอายุหรือใช้ครบแล้ว ขอลิงก์ใหม่จากเจ้าของทริป"; return; }
    const emPref = ACCT && ACCT.email ? String(ACCT.email).split("@")[0] : "";
    const isEmName = !!(emPref && ACCT && ACCT.name === emPref);
    $("#st-pk").innerHTML = `${esc(v.owner_name || "เพื่อน")} ชวนคุณเข้าทริป <b>${esc(v.title)}</b><br>สิทธิ์ของคุณ: ${v.role === "viewer" ? "ดูอย่างเดียว" : "แก้ไขได้"}<br><br>${v.role === "viewer" ? "" : ST_FL_TXT}<label class="flab" for="st-jname" style="margin-top:10px">ชื่อที่เพื่อนเห็น</label><input class="fld" id="st-jname" maxlength="40" autocomplete="off" value="${esc(ACCT.name || "")}" placeholder="ชื่อเล่น">${isEmName ? `<p class="mut" style="margin:4px 0 0;font-size:var(--f15,15px)">ชื่อเริ่มต้นมาจากอีเมล เปลี่ยนเป็นชื่อเล่นก่อนเข้าร่วมได้</p>` : ""}`;
    $("#st-pa").innerHTML = `<button class="btn primary" id="st-go" style="--c:var(--accent)">เข้าร่วมทริป</button><button class="btn" id="st-no2">ไว้ทีหลัง</button>`;
    $("#st-no2").onclick = () => { drop(); $("#dlg").close(); };
    $("#st-go").onclick = async () => {
      const b = $("#st-go"); b.disabled = true;
      const jEl = document.getElementById("st-jname"), jName = (jEl ? jEl.value.trim() : String(ACCT.name || "")).slice(0, 40);
      try { const t = await stJoin(code, jName); if (jName && jName !== ACCT.name && typeof acctRename === "function") await acctRename(jName); drop(); $("#dlg").close(); openTrip(t.id); toast("เข้าร่วมทริปแล้ว"); }
      catch (e) { $("#st-pk").textContent = /invite invalid/.test(String(e.message)) ? "ลิงก์นี้หมดอายุหรือใช้ครบแล้ว ขอลิงก์ใหม่จากเจ้าของทริป" : stErr(e); b.disabled = false; }
    };
  } catch (e) { $("#st-pk").textContent = stErr(e); $("#st-pa").insertAdjacentHTML("afterbegin", `<button class="btn" id="st-rt">ลองอีกครั้ง</button>`); $("#st-rt").onclick = stJoinFlow; }
}
async function stJoin(code, name) {
  const tid = await stReq("/rest/v1/rpc/join_shared_trip", { method: "POST", body: { p_code: code, p_name: String(name || ACCT.name || "").slice(0, 40) } });
  const have = stTrip(tid); if (have) return have;
  const rows = await stReq("/rest/v1/shared_trips?id=eq." + encodeURIComponent(tid) + "&select=id,owner_id,owner_name,title,data,version,updated_at"), row = rows && rows[0];
  if (!row) throw new Error("trip not found");
  let role = row.owner_id === ACCT.id ? "owner" : "editor";
  if (role !== "owner") { const m = await stReq("/rest/v1/shared_trip_members?trip_id=eq." + encodeURIComponent(tid) + "&user_id=eq." + encodeURIComponent(ACCT.id) + "&select=role"); if (m && m[0]) role = m[0].role; }
  const rem = stCleanRemote(row.data), meta = rem.meta || {};
  const data = normalize({ days: stClone(rem.days || []), notes: {}, expenses: [], checks: {}, checksJp: {}, emg: "", bookings: [], shows: [], flights: [] });
  ST_CATS.forEach(c => ST_CAT_FIELDS[c].forEach(f => { if (rem[f] !== undefined) data[f] = stClone(rem[f]); }));
  const t = { id: uid("t"), name: meta.name || row.title || "ทริปร่วม", start: meta.start || isoOf(new Date()), city: meta.city || "other", data, shared: { id: tid, role, version: row.version, share: role === "owner" ? stShareOf(rem.share) : stShareFromRemote(rem), base: stClone(rem), owner: row.owner_name || "", localAt: 0, checkedAt: Date.now() } };
  stMe(t.shared); if (rem.crew) t.shared.crew = stClone(rem.crew);
  if (meta.cities) t.cities = stClone(meta.cities);
  ALL.trips.push(t);
  if (typeof rsvApplyTrip === "function" && rem.rsv !== undefined) rsvApplyTrip(t);
  if (typeof insApplyTrip === "function" && rem.ins !== undefined) insApplyTrip(t);
  save(); return t;
}

/* ---------- สมาชิกของทริป ---------- */
const stMyFlHTML = sh => `<div class="section-title" style="margin:12px 0 4px">เที่ยวบินของฉันในทริปนี้</div>` + (sh.role === "viewer" ? `<p class="mut" style="margin:0;font-size:15px">สิทธิ์ดูอย่างเดียว: คุณเห็นเที่ยวบินของเพื่อน แต่เที่ยวบินของคุณไม่ถูกส่งให้เพื่อนเห็น</p>`
  : `<label class="chk"><input type="checkbox" id="st-flon" ${sh.noFl ? "" : "checked"}><span>ให้เพื่อนเห็นชื่อเล่น เลขเที่ยวบิน และที่นั่งของฉัน</span></label><label class="flab" for="st-nick">ชื่อเล่นที่เพื่อนเห็น</label><input class="fld" id="st-nick" maxlength="40" autocomplete="off" value="${esc(sh.nick || "")}" placeholder="${esc(sh.me || (ACCT && ACCT.name) || "")}">`);
document.addEventListener("change", e => {
  const el = e.target; if (!el || (el.id !== "st-flon" && el.id !== "st-nick")) return;
  const w = document.getElementById("st-mw"), t = w && ALL.trips.find(x => x.id === w.dataset.id); if (!t || !t.shared) return;
  if (el.id === "st-flon") { if (el.checked) delete t.shared.noFl; else t.shared.noFl = true; } else { const v = el.value.trim().slice(0, 40); if (v) t.shared.nick = v; else delete t.shared.nick; }
  t.shared.localAt = Date.now(); save(); toast("บันทึกแล้ว"); stSyncTrip(t);
});
async function stMembersDialog(id) {
  const t = ALL.trips.find(x => x.id === id); if (!t || !t.shared) return;
  const sh = t.shared, owner = sh.role === "owner";
  dlg(`<div id="st-mw" data-id="${esc(id)}"><h3 style="margin-top:0">สมาชิกทริป</h3><p class="mut" style="margin:0 0 8px;font-size:15px">${esc(t.name)}</p><div id="st-ml" aria-live="polite"><p class="mut">กำลังโหลดรายชื่อ…</p></div><div id="st-fl">${stMyFlHTML(sh)}</div><div id="st-lost"></div><div class="acts" id="st-ma" style="margin-top:10px"></div></div>`);
  const paintLost = () => {
    const L = sh.lost || [];
    $("#st-lost").innerHTML = L.length ? `<div class="section-title" style="margin:12px 0 4px">วันที่ถูกแทนที่ตอนรวมทริป (${L.length})</div><p class="mut" style="font-size:15px;margin:0 0 4px">เก็บไว้ให้ ไม่หาย กดนำกลับเป็นวันใหม่ได้</p><div class="acts" style="margin:0 0 6px"><button class="btn sm" data-lx="1">ส่งออกสำรอง (ไฟล์)</button></div>${L.map((x, i) => `<div class="st-mem"><span><b>DAY ${esc(x.no || "")}</b> ${esc(x.title || "")}<br><span class="mut" style="font-size:15px">${esc(new Date(x.at).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</span></span><span class="st-act"><button class="btn sm" data-lr="${i}">นำกลับ</button><button class="btn sm ghost" data-ld="${i}">ทิ้ง</button></span></div>`).join("")}` : "";
  };
  const paint = rows => {
    const me = ACCT.id;
    $("#st-ml").innerHTML = `<div class="st-mem"><span><b>${esc(sh.owner || "เจ้าของ")}</b>${owner ? " (คุณ)" : ""}</span><span class="tag">เจ้าของ</span></div>` + rows.map(m => `<div class="st-mem"><span><b>${esc(m.display_name || "สมาชิก")}</b>${m.user_id === me ? " (คุณ)" : ""}</span><span class="st-act"><span class="tag">${m.role === "viewer" ? "ดูอย่างเดียว" : "แก้ไขได้"}</span>${owner ? `<button class="btn sm ghost" data-rm="${esc(m.user_id)}" style="color:var(--danger)" aria-label="ลบ ${esc(m.display_name || "สมาชิก")} ออกจากทริป">ลบ</button>` : ""}</span></div>`).join("") + (rows.length ? "" : `<p class="mut" style="margin:8px 0 0">ยังไม่มีเพื่อนเข้าร่วม กด \"+ ชวนเพื่อน\" แล้วส่งลิงก์ให้เพื่อน</p>`);
    $("#st-ma").innerHTML = owner ? `<button class="btn" id="st-inv">+ ชวนเพื่อน</button><button class="btn ghost" id="st-stop" style="color:var(--danger)">หยุดแชร์ทริปนี้</button>` : `<button class="btn ghost" id="st-leave" style="color:var(--danger)">ออกจากทริป</button>`;
    const g = i => document.getElementById(i);
    if (g("st-inv")) g("st-inv").onclick = () => stInviteSheet(id);
    if (g("st-stop")) g("st-stop").onclick = async () => {
      if (!(await askYes("หยุดแชร์ทริปนี้? เพื่อนจะไม่เห็นทริปนี้อีก แต่ทริปยังอยู่ในเครื่องของทุกคนที่เคยซิงก์", "หยุดแชร์", "ยกเลิก", true))) return;
      try { await stReq("/rest/v1/shared_trips?id=eq." + encodeURIComponent(sh.id), { method: "DELETE" }); delete t.shared; save(); toast("หยุดแชร์แล้ว"); renderTrips(); } catch (e) { toast(stErr(e)); }
    };
    if (g("st-leave")) g("st-leave").onclick = async () => {
      if (!(await askYes("ออกจากทริปนี้? ทริปยังอยู่ในเครื่องของคุณ แต่จะไม่ซิงก์กับเพื่อนอีก", "ออกจากทริป", "ยกเลิก", true))) return;
      try { await stCrewOut(t); await stReq("/rest/v1/shared_trip_members?trip_id=eq." + encodeURIComponent(sh.id) + "&user_id=eq." + encodeURIComponent(ACCT.id), { method: "DELETE" }); delete t.shared; save(); toast("ออกจากทริปแล้ว"); renderTrips(); } catch (e) { toast(stErr(e)); }
    };
    paintLost();
  };
  try { paint(await stReq("/rest/v1/shared_trip_members?trip_id=eq." + encodeURIComponent(sh.id) + "&select=user_id,role,display_name,joined_at&order=joined_at")); }
  catch (e) { $("#st-ml").innerHTML = `<p class="au-err">${esc(stErr(e))}</p>`; $("#st-ma").innerHTML = `<button class="btn" id="st-rt">ลองอีกครั้ง</button>`; $("#st-rt").onclick = () => stMembersDialog(id); paintLost(); }
  $("#st-mw").onclick = async e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rm) {
      if (!(await askYes("ลบสมาชิกคนนี้ออกจากทริป? เขายังมีสำเนาในเครื่องของเขา", "ลบสมาชิก", "ยกเลิก", true))) return stMembersDialog(id);
      try { await stReq("/rest/v1/shared_trip_members?trip_id=eq." + encodeURIComponent(sh.id) + "&user_id=eq." + encodeURIComponent(b.dataset.rm), { method: "DELETE" }); if (sh.oldCrew) delete sh.oldCrew.c[b.dataset.rm]; if (sh.crew && sh.crew[b.dataset.rm]) { delete sh.crew[b.dataset.rm]; sh.localAt = Date.now(); save(); stSyncTrip(t); } toast("ลบสมาชิกแล้ว"); } catch (er) { toast(stErr(er)); }
      return stMembersDialog(id);
    }
    if (b.dataset.lr !== undefined) {
      const x = (sh.lost || [])[+b.dataset.lr]; if (!x) return;
      const d = stClone(x.day); d.id = uid("d"); t.data.days.push(d); t.data.days.forEach((y, i) => { y.no = String(i + 1); Object.assign(y, dayLabels(t.start, i)); });
      sh.lost.splice(+b.dataset.lr, 1); if (t.start) stRenumber(t.data.days, t.start, dayLabels); sh.localAt = Date.now(); save(); if (t.id === ALL.active) { S = normalize(t.data); renderAll(); } toast("นำกลับเป็นวันใหม่แล้ว"); return paintLost();
    }
    if (b.dataset.lx) {   // v122: ส่งออกวันที่ถูกแทนที่ทั้งหมดเป็นไฟล์ JSON เก็บไว้ (ไม่ลบจากทริป)
      try { const blob = new Blob([JSON.stringify({ trip: t.name, exportedAt: new Date().toISOString(), lost: sh.lost || [] }, null, 1)], { type: "application/json" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "wanla-lost-days.json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("ส่งออกแล้ว"); } catch (er) { toast("ส่งออกไม่สำเร็จ"); }
      return;
    }
    if (b.dataset.ld !== undefined) { sh.lost.splice(+b.dataset.ld, 1); save(); paintLost(); }
  };
}

/* ---------- เริ่มทำงาน (เฉพาะเมื่อเปิดแฟล็ก) ---------- */
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("button[data-st]"); if (!b || !stFlag()) return;
  if (b.dataset.st === "invite") stInviteSheet(b.dataset.id);
  if (b.dataset.st === "members") stMembersDialog(b.dataset.id);
});
document.addEventListener("DOMContentLoaded", () => {
  if (!stFlag()) return;
  stJoinFromHash(); stJoinFlow();
  setTimeout(stSyncAll, 1500);
  setInterval(() => { if (document.visibilityState === "visible" && stOn()) { const t = ALL.trips.find(x => x.id === ALL.active); if (t && t.shared && view !== "acct") stSyncTrip(t); } }, ST_POLL);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") stSyncAll(); });
  window.addEventListener("online", stSyncAll);
});
