// สร้างไอคอน/โลโก้ Wanla ทุกขนาด (เว็บ, Android, iOS, splash) จากไฟล์โลโก้ต้นฉบับของเจ้าของแอป
// ต้นฉบับ: brand/source/app-icon.png (ไอคอนแอปพื้นทอง มุมมน), icon-calendar.png (ปฏิทินพื้นโปร่งใส),
//          logo-light.png (โลโก้แนวนอนพื้นขาว wanla แดง), logo-dark.png (โลโก้แนวนอนพื้นดำ wanla ขาว)
// ใช้: npm i --no-save sharp && node scripts/make-brand.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const RED = "#D63A2B", GOLD = "#F2B233", INK = "#1E1B18", CREAM = "#FFF7EC";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const src = f => path.join(root, "brand/source", f);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const solid = (w, h, c) => sharp({ create: { width: w, height: h, channels: 4, background: c } });

// ไอคอนสี่เหลี่ยมเต็ม (มุมโปร่งใสของต้นฉบับเติมสีทอง) = iOS / PWA / Android ชั้นหน้า
const FULL = await sharp(src("app-icon.png")).flatten({ background: GOLD }).png().toBuffer();
const full = n => sharp(FULL).resize(n, n).png().toBuffer();
const roundedMask = (n, r) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}"><rect width="${n}" height="${n}" rx="${r}" fill="#fff"/></svg>`);
const circleMask = n => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}"><circle cx="${n / 2}" cy="${n / 2}" r="${n / 2}" fill="#fff"/></svg>`);
const masked = async (n, mask) => sharp(await full(n)).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();

