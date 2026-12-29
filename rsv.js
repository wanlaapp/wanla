/* ===== หน้า "การจอง" (v124): จดรายละเอียดที่จองไว้ (ที่พัก ไฟลต์ รถรับส่ง ตั๋ว ฯลฯ) เพื่อเปิดเช็ก =====
   ส่วนตัว 100%: เก็บใน localStorage ของเครื่องนี้ ผูกกับทริปและบัญชี แยกจากข้อมูลทริป (ALL/S)
   จึงไม่ถูกซิงก์ขึ้นบัญชี ไม่เข้าทริปร่วม ไม่เข้าคอมมูนิตี้ · ไฟล์นี้ไม่มี fetch/ส่งข้อมูลออก (ตรวจใน check-shared-trips.mjs)
   การคำนวณอยู่ใน rsv-core.js */
const RSV_KEY = "cd-rsv-v1";
let RSV_FILTER = "all";
function rsvTripId() { try { return (activeTrip() || {}).id || "_"; } catch (e) { return "_"; } }
function rsvAll() { try { const o = JSON.parse(localStorage.getItem(acctKey(RSV_KEY))); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
const rsvLoad = () => rsvClean(rsvAll()[rsvTripId()]);
function rsvSave(list) {
  const o = rsvAll(); o[rsvTripId()] = list;
  try { localStorage.setItem(acctKey(RSV_KEY), JSON.stringify(o)); return true; } catch (e) { toast("บันทึกไม่ได้ พื้นที่เครื่องเต็ม"); return false; }
}
/* v127: ลบทริป = ลบรายการจองของทริปนั้นในเครื่องด้วย (เก็บแยกจากข้อมูลทริป ถ้าไม่ลบจะค้างและเปิดดูไม่ได้) */
/* v128: คืน true เมื่อรายการจองของทริปนี้ไม่เหลือในเครื่องแน่ๆ (อ่านกลับตรวจ) · false = ลบไม่สำเร็จ (พื้นที่เต็ม/เขียนไม่ได้) ผู้เรียกต้องยกเลิกการลบทริป ไม่งั้นรหัสจอง/เบอร์จะค้างโดยไม่มีทริปให้เปิดดู */
function rsvDropTrip(tripId) {
  try {
    const raw = localStorage.getItem(acctKey(RSV_KEY)); if (raw == null) return true;
    let o; try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== "object" || Array.isArray(o)) return false;   // อ่านไม่ออก = ไม่รู้ว่ามีอะไรค้าง ไม่ถือว่าลบแล้ว
    if (o[tripId] === undefined) return true;
    delete o[tripId]; localStorage.setItem(acctKey(RSV_KEY), JSON.stringify(o));
    if (typeof RP_KEEP !== "undefined") RP_KEEP.put(RP_KEEP.all());   // v163: รายละเอียดการ์ดที่จำไว้ของทริปนี้ ลบตาม
    const back = JSON.parse(localStorage.getItem(acctKey(RSV_KEY)) || "{}"); return !!back && back[tripId] === undefined;
  } catch (e) { return false; }
}
const rsvCountOf = tripId => { try { return rsvClean(rsvAll()[tripId]).length; } catch (e) { return 0; } };
/* ถามก่อนลบทริปที่มีรายการจอง (ไม่มีรายการ = ไม่ถามเพิ่ม) */
async function rsvAskDrop(tripId) {
  const n = rsvCountOf(tripId); if (!n) return true;
  return askYes("ทริปนี้มีรายการจอง " + n + " รายการที่จดไว้ในเครื่อง จะถูกลบไปพร้อมทริป ลบต่อไหม?", "ลบรวมรายการจอง", "ยกเลิก", true);
}
const rsvDigits = s => String(s || "").replace(/[^\d+]/g, "");
function rsvMapUrl(q) { return tripCountry() === "cn" ? "https://uri.amap.com/search?keyword=" + encodeURIComponent(q) : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); }
function rsvDateLabel(iso) { if (!iso) return "ยังไม่ใส่วันที่"; if (typeof LANG !== "undefined" && LANG === "en") { const p = iso.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); } try { return flDateLabel(iso); } catch (e) { return iso; } }
const rsvLeftText = n => n === 0 ? "วันนี้" : n === 1 ? "พรุ่งนี้" : "อีก " + n + " วัน";

