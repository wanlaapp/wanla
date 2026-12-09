/* ===== ชุมชนที่เที่ยวปักหมุด (ทดลอง v116) · ส่วนคำนวณล้วน ไม่แตะหน้าจอ/เครือข่าย =====
   ตรวจด้วย scripts/check-community.mjs (โหลดไฟล์นี้ใน Node ได้) · ชื่อทุกตัวขึ้นต้น cm/CM_ กันชนกับไฟล์อื่น */
const CM_CATS = [
  { k: "photo", ico: "📸", th: "จุดถ่ายรูป", tag: "see" },
  { k: "food", ico: "🍜", th: "อาหาร", tag: "eat" },
  { k: "sight", ico: "📍", th: "ที่เที่ยว", tag: "see" },
  { k: "stay", ico: "🛏", th: "ที่พัก", tag: "see" },
  { k: "tip", ico: "💡", th: "เคล็ดลับ", tag: "see" }
];
const CM_CAP_MAX = 500, CM_NAME_MAX = 80, CM_PHOTO_MAX = 2, CM_LONG_SIDE = 1080, CM_BYTES_MAX = 300 * 1024;
const cmCat = k => CM_CATS.find(c => c.k === k) || CM_CATS[2];

/* ตัวกรองคำหยาบแบบพื้นฐาน (ไม่ใช่ตัวกรองสมบูรณ์: ผู้ใช้กดรายงาน/ซ่อนได้ และโพสต์ถูกรายงานครบ 3 คนซ่อนอัตโนมัติ) */
const CM_BAD = ["ควย", "เหี้ย", "สัส", "ไอ้สัตว์", "อีสัตว์", "เย็ด", "หี", "แม่ง", "ชาติหมา", "fuck", "shit", "bitch", "cunt", "nigger", "porn", "xxx", "casino", "คาสิโน", "แทงบอล", "พนัน"];
const cmNorm = s => String(s || "").toLowerCase().normalize("NFKC").replace(/[​-‍﻿]/g, "").replace(/[\s._\-*]+/g, " ");
function cmBadWord(text) {
  const n = cmNorm(text), tight = n.replace(/ /g, "");
  const toks = n.split(" ");
  for (const w of CM_BAD) {
    if (w.length <= 2) { if (toks.includes(w)) return w; continue; }   // คำสั้น (เช่น หี) ต้องเป็นทั้งคำ กันเข้าใจผิดกับคำปกติ
    if (/^[a-z]+$/.test(w) ? tight.includes(w) : n.includes(w) || tight.includes(w)) return w;
  }
  return "";
}
const cmLinkCount = t => (String(t || "").match(/https?:\/\/|www\./gi) || []).length;
/* ตรวจโพสต์ก่อนส่ง: คืนข้อความผิดพลาด (ไทย) หรือ "" ถ้าผ่าน */
function cmValidate(p) {
  const name = String(p.place_name || "").trim(), cap = String(p.caption || "").trim();
  if (!name) return "ใส่ชื่อสถานที่";
  if (name.length > CM_NAME_MAX) return "ชื่อสถานที่ยาวเกิน " + CM_NAME_MAX + " ตัวอักษร";
  if (!CM_CATS.some(c => c.k === p.category)) return "เลือกประเภทโพสต์";
  if (!Array.isArray(p.ll) || !isFinite(p.ll[0]) || !isFinite(p.ll[1])) return "เลือกตำแหน่งของสถานที่";
  if (cap.length > CM_CAP_MAX) return "คำบรรยายยาวเกิน " + CM_CAP_MAX + " ตัวอักษร";
  if (cmBadWord(name + " " + cap)) return "ข้อความมีคำที่ไม่เหมาะสม แก้ไขแล้วลองใหม่";
  if (cmLinkCount(cap) > 2) return "ใส่ลิงก์ได้ไม่เกิน 2 ลิงก์";
  if ((p.photos || 0) > CM_PHOTO_MAX) return "แนบรูปได้ไม่เกิน " + CM_PHOTO_MAX + " รูป";
  if ((p.photos || 0) > 0 && !p.own) return "ติ๊กยืนยันว่าเป็นรูปที่คุณถ่ายเอง";
  return "";
}

/* ขนาดรูป: ด้านยาวสุด ≤ max (ไม่ขยายรูปเล็ก) */
function cmFit(w, h, max) {
  max = max || CM_LONG_SIDE; const m = Math.max(w, h);
  if (m <= max) return { w: Math.round(w), h: Math.round(h) };
  const k = max / m; return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/* ลบข้อมูลแฝงในไฟล์ JPEG ระดับไบต์: EXIF/GPS (APP1) · APP2 (ICC/FlashPix) · APP3-APP13 (IPTC/Photoshop) · APP15 · ข้อความ COM
   เก็บ APP0 (JFIF) กับ APP14 (Adobe สีของภาพ) และตัวภาพทั้งหมดไว้ */
function cmStripJpeg(u8) {
  if (!u8 || u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) throw new Error("not jpeg");
  const out = [u8.subarray(0, 2)]; let i = 2;
  while (i < u8.length) {
    if (u8[i] !== 0xFF) { out.push(u8.subarray(i)); break; }
    let m = u8[i + 1]; while (m === 0xFF && i + 2 < u8.length) { i++; m = u8[i + 1]; }
    if (m === 0xDA || m === 0xD9) { out.push(u8.subarray(i)); break; }   // เริ่มข้อมูลภาพ/จบไฟล์: ที่เหลือคือภาพ
    if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { out.push(u8.subarray(i, i + 2)); i += 2; continue; }
    const len = (u8[i + 2] << 8) | u8[i + 3]; if (len < 2 || i + 2 + len > u8.length) throw new Error("bad jpeg");
    const drop = (m >= 0xE1 && m <= 0xED) || m === 0xEF || m === 0xFE;
    if (!drop) out.push(u8.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  const n = out.reduce((a, b) => a + b.length, 0), r = new Uint8Array(n); let o = 0; out.forEach(b => { r.set(b, o); o += b.length; });
  return r;
}
/* มีข้อมูลแฝง (EXIF/GPS/IPTC/คอมเมนต์) เหลืออยู่ไหม — ใช้ตรวจหลังลบ */
function cmHasMeta(u8) {
  if (!u8 || u8[0] !== 0xFF || u8[1] !== 0xD8) return false; let i = 2;
  while (i + 3 < u8.length && u8[i] === 0xFF) {
    const m = u8[i + 1]; if (m === 0xDA || m === 0xD9) break;
    if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    if ((m >= 0xE1 && m <= 0xED) || m === 0xEF || m === 0xFE) return true;
    i += 2 + ((u8[i + 2] << 8) | u8[i + 3]);
  }
  return false;
}

/* แคชฟีดสำหรับอ่านออฟไลน์: รวมใหม่เข้าเก่า ตาม id เรียงใหม่สุดก่อน จำกัดจำนวน */
function cmMergeCache(old, fresh, max) {
  const m = new Map(); (old || []).forEach(p => m.set(p.id, p)); (fresh || []).forEach(p => m.set(p.id, p));
  return [...m.values()].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, max || 60);
}
const cmPhotoPath = (uid, rnd) => uid + "/" + Array.from(rnd, b => b.toString(16).padStart(2, "0")).join("") + ".jpg";
const cmPathOK = (uid, p) => typeof p === "string" && p.startsWith(uid + "/") && /^[0-9a-f-]{36}\/[0-9a-f]{32}\.jpg$/.test(p);