// ตัวอักษร wanla จากโลโก้พื้นดำ: ความสว่าง = ความทึบ แล้วลงสีใหม่ (แดงสำหรับพื้นสว่าง, ขาวสำหรับพื้นมืด)
const dark = sharp(src("logo-dark.png"));
const { data, info } = await dark.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
for (let y = 0; y < info.height; y++) for (let x = 620; x < info.width; x++) {
  const i = (y * info.width + x) * 3; if (data[i] > 128 && data[i + 1] > 128 && data[i + 2] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
const pad = 6, box = { left: x0 - pad, top: y0 - pad, width: x1 - x0 + 1 + pad * 2, height: y1 - y0 + 1 + pad * 2 };
const crop = await sharp(src("logo-dark.png")).extract(box).removeAlpha().raw().toBuffer();
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const word = async color => {   // ความสว่างของพิกเซล (พื้นดำ ~30 → 0, ขาว 255 → 255) = ความทึบ
  const [r, g, b] = hex(color), px = Buffer.alloc(box.width * box.height * 4);
  for (let i = 0, j = 0; i < crop.length; i += 3, j += 4) {
    const l = (crop[i] + crop[i + 1] + crop[i + 2]) / 3;
    px[j] = r; px[j + 1] = g; px[j + 2] = b; px[j + 3] = Math.max(0, Math.min(255, Math.round((l - 30) * 255 / 225)));
  }
  return sharp(px, { raw: { width: box.width, height: box.height, channels: 4 } }).png().toBuffer();
};
const WORD_RED = await word(RED), WORD_WHITE = await word("#FFFFFF");
const wordAt = async (buf, h) => sharp(buf).resize({ height: Math.round(h) }).png().toBuffer();

// splash: ไอคอนมุมมน + wanla ใต้ไอคอน กลางจอ
const splash = async (w, h, isDark) => {
  const m = Math.min(w, h), ic = Math.round(m * 0.26), wh = Math.round(ic * 0.36);
  const icon = await masked(ic, roundedMask(ic, ic * 0.225));
  const wm = await wordAt(isDark ? WORD_WHITE : WORD_RED, wh), wmW = (await sharp(wm).metadata()).width;
  const top = Math.round(h / 2 - (ic + ic * 0.16 + wh) / 2);
  return solid(w, h, isDark ? INK : CREAM).composite([
    { input: icon, left: Math.round((w - ic) / 2), top },
    { input: wm, left: Math.round((w - wmW) / 2), top: Math.round(top + ic + ic * 0.16) }
  ]).png({ compressionLevel: 9 }).toBuffer();
};
const out = async (buf, f) => fs.writeFileSync(f, await sharp(buf).png({ compressionLevel: 9 }).toBuffer());

// โลโก้แนวนอน: ลบเฉพาะพื้นรอบนอก (เติมสีจากขอบภาพ) ให้โปร่งใส ด้านในปฏิทินยังทึบเหมือนเดิม
const knockout = async (file, height) => {
  const { data: px, info: I } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = I.width, H = I.height, bg = px.slice(0, 3), seen = new Uint8Array(W * H), q = [];
  const near = p => Math.abs(px[p * 4] - bg[0]) + Math.abs(px[p * 4 + 1] - bg[1]) + Math.abs(px[p * 4 + 2] - bg[2]) < 60;
  for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
  while (q.length) {
    const p = q.pop(); if (seen[p] || !near(p)) continue;
    seen[p] = 1; px[p * 4 + 3] = 0;
    const x = p % W; if (x > 0) q.push(p - 1); if (x < W - 1) q.push(p + 1); if (p >= W) q.push(p - W); if (p < W * (H - 1)) q.push(p + W);
  }
  return sharp(px, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 0 }).resize({ height }).png({ compressionLevel: 9 }).toBuffer();
};
fs.writeFileSync(path.join(root, "brand/Wanla-logo.png"), await knockout(src("logo-light.png"), 160));
fs.writeFileSync(path.join(root, "brand/Wanla-logo-dark.png"), await knockout(src("logo-dark.png"), 160));
fs.copyFileSync(src("app-icon.png"), path.join(root, "brand/Wanla-app-icon.png"));

// เว็บ / PWA (icon.svg = ห่อ PNG ไว้ เพื่อให้ลิงก์เดิมใช้ได้)
for (const n of [180, 192, 512]) await out(await full(n), path.join(root, `icon-${n}.png`));
fs.writeFileSync(path.join(root, "icon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 256 256"><image width="256" height="256" xlink:href="data:image/png;base64,${(await masked(256, roundedMask(256, 56))).toString("base64")}"/></svg>`);

// ต้นฉบับสำหรับ @capacitor/assets (ถ้าใช้ภายหลัง)
await out(await full(1024), path.join(root, "assets/icon-only.png"));
await out(await full(1024), path.join(root, "assets/icon-foreground.png"));
await out(await solid(1024, 1024, GOLD).png().toBuffer(), path.join(root, "assets/icon-background.png"));
await out(await splash(2732, 2732, false), path.join(root, "assets/splash.png"));
await out(await splash(2732, 2732, true), path.join(root, "assets/splash-dark.png"));

// Android
const res = path.join(root, "android/app/src/main/res");
for (const f of walk(res).filter(f => f.endsWith(".png"))) {
  const { width: w, height: h } = await sharp(f).metadata(), b = path.basename(f);
  if (b === "ic_launcher.png") await out(await sharp(src("app-icon.png")).resize(w, w).png().toBuffer(), f);
  else if (b === "ic_launcher_round.png") await out(await masked(w, circleMask(w)), f);
  else if (b === "ic_launcher_foreground.png") await out(await full(w), f);
  else if (b === "ic_launcher_background.png") await out(await solid(w, h, GOLD).png().toBuffer(), f);
  else if (b === "splash.png") await out(await splash(w, h, f.includes("night")), f);
}
fs.writeFileSync(path.join(res, "values/ic_launcher_background.xml"), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${GOLD}</color>\n</resources>\n`);

// iOS (ไอคอนต้องไม่มีช่องโปร่งใส)
const xc = path.join(root, "ios/App/App/Assets.xcassets");
await out(await sharp(FULL).removeAlpha().png().toBuffer(), path.join(xc, "AppIcon.appiconset/AppIcon-512@2x.png"));
for (const f of walk(path.join(xc, "Splash.imageset")).filter(f => f.endsWith(".png"))) {
  const { width: w, height: h } = await sharp(f).metadata();
  await out(await splash(w, h, f.includes("dark")), f);
}
console.log("brand assets done · wordmark box", JSON.stringify(box));