function rsvCardHTML(it, k) {
  const T = RSV_TYPES[it.type], st = RSV_STATUS[it.status] || RSV_STATUS.ok;
  const rows = [];
  T.f.forEach(([key, label]) => {
    const v = rsvStr(it[key]); if (!v || key === "who" || key === "title" || key === "date" || key === "time" || key === "endDate" || key === "endTime") return;
    if (it.type === "flight" && (key === "no" || key === "from" || key === "to")) return;
    rows.push(`<div class="rv-r"><span>${label}</span><b>${esc(v)}</b></div>`);
  });
  if (it.type === "flight" && rsvSeatOf(it)) rows.push(`<div class="rv-r"><span>ที่นั่ง</span><b>${esc(rsvSeatOf(it).replace(/,/g, ", "))}</b></div>`);
  const note = it.type === "flight" ? rsvNoteNoSeat(it.note) : it.note;
  const when = [it.date ? rsvDateLabel(it.date) : "", it.time || ""].filter(Boolean).join(" · ") + (it.endDate || it.endTime ? " → " + [it.endDate ? rsvDateLabel(it.endDate) : "", it.endTime || ""].filter(Boolean).join(" · ") : "");
  const q = it.address || it.dropoff || it.pickup || it.place || "";
  const links = (it.phone ? `<a class="btn" href="tel:${esc(rsvDigits(it.phone))}">📞 โทร</a>` : "") + (q ? `<a class="btn" href="${esc(rsvMapUrl(q))}" target="_blank" rel="noopener">🗺️ แผนที่</a>` : "");
  return `<div class="card rv-card rv-${it.status}" data-rid="${esc(it.id)}"><div class="panel">
    <div class="rv-h"><span class="rv-i" aria-hidden="true">${T.ico}</span><div class="rv-t"><b>${esc(rsvTitle(it))}</b><span class="mut">${T.th}</span>${rsvNames(it.who).length ? `<span class="who-l">${rsvNames(it.who).map(n => `<span class="who">👤 ${esc(n)}</span>`).join("")}</span>` : ""}</div><span class="rv-st">${st[0]} ${st[1]}</span></div>
    ${when ? `<div class="rv-w">🗓️ ${esc(when)}</div>` : ""}${rows.join("")}${note ? `<div class="rv-n">${esc(note)}</div>` : ""}
    <div class="acts rv-a">${links}<button class="btn" data-rv-copy="${esc(it.id)}">📋 คัดลอก</button><button class="btn" data-rv-edit="${esc(it.id)}">✏️ แก้ไข</button><button class="btn ghost" data-rv-del="${esc(it.id)}" style="color:var(--danger)">ลบ</button></div></div></div>`;
}

