/* แผ่นเมนูเลื่อนขึ้น (dialog.sheet): แถบขีดด้านบน แตะ = ปิด · ดึงลง = ปิด · ดึงจากเนื้อหาตอนอยู่บนสุดก็ปิดได้
   ไม่มีเครือข่าย/ข้อมูล: จัดการท่าทางล้วนๆ ทำงานกับ #dlg ตัวเดียว (ปุ่ม ← ย้อนกลับ, Esc, ปุ่มย้อนของเครื่อง ยังใช้ได้ตามเดิม) */
(function sheetGrip() {
  const TAP_PX = 8, TAP_MS = 600, SLOP = 14;          // ขยับไม่เกิน 8px และไม่นานเกิน 0.6 วิ = แตะ
  const CLOSE_PX = 80, FLING_V = 0.6, FLING_MIN = 24;   // ลากเกิน 80px หรือปัดลงเร็ว (≥0.6px/ms และ ≥24px) = ปิด
  const dlgEl = () => document.getElementById("dlg");
  const isSheet = d => !!(d && d.open && d.classList.contains("sheet"));
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  let busy = false;   // กำลังเล่นแอนิเมชันปิด/เด้งกลับ

  function reset(d) { if (!d) { busy = false; return; } d.style.transition = ""; d.style.transform = ""; busy = false; }
  function move(d, dy) { d.style.transition = "none"; d.style.transform = dy > 0 ? "translateY(" + Math.round(dy) + "px)" : ""; }
  function snapBack(d) {
    if (reduce()) return reset(d);
    busy = true; d.style.transition = "transform .2s ease"; d.style.transform = "";
    setTimeout(() => { if (d.style.transform === "") reset(d); }, 240);
  }
  function closeSheet(d, animate) {
    if (!d.open) return reset(d);
    if (!animate || reduce()) { d.close(); return reset(d); }
    busy = true; d.style.transition = "transform .18s ease-in"; d.style.transform = "translateY(" + (innerHeight) + "px)";
    setTimeout(() => { if (d.open) d.close(); reset(d); }, 190);
  }
  /* ตัดสินตอนปล่อยนิ้ว: ระยะ/ความเร็ว */
  function release(d, dy, v) { if (dy >= CLOSE_PX || (v >= FLING_V && dy >= FLING_MIN)) closeSheet(d, true); else snapBack(d); }

  /* 1) แถบขีด: เมาส์/นิ้ว/ปากกา (pointer events; ตัวแถบตั้ง touch-action:none จึงไม่ถูกเบราว์เซอร์แย่งไปเลื่อนหน้า) */
  let g = null;
  document.addEventListener("pointerdown", e => {
    const grip = e.target.closest && e.target.closest(".sh-grip"), d = dlgEl();
    if (!grip || !isSheet(d) || busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    g = { id: e.pointerId, y0: e.clientY, t0: Date.now(), py: e.clientY, pt: Date.now(), v: 0, drag: false, el: grip };
    try { grip.setPointerCapture(e.pointerId); } catch (x) { }
  });
  document.addEventListener("pointermove", e => {
    const d = dlgEl(); if (!g || e.pointerId !== g.id || !isSheet(d)) return;
    const dy = e.clientY - g.y0, now = Date.now();
    if (!g.drag && Math.abs(dy) > TAP_PX) g.drag = true;
    if (g.drag) { const dt = Math.max(1, now - g.pt); g.v = (e.clientY - g.py) / dt; g.py = e.clientY; g.pt = now; move(d, dy); }
  });
  const gEnd = (e, cancelled) => {
    const d = dlgEl(); if (!g || e.pointerId !== g.id) return; const s = g; g = null;
    try { s.el.releasePointerCapture(s.id); } catch (x) { }
    if (!isSheet(d)) return reset(d);
    if (cancelled) return snapBack(d);
    const dy = e.clientY - s.y0;
    if (!s.drag && Date.now() - s.t0 <= TAP_MS) return closeSheet(d, false);   // แตะ = ปิดทันที
    release(d, dy, s.v);
  };
  document.addEventListener("pointerup", e => gEnd(e, false));
  document.addEventListener("pointercancel", e => gEnd(e, true));

  /* 2) ดึงลงจากเนื้อหา: เฉพาะตอนเนื้อหาเลื่อนอยู่บนสุดตั้งแต่เริ่มแตะ และนิ้วเคลื่อนลงเป็นหลัก
      (เลื่อนดูเนื้อหาขึ้น/ลงตามปกติไม่ปิด) */
  let t = null;
  document.addEventListener("touchstart", e => {
    const d = dlgEl(); t = null;
    if (!isSheet(d) || busy || e.touches.length !== 1 || !d.contains(e.target)) return;
    if (e.target.closest(".sh-grip,input,textarea,select")) return;
    const p = e.touches[0];
    t = { x: p.clientX, y: p.clientY, y0: p.clientY, top: d.scrollTop <= 0, drag: false, py: p.clientY, pt: Date.now(), v: 0 };
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    const d = dlgEl(); if (!t || !t.top || !isSheet(d)) return;
    const p = e.touches[0], dy = p.clientY - t.y, dx = p.clientX - t.x;
    if (!t.drag) {
      if (dy < -4 || Math.abs(dx) > Math.abs(dy) + 4 && Math.abs(dx) > 10) { t = null; return; }   // เลื่อนขึ้น/แนวนอน = ไม่ใช่ดึงปิด
      if (dy > SLOP && d.scrollTop <= 0) { t.drag = true; t.y0 = p.clientY; } else return;            // เริ่มนับระยะจากจุดที่เริ่มดึงจริง ไม่กระชาก
    }
    if (e.cancelable) e.preventDefault();
    const now = Date.now(), dt = Math.max(1, now - t.pt); t.v = (p.clientY - t.py) / dt; t.py = p.clientY; t.pt = now;
    move(d, p.clientY - t.y0);
  }, { passive: false });
  const tEnd = cancelled => e => {
    const d = dlgEl(); if (!t) return; const s = t; t = null;
    if (!s.drag) return;
    if (!isSheet(d)) return reset(d);
    const p = (e.changedTouches && e.changedTouches[0]) || null, dy = p ? p.clientY - s.y0 : 0;
    if (cancelled) return snapBack(d);
    release(d, dy, s.v);
  };
  document.addEventListener("touchend", tEnd(false));
  document.addEventListener("touchcancel", tEnd(true));

  /* 3) แตะพื้นหลังมืดนอกแผ่น = ปิด (เฉพาะ bottom sheet) */
  document.addEventListener("click", e => {
    const d = dlgEl(); if (!isSheet(d) || e.target !== d || busy) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet(d, false);
  });

  /* ปิดด้วยทางอื่น (Esc / ← ย้อนกลับ / เลือกเมนู): ล้างค่าที่ค้าง */
  document.addEventListener("close", e => { if (e.target && e.target.id === "dlg") { g = null; t = null; reset(e.target); } }, true);
})();
