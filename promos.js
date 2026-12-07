/* ===== โปรโมชันร้านอาหาร/จองร้านสำหรับสมาชิก (โครงระบบ) =====
   ข้อมูลโปรต้องมาจากข้อตกลงกับร้านหรือแพลตฟอร์มจริงเท่านั้น (ห้ามใส่โปรที่ไม่มีจริง) ตอนนี้ยังไม่มีรายการ
   เพิ่มรายการได้ที่นี่ หรือภายหลังย้ายไปดึงจากเซิร์ฟเวอร์ (Supabase ตาราง promos) ได้ เมื่อมีระบบสมาชิกและพาร์ตเนอร์:
     { match: ["海底捞"], city: "chengdu", title: "ส่วนลด 10%", detail: "แจ้งรหัสกับพนักงานตอนชำระเงิน",
       code: "WANLA10", url: "https://...", book: "https://... (ลิงก์จองโต๊ะ/สั่งอาหาร)", until: "2027-03-31", tier: "sub" }
   tier "sub" = เห็นรหัส/ลิงก์เฉพาะสมาชิก · tier "all" = ทุกคนเห็น */
const PROMOS = [];
const isSubscriber = () => typeof subActive === "function" && subActive();   // สิทธิ์สมาชิก (subs.js) ตอนนี้เป็นเดโม่ในเครื่อง

function promoFor(p) {
  if (!PROMOS.length || !p || !p.zh) return null;
  const today = new Date().toISOString().slice(0, 10);
  return PROMOS.find(x => x.match.some(m => p.zh.includes(m)) && (!x.until || x.until >= today) && (!x.city || typeof tripCity !== "function" || tripCity() === x.city)) || null;
}
function promoHTML(p) {
  const x = promoFor(p); if (!x) return "";
  const open = x.tier === "all" || isSubscriber();
  if (!open) return `<div class="promo lock">🔒 ร้านนี้มีโปรสำหรับสมาชิก Wanla<small>${esc(x.title)}</small></div>`;
  return `<div class="promo">🎁 <b>${esc(x.title)}</b>${x.detail ? `<small>${esc(x.detail)}</small>` : ""}${x.code ? `<small>รหัส <b>${esc(x.code)}</b></small>` : ""}
    <span class="acts">${x.url ? `<a class="btn sm primary" href="${esc(x.url)}" target="_blank" rel="noopener" style="--c:var(--accent)">ใช้ส่วนลด</a>` : ""}${x.book ? `<a class="btn sm" href="${esc(x.book)}" target="_blank" rel="noopener">🍽 จองโต๊ะ</a>` : ""}</span></div>`;
}