function renderRsv() {
  const el = document.getElementById("v-rsv"); if (!el) return;
  const all = rsvLoad(), today = rsvISO(new Date()), soon = rsvSoon(all, today, 3);
  if (RSV_FILTER !== "all" && !all.some(x => x.type === RSV_FILTER)) RSV_FILTER = "all";   // ประเภทที่กรองไว้ไม่เหลือแล้ว = กลับไปดูทั้งหมด
  const list = rsvSort(all).filter(x => RSV_FILTER === "all" || x.type === RSV_FILTER);
  const chips = [["all", "ทั้งหมด"]].concat(RSV_TYPE_ORDER.filter(t => all.some(x => x.type === t)).map(t => [t, RSV_TYPES[t].ico + " " + RSV_TYPES[t].th])).map(([k, l]) => `<button class="rv-chip${RSV_FILTER === k ? " on" : ""}" data-rv-f="${k}">${l}</button>`).join("");
  let body = "", lastDate = null;
  list.forEach(it => { const d = it.date || ""; if (d !== lastDate) { body += `<div class="section-title rv-d">${d ? esc(rsvDateLabel(d)) : "ยังไม่ใส่วันที่"}</div>`; lastDate = d; } body += rsvCardHTML(it); });
  const soonHTML = soon.length ? `<div class="rv-soon" role="status"><b>⏰ ใกล้ถึงแล้ว</b>${soon.map(s => `<div>${RSV_TYPES[s.it.type].ico} ${esc(rsvTitle(s.it))} · ${s.kind === "cancel" ? "ยกเลิกฟรีหมดเขต" : s.kind === "checkin" ? "เช็กอิน" : "ถึงวันจริง"} ${rsvLeftText(s.left)}</div>`).join("")}</div>` : "";
  el.innerHTML = `<div class="page-h"><h1>🧾 การจอง</h1><p class="mut">จดรายละเอียดที่จองไว้ เพื่อเปิดเช็กได้ทุกที่ เรียงตามวันและเวลา</p></div>
    <div class="rv-priv">🔒 รหัสจอง เบอร์โทร ราคา และโน้ต เก็บในเครื่องนี้เท่านั้น ไม่ส่งขึ้นเซิร์ฟเวอร์ · ชื่อ วัน เวลา และที่อยู่ที่พัก จะลงแผนรายวันให้ (ซิงก์ตามบัญชีของคุณ) · เพื่อนในทริปร่วมเห็นเลขเที่ยวบิน ที่นั่ง และชื่อเล่น</div>
    ${soonHTML}
    <div class="acts rv-top"><button class="btn primary" id="rv-add" style="--c:var(--accent)">➕ เพิ่มการจอง</button>${typeof rvaiStart === "function" ? rsvAiBtn("ส่งรูปให้ AI กรอก") : ""}${all.length ? `<button class="btn" id="rv-toplan">📅 อัปเดตลงแผนทุกวัน</button><button class="btn" id="rv-copyall">📋 คัดลอกทั้งหมดเป็นข้อความ</button>` : ""}</div>
    ${typeof rvaiStart === "function" ? `<p class="mut rv-ainote">📷 ส่งรูปใบจองหรือแคปหน้าจอยืนยัน (เลือกหลายรูปได้) ให้ Google Gemini AI อ่านแล้วกรอกให้ (สมาชิก ต้องมีเน็ต · ราว 5–30 วินาที) รูปถูกย่อและตัดตำแหน่ง GPS ในเครื่องก่อนส่ง และระบบพยายามลบหลังอ่านเสร็จ · Google AI Free Tier อาจนำข้อมูลไปปรับปรุงโมเดลและให้ผู้ตรวจสอบอ่านได้ ควรปิดบังข้อมูลสำคัญก่อนส่ง (<a href="privacy.html">นโยบายความเป็นส่วนตัว</a>) · รหัสจอง เบอร์โทร และราคาที่บันทึกเก็บในเครื่องนี้เท่านั้น</p>` : ""}
    ${all.length ? `<div class="rv-chips" role="group" aria-label="กรองตามประเภท">${chips}</div>${body || `<p class="mut" style="margin:14px">ไม่มีรายการในประเภทนี้</p>`}`
      : `<div class="card"><div class="panel rv-empty"><b>ยังไม่มีการจอง</b><p class="mut">จดไว้ที่นี่ เช่น ที่พัก ไฟลต์ รถรับส่ง ตั๋ว ประกัน eSIM จะได้เปิดเช็กรหัสจองและเบอร์โทรได้ในที่เดียว แม้ไม่มีเน็ต</p></div></div>`}`;
}

