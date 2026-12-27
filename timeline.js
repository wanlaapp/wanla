/* ===== Daily Timeline: เวลาถึง/ออกของแต่ละจุด =====
   เวลาออกจากที่พัก (day.startTime) + เวลาเดินทางโดยประมาณ (legEstimate) + เวลาที่อยู่แต่ละจุด (p.stay หรือค่าตามประเภท)
   + เวลานัด/จองไว้ (p.at = รอถึงเวลานั้น) + เวลาไฟลต์จากการ์ดไฟลต์ */
const STAY_DEFAULT = { see: 90, eat: 60, cafe: 45, shop: 60 };
const stayOf = p => p.stay != null && p.stay !== "" ? +p.stay : STAY_DEFAULT[p.tag] || 60;
const toMin = s => { const m = String(s || "").match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
const hhmm = m => { if (m == null) return ""; const d = Math.floor(m / 1440), r = ((m % 1440) + 1440) % 1440; return String(Math.floor(r / 60)).padStart(2, "0") + ":" + String(r % 60).padStart(2, "0") + (d > 0 ? " (+1)" : ""); };
const AIRPORT_EARLY = 120;   // นาทีที่ควรถึงสนามบินก่อนเครื่องออก (ต่างประเทศ ~2-3 ชม. ในประเทศ ~1.5-2 ชม.)

/* คืน array ตามลำดับ sequence(day): { arr, dep, stay, wait, late, warn } (นาทีนับจากเที่ยงคืน) */
function dayTimeline(day, di) {
  const seq = sequence(day), iso = typeof tripISO === "function" ? tripISO(di) : "";
  const fl = (typeof S !== "undefined" && S.flights || []).filter(f => f.date === iso);
  const depFlight = p => fl.find(f => f.from === p.code), arrFlight = (p, prev) => fl.find(f => f.to === p.code && prev && f.from === prev.code) || fl.find(f => f.to === p.code);   // จับคู่ตามต้นทางก่อน (วันเดียวมีหลายเที่ยวที่ไป BKK)
  let t = toMin(day.startTime) ?? 9 * 60;
  const out = [];
  seq.forEach((p, i) => {
    const r = { arr: null, dep: null, stay: 0 };
    if (i > 0) {
      const prev = seq[i - 1];
      if (p.leg === "flight") { const f = arrFlight(p, prev) || {}; const a = toMin(f.arr); if (a != null) { if (a < t - 120) t = a + 1440 * Math.ceil((t - a) / 1440); else t = Math.max(t, a); } else r.noArr = true; }
      else { const e = legEstimate(prev, p); if (e) t += e.min; }
    }
    if (p.kind === "air") {
      const f = p.leg === "flight" && i < seq.length - 1 && seq[i + 1].leg !== "flight" ? null : depFlight(p), d = f ? toMin(f.dep) : null;
      if (i === 0 || airGap(seq[i - 1], p)) { if (d != null) t = d; r.dep = t; if (f) r.fdep = f.dep; }   // จุดแรก หรือสนามบินแยกที่ไม่ได้ต่อจากเที่ยวก่อน = เริ่มนับที่เวลาเครื่องออก
      else {
        r.arr = r.noArr ? null : t;   // ไม่ได้ใส่เวลาถึง = ไม่แสดง (ไม่เอาเวลาเริ่มวันมาเป็นเวลาเครื่องลง)
        if (f && d != null) {
          r.fdep = f.dep; if (d - t > 0) r.spare = d - t;
          if (p.leg === "flight") { if (t > d - 60) r.warn = `เวลาต่อเครื่องน้อย (เครื่องออก ${f.dep})`; }   // ต่อเครื่อง
          else if (t > d - AIRPORT_EARLY) r.warn = `ถึงสนามบินช้า ควรถึงก่อนเครื่องออก (${f.dep}) ราว 2 ชม.`;
          if (seq[i + 1] && seq[i + 1].leg === "flight") t = Math.max(t, d);
        }
      }
    } else if (p.kind === "hotel") {
      if (i === 0) r.dep = t; else r.arr = t;
    } else {   // จุดเที่ยว
      const at = toMin(p.at);
      if (at != null) { if (at > t) { r.wait = at - t; t = at; } else if (t > at + 5) r.late = t - at; }
      r.arr = t; r.stay = stayOf(p); t += r.stay; r.dep = t;
    }
    out.push(r);
  });
  return out;
}
const tRange = r => r.arr != null && r.dep != null && r.dep !== r.arr ? hhmm(r.arr) + "–" + hhmm(r.dep) : hhmm(r.arr ?? r.dep);
/* ป้ายเวลาแบบย่อ อยู่แถวเดียวกับชื่อ: บนเป็นเวลาเริ่ม ล่างเป็นเวลาออก/ข้อความสั้น (รายละเอียดเต็มอยู่ในการ์ดตอนกดเปิด) */
function timeMiniHTML(p, r, stopIdx) {
  if (!r) return "";
  const box = (top, sub, bad, attr) => `<${attr ? "button" : "span"} class="tmini ${bad ? "bad" : ""}${p.kind === "stop" ? "" : " tm-l"}" ${attr || ""}><b>${top.replace(" (+1)", ' <span class="tm-nd">(+1)</span>')}</b><i>${sub}</i></${attr ? "button" : "span"}>`;
  if (p.kind === "stop") {
    const a = hhmm(r.arr ?? r.dep), d = r.dep != null && r.dep !== r.arr ? "–" + hhmm(r.dep) : "";
    return box(esc(a), esc(r.late ? "⚠️ ช้า" : d), r.late, `data-stay="${stopIdx}" aria-label="ตั้งเวลา ${esc(tRange(r))}"`);
  }
  if (p.kind === "hotel") return r.dep != null ? box(esc(hhmm(r.dep)), "ออก", false, `data-tstart="1" aria-label="เวลาออกจากที่พัก"`) : box(esc(hhmm(r.arr)), "ถึง", false);
  if (p.kind === "air") return r.fdep ? box(esc(r.fdep), "✈ ออก", !!r.warn) : r.arr != null ? box(esc(hhmm(r.arr)), "ถึง", !!r.warn) : "";
  return "";
}
/* ป้ายเวลาบนการ์ด */
function timeChipHTML(p, r, stopIdx) {
  if (!r) return "";
  if (p.kind === "stop") {
    const extra = r.wait ? ` · รอ ${fmtMin(r.wait)}` : r.late ? ` · ⚠️ ไปถึงช้ากว่านัด ${fmtMin(r.late)}` : "";
    return `<button class="tchip ${r.late ? "bad" : ""}" data-stay="${stopIdx}" aria-label="ตั้งเวลา">🕘 ${tRange(r)}${p.at ? " · นัด " + esc(p.at) : ""} <i>อยู่ ${fmtMin(r.stay)}${extra}</i></button>`;
  }
  if (p.kind === "hotel") return r.dep != null ? `<button class="tchip" data-tstart="1">🕘 ออก ${hhmm(r.dep)} <i>แตะเพื่อเปลี่ยน</i></button>` : `<span class="tchip">🏁 ถึง ~${hhmm(r.arr)}</span>`;
  if (p.kind === "air") {   // แสดงเฉพาะที่ป้ายเวลาเล็กไม่ได้บอก (ถึง+ออกพร้อมกัน/คำเตือน) ไม่มีอะไรเพิ่ม = ไม่วาดป้ายเปล่า ไม่ซ้ำเวลา
    const both = r.arr != null && r.fdep ? "🕘 ถึง ~" + hhmm(r.arr) + " · ✈ ออก " + esc(r.fdep) : "";
    const note = r.warn ? ` <i>⚠️ ${esc(r.warn)}</i>` : p.leg !== "flight" && r.spare > 240 ? ` <i>ถึงก่อนเครื่องออก ~${fmtMin(r.spare)} เพิ่มเวลาจุดก่อนหน้าได้</i>` : "";
    return both || note ? `<span class="tchip ${r.warn ? "bad" : ""}">${both}${note}</span>` : "";
  }
  return "";
}

/* หน้าต่างตั้งเวลาของจุด: เวลาที่อยู่ + เวลานัด */
function stayDialog(idx) {
  const day = S.days[cur], p = day.points[idx]; if (!p) return;
  const cur0 = stayOf(p), presets = [15, 30, 45, 60, 90, 120, 180, 240];
  dlg(`<h3 style="margin-top:0">🕘 เวลาที่ ${esc(String(p.name).split(" · ")[0])}</h3>
    <label class="flab">อยู่นานเท่าไหร่</label>
    <div class="sg-f" id="st-pre">${presets.map(m => `<button class="sg-tag ${m === cur0 ? "on" : ""}" data-m="${m}">${m < 60 ? m + " นาที" : m / 60 + " ชม."}</button>`).join("")}</div>
    <input class="fld" id="st-min" type="number" inputmode="numeric" min="0" step="5" value="${cur0}">
    <label class="flab">เวลานัด / จองไว้ (ไม่บังคับ)</label>
    <input class="fld" id="st-at" type="time" value="${esc(p.at || "")}">
    <p class="mut" style="margin:0 0 10px;font-size:15px">ถ้าใส่เวลานัด แอปจะถือว่าต้องถึงตอนนั้น (ไปถึงก่อนจะรอ ถ้าไปไม่ทันจะเตือน) ค่าเริ่มต้นของเวลาที่อยู่: เที่ยว 90 นาที กิน 60 คาเฟ่ 45 ช้อป 60</p>
    <div class="acts"><button class="btn primary" id="st-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="st-x">ยกเลิก</button>${p.stay != null || p.at ? `<button class="btn ghost" id="st-rst">ใช้ค่าเริ่มต้น</button>` : ""}</div>`);
  $("#st-pre").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; $("#st-min").value = b.dataset.m; document.querySelectorAll("#st-pre .on").forEach(x => x.classList.remove("on")); b.classList.add("on"); };
  $("#st-x").onclick = () => $("#dlg").close();
  const rst = $("#st-rst"); if (rst) rst.onclick = () => { delete p.stay; delete p.at; save(); $("#dlg").close(); renderDays(); };
  $("#st-ok").onclick = () => {
    const m = parseInt($("#st-min").value, 10), at = $("#st-at").value;
    if (!isNaN(m) && m >= 0) { if (m === (STAY_DEFAULT[p.tag] || 60)) delete p.stay; else p.stay = m; }
    if (at) p.at = at; else delete p.at;
    save(); $("#dlg").close(); renderDays();
  };
}
/* เวลาออกจากที่พักของวัน */
function startTimeDialog() {
  const day = S.days[cur];
  dlg(`<h3 style="margin-top:0">🕘 เริ่มวันกี่โมง · DAY ${esc(day.no)}</h3>
    <label class="flab">เวลาออกจากที่พัก / เริ่มจุดแรก</label>
    <input class="fld" id="sd-t" type="time" value="${esc(day.startTime || "09:00")}">
    <div class="sg-f" id="sd-pre">${["07:00", "08:00", "09:00", "10:00", "11:00"].map(t => `<button class="sg-tag" data-t="${t}">${t}</button>`).join("")}</div>
    <div class="acts" style="margin-top:8px"><button class="btn primary" id="sd-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="sd-x">ยกเลิก</button></div>`);
  $("#sd-pre").onclick = e => { const b = e.target.closest("[data-t]"); if (b) $("#sd-t").value = b.dataset.t; };
  $("#sd-x").onclick = () => $("#dlg").close();
  $("#sd-ok").onclick = () => { const v = $("#sd-t").value; if (v) day.startTime = v; else delete day.startTime; save(); $("#dlg").close(); renderDays(); };
}
