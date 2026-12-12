/* ===== ช่องวันที่แบบ วัน/เดือน/ปี (วว/ดด/ปปปป) ใช้ทั้งแอป แทน input type=date ที่แสดงตามภาษาเครื่อง =====
   พิมพ์ตัวเลขล้วนได้ (เช่น 10042027 → 10/04/2027) รับปี ค.ศ. หรือ พ.ศ. (ปี ≥ 2400 ถือเป็น พ.ศ.) */
const dmyOf = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso.slice(8) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "";
function dmyToISO(s) {
  const m = String(s || "").trim().match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4})$/); if (!m) return "";
  const d = +m[1], mo = +m[2]; let y = +m[3]; if (y >= 2400) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
  return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
const dateInputHTML = (id, iso, label) => `<span class="dmy-w"><input class="fld dmy" id="${id}" inputmode="numeric" maxlength="10" placeholder="วว/ดด/ปปปป" value="${dmyOf(iso)}" autocomplete="off" aria-label="${label || "วันที่"}"><button type="button" class="dmy-pk" data-pk="${id}" aria-label="เลือกจากปฏิทิน">📅</button></span>`;
document.addEventListener("input", e => {
  const el = e.target; if (!el.classList || !el.classList.contains("dmy")) return;
  const dg = el.value.replace(/\D/g, "").slice(0, 8);
  el.value = dg.length > 4 ? dg.slice(0, 2) + "/" + dg.slice(2, 4) + "/" + dg.slice(4) : dg.length > 2 ? dg.slice(0, 2) + "/" + dg.slice(2) : dg;
}, true);
/* ปุ่ม 📅 เปิดปฏิทินในแอป (ตารางเดือน แตะวันที่ได้เลย) แล้วเขียนกลับเป็น วว/ดด/ปปปป · ไม่พึ่งปฏิทินของเครื่อง จึงไม่เพี้ยนเป็น เดือน/วัน/ปี */
const DMY_MON = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const DMY_WD = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
function dmyCalHTML(y, m, selISO, peerISO, rangeA, rangeB) {
  const first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const now = new Date(), today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  let cells = ""; for (let k = 0; k < first; k++) cells += "<span></span>";
  for (let d = 1; d <= n; d++) {
    const iso = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
    const cls = ["dc-d", iso === selISO ? "sel" : "", iso === peerISO ? "peer" : "", rangeA && rangeB && iso > rangeA && iso < rangeB ? "rng" : "", iso === today ? "today" : ""].join(" ");
    cells += `<button type="button" class="${cls}" data-dcd="${iso}">${d}</button>`;
  }
  return `<div class="dmy-cal-h"><button type="button" class="btn" data-dcm="-1" aria-label="เดือนก่อนหน้า">‹</button><span class="dmy-cal-t"><b>${DMY_MON[m]}</b> <b>${y}</b></span><button type="button" class="btn" data-dcm="1" aria-label="เดือนถัดไป">›</button></div>
    <div class="dmy-cal-w">${DMY_WD.map(w => `<span>${w}</span>`).join("")}</div><div class="dmy-cal-g">${cells}</div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".dmy-pk"); if (!b) return;
  const w = b.parentNode, t = w.querySelector(".dmy"), host = w.closest(".row2") || w;
  const old = document.getElementById("dmy-cal"), same = old && old.dataset.for === t.id; if (old) old.remove(); if (same) return;
  const row = w.closest(".row2"), peerEl = row ? [...row.querySelectorAll(".dmy")].find(x => x !== t) : null;
  const isFirst = !peerEl || (row.querySelector(".dmy") === t);
  const val = () => dmyToISO(t.value), peer = () => (peerEl ? dmyToISO(peerEl.value) : "");
  const base = (!isFirst && peer() && (!val() || val() < peer())) ? peer() : (val() || peer() || new Date().toISOString().slice(0, 10));
  let y = +base.slice(0, 4), m = +base.slice(5, 7) - 1;
  const box = document.createElement("div"); box.id = "dmy-cal"; box.className = "dmy-cal"; box.dataset.for = t.id; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "เลือกวันที่");
  const draw = () => {
    const a = isFirst ? val() : peer(), c = isFirst ? peer() : val();
    box.innerHTML = dmyCalHTML(y, m, val(), peer(), a, c) + `<div class="dmy-cal-f"><span>รูปแบบ วัน/เดือน/ปี</span><button type="button" class="btn" data-dcx="1">ปิด</button></div>`;
  };
  box.onclick = ev => {
    const mv = ev.target.closest("[data-dcm]"), dd = ev.target.closest("[data-dcd]"), cx = ev.target.closest("[data-dcx]");
    if (mv) { m += +mv.dataset.dcm; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }
    else if (dd) { t.value = dmyOf(dd.dataset.dcd); t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); box.remove(); }
    else if (cx) box.remove();
  };
  draw(); host.insertAdjacentElement("afterend", box);
});
document.addEventListener("scroll", e => { const el = e.target; if (el && el.classList && el.id === "subnav" && typeof subnavHint === "function") subnavHint(el); }, true);