/* ---------- ฟอร์ม ---------- */
const rsvAiBtn = label => `<label class="btn rv-aibtn">📷 ${label}<input type="file" accept="image/*" multiple hidden data-rvai></label>`;
function rsvFieldHTML([k, l, ty, ph], v, miss) {
  if (ty === "kind") return `<label><span>${l}</span><select class="fld" data-k="${k}">${RSV_DOC_KINDS.map(x => `<option${x === v ? " selected" : ""}>${x}</option>`).join("")}</select></label>`;
  return `<label${miss ? ` class="rv-miss"` : ""}><span>${l}${miss ? ` <b class="rv-q">ไม่แน่ใจ</b>` : ""}</span><input class="fld" data-k="${k}" type="${ty === "num" ? "text" : ty}" value="${esc(v || "")}" ${ph ? `placeholder="${esc(ph)}"` : ""} autocomplete="off"${ty === "tel" ? ' inputmode="tel"' : ""}></label>`;
}
function rsvPickType(draft) {
  dlg(`<h3 style="margin-top:0">${draft ? "เลือกประเภทที่ถูกต้อง" : "เพิ่มการจอง: เลือกประเภท"}</h3>${!draft && typeof rvaiStart === "function" ? `<div class="acts" style="margin:0 0 10px">${rsvAiBtn("ส่งรูปให้ AI กรอกให้")}</div><p class="mut" style="font-size:var(--f15,15px);margin:0 0 10px;line-height:1.5">Google Gemini AI Free Tier (อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ระบบพยายามลบรูปหลังอ่านเสร็จ · ควรปิดบังข้อมูลสำคัญก่อนส่ง (<a href="privacy.html">นโยบายความเป็นส่วนตัว</a>)</p>` : ""}<div class="rv-types">${RSV_TYPE_ORDER.map(t => `<button class="btn" data-rv-type="${t}"><span aria-hidden="true">${RSV_TYPES[t].ico}</span> ${RSV_TYPES[t].th}</button>`).join("")}</div>
    <div class="acts" style="margin-top:12px"><button class="btn" id="rv-x">ยกเลิก</button></div>`);
  $("#rv-x").onclick = () => $("#dlg").close();
  document.querySelectorAll("#dlg [data-rv-type]").forEach(b => { b.onclick = () => rsvForm(null, b.dataset.rvType, draft); });
}
/* v151: ฟอร์มเที่ยวบินมีช่องที่นั่งแยก (เก็บเป็นท่อนในโน้ต) */
const rsvFormFields = ty => ty === "flight" ? RSV_TYPES.flight.f.flatMap(f => f[0] === "who" ? [["seat", "ที่นั่ง", "text", "เช่น 11A"], f] : [f]) : RSV_TYPES[ty].f;
function rsvForm(id, type, draft) {
  const all = rsvLoad(), cur = id ? all.find(x => x.id === id) : null; if (id && !cur) return;
  const ty = cur ? cur.type : type, T = RSV_TYPES[ty], v = cur || Object.assign({ type: ty, status: "ok" }, draft && draft.f ? draft.f : {}), miss = draft && Array.isArray(draft.miss) ? draft.miss : [], fv = k => k === "seat" && ty === "flight" ? rsvSeatOf(v) : v[k];
  dlg(`<h3 style="margin-top:0">${cur ? "แก้ไข" : "เพิ่ม"} ${T.ico} ${T.th}</h3>${draft && draft.plain ? `<p class="mut" style="margin:0 0 10px;font-size:15px">เที่ยวบินเดียวกัน ใส่ชื่อเล่นและที่นั่งของคนที่บินด้วย ถ้าจองคนละรหัสให้ใส่รหัสของเขา</p>` : draft ? `<div class="rv-ai-note" role="note">✨ AI กรอกให้จากรูป ตรวจให้ถูกก่อนกดบันทึก ช่องที่ AI อ่านไม่ได้เว้นว่างไว้ให้เติมเอง</div><div class="acts" style="margin:0 0 10px"><button class="btn" id="rv-ai-type">🔁 เปลี่ยนประเภท</button></div>` : ""}<div id="rv-form" class="fl-grid">${rsvFormFields(ty).map(f => rsvFieldHTML(f, f[2] === "kind" && !v[f[0]] ? RSV_DOC_KINDS[0] : fv(f[0]), !cur && miss.includes(f[0]) && !v[f[0]])).join("")}
    <label><span>สถานะ</span><select class="fld" data-k="status">${Object.entries(RSV_STATUS).map(([k, s]) => `<option value="${k}"${v.status === k ? " selected" : ""}>${s[0]} ${s[1]}</option>`).join("")}</select></label>
    <label style="grid-column:1/-1"><span>โน้ต</span><textarea class="fld" data-k="note" rows="3">${esc(ty === "flight" ? rsvNoteNoSeat(v.note) : v.note || "")}</textarea></label></div>
    ${ty === "flight" ? `<p class="mut" style="margin:8px 0 0;font-size:15px">ถ้าเป็นทริปร่วม เพื่อนในทริปจะเห็นชื่อเล่น เลขเที่ยวบิน และที่นั่ง · ไม่เห็นรหัสจอง</p>` : ""}
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="rv-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="rv-x">ยกเลิก</button></div>`);
  $("#rv-x").onclick = () => $("#dlg").close();
  const rt = $("#rv-ai-type"); if (rt) rt.onclick = () => rsvPickType(draft);
  $("#rv-ok").onclick = () => {
    const o = { id: cur ? cur.id : "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: ty };
    document.querySelectorAll("#rv-form [data-k]").forEach(x => { o[x.dataset.k] = x.value.trim(); });
    if (ty === "flight") rsvSetSeat(o, [o.seat, ...rsvNoteSeats(o.note).filter(x => !rsvSeats(o.seat).includes(x))].filter(Boolean).join(","));   // พิมพ์ "ที่นั่ง 11A" ไว้ในโน้ต = ใช้เป็นที่นั่ง ไม่ทิ้ง
    if (!rsvValid(o)) return toast(ty === "flight" ? "ใส่เลขไฟลต์หรือต้นทาง/ปลายทาง" : "ใส่ชื่อหรือหัวข้อก่อนบันทึก");
    const de = rsvDateErr(o) || (ty === "flight" && !(cur && o.from === cur.from && o.to === cur.to) ? apFix(o) : ""); if (de) return toast(de);
    const c = rsvClean([o])[0], next = cur ? all.map(x => x.id === cur.id ? c : x) : all.concat(c);
    if (!rsvSave(next)) return;
    if (draft && draft.jid && typeof rvaiCleanup === "function") rvaiCleanup(draft.jid);
    $("#dlg").close(); renderRsv(); if (typeof view !== "undefined" && view !== "rsv") renderAll(); toast("บันทึกแล้ว" + (typeof rsvPlanMsg === "function" ? rsvPlanMsg() : ""));
  };
}

document.addEventListener("click", ev => {
  const t = ev.target && ev.target.closest ? ev.target.closest("[data-rv-f],[data-rv-copy],[data-rv-edit],[data-rv-del],#rv-add,#rv-copyall") : null; if (!t) return;
  if (t.dataset.rvF) { RSV_FILTER = t.dataset.rvF; return renderRsv(); }
  if (t.id === "rv-add") return rsvPickType();
  if (t.id === "rv-copyall") return copy(rsvTextAll(rsvLoad()));
  const id = t.dataset.rvCopy || t.dataset.rvEdit || t.dataset.rvDel, it = rsvLoad().find(x => x.id === id); if (!it) return;
  if (t.dataset.rvCopy) return copy(rsvText(it));
  if (t.dataset.rvEdit) return rsvForm(id);
  confirmDlg("ลบรายการ " + rsvTitle(it) + "? ที่ลงไว้ในแผนรายวันจากรายการนี้จะถูกเอาออกด้วย", () => { if (!rsvSave(rsvLoad().filter(x => x.id !== id))) return; renderRsv(); toast("ลบแล้ว" + (typeof rsvPlanMsg === "function" ? rsvPlanMsg() : "")); });
});
