/* ===== ช่องวันที่แบบ วัน/เดือน/ปี (วว/ดด/ปปปป) ใช้ทั้งแอป แทน input type=date ที่แสดงตามภาษาเครื่อง =====
   พิมพ์ตัวเลขล้วนได้ (เช่น 10042027 → 10/04/2027) รับปี ค.ศ. หรือ พ.ศ. (ปี ≥ 2400 ถือเป็น พ.ศ.) */
const dmyOf = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso.slice(8) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "";
function dmyToISO(s) {
  const m = String(s || "").trim().match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4})$/); if (!m) return "";
  const d = +m[1], mo = +m[2]; let y = +m[3]; if (y >= 2400) y -= 543;
  const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "";
  return y + "-" + String(mo).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
const dateInputHTML = (id, iso, label) => `<span class="dmy-w"><input class="fld dmy" id="${id}" inputmode="numeric" maxlength="10" placeholder="วว/ดด/ปปปป" value="${dmyOf(iso)}" autocomplete="off" aria-label="${label || "วันที่"}"><button type="button" class="dmy-pk" data-pk="${id}" aria-label="เลือกจากปฏิทิน">📅</button><input type="date" class="dmy-nat" tabindex="-1" aria-hidden="true" data-nat="${id}"></span>`;
document.addEventListener("input", e => {
  const el = e.target; if (!el.classList || !el.classList.contains("dmy")) return;
  const dg = el.value.replace(/\D/g, "").slice(0, 8);
  el.value = dg.length > 4 ? dg.slice(0, 2) + "/" + dg.slice(2, 4) + "/" + dg.slice(4) : dg.length > 2 ? dg.slice(0, 2) + "/" + dg.slice(2) : dg;
}, true);
/* ปุ่ม 📅 เปิดปฏิทินของเครื่อง แล้วเขียนกลับเป็น วว/ดด/ปปปป (รูปแบบข้อมูลเดิม) */
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest(".dmy-pk"); if (!b) return;
  const w = b.parentNode, t = w.querySelector(".dmy"), n = w.querySelector(".dmy-nat");
  n.value = dmyToISO(t.value) || ""; n.onchange = () => { if (!n.value) return; t.value = dmyOf(n.value); t.dispatchEvent(new Event("input", { bubbles: true })); };
  try { n.showPicker(); } catch (_) { t.focus(); if (typeof toast === "function") toast("พิมพ์วันที่เป็น วว/ดด/ปปปป ในช่องได้เลย"); }
});
document.addEventListener("scroll", e => { const el = e.target; if (el && el.classList && el.id === "subnav" && typeof subnavHint === "function") subnavHint(el); }, true);
