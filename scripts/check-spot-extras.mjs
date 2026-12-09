// ตรวจข้อมูลเสริมที่เที่ยวจีน (spot-extras.js): คีย์ตรงกับที่เที่ยวจริง, ความยาว, https, รูปมีไฟล์/ขนาด/ผู้ถ่าย/สัญญาอนุญาต/หน้า Commons ครบ,
// รูปทุกรูปมีในหน้าเครดิต (ไทย+อังกฤษ), ห้ามลิงก์ 小红书 รายโพสต์/ฝังเนื้อหาโซเชียลในข้อมูล
import fs from "node:fs";
import path from "node:path";
import { loadSX, rd, root, creditsBlock } from "./sx-lib.mjs";
let bad = 0; const fail = m => { console.error("✗ " + m); bad++; };
const { SX_DATA, SX_LICENSES, sxFromResearch, sxHTML, sxGm, sxIg } = loadSX();
const keys = Object.keys(SX_DATA);
if (!keys.length) fail("ไม่มีข้อมูล");
const jpSrc = rd("japan.js");
const cnSrc = rd("suggest.js") + rd("spots.js") + rd("data.js");
const hasZh = (s, z) => s.includes(`zh: "${z}"`) || s.includes(`"zh": "${z}"`) || s.includes(`zh:"${z}"`);
// ชนิดของคีย์: ญี่ปุ่น (jp:true) ต้องอยู่ใน japan.js เท่านั้น · จีนต้องอยู่ใน suggest/spots/data เท่านั้น (ใน japan.js แต่ไม่มี jp = ผิด)
const keyProblem = (z, isJp, cn, jpS) => isJp ? (hasZh(jpS, z) ? "" : `ไม่พบ "${z}" ใน japan.js`) : (hasZh(jpS, z) ? `"${z}" อยู่ใน japan.js แต่ไม่มี jp:true` : hasZh(cn, z) ? "" : `ไม่พบ "${z}" ใน suggest.js/spots.js/data.js`);
const inJapan = z => hasZh(jpSrc, z);
const len = s => [...String(s)].length;
const https = u => typeof u === "string" && /^https:\/\/[^\s]+$/.test(u);
// ห้ามโดเมนโซเชียล/วิดีโอ/ฟอรัมทุกชนิดใน official/src (เทียบที่ชื่อโฮสต์ รวมโดเมนย่อย)
const SOCIAL_DOMAINS = ["xiaohongshu.com", "xhslink.com", "rednote.com", "weibo.com", "weibo.cn", "douyin.com", "tiktok.com", "kuaishou.com", "instagram.com", "facebook.com", "fb.com", "fb.me", "youtube.com", "youtu.be", "reddit.com", "redd.it", "x.com", "twitter.com", "t.co", "bilibili.com", "b23.tv", "threads.net", "threads.com", "pinterest.com", "tumblr.com", "linkedin.com", "telegram.me", "telegram.org", "t.me", "line.me", "zhihu.com", "douban.com", "tieba.baidu.com", "quora.com", "medium.com", "wechat.com", "weixin.qq.com", "snapchat.com", "vk.com", "discord.com", "discord.gg"];
// v123: โดเมนย่อลิงก์ซ่อนปลายทางได้ (อาจพาไปโพสต์โซเชียล) จึงห้ามใน official/src เช่นกัน · ต้องใช้ลิงก์ตรงของเว็บทางการ/แหล่งข้อมูล
const SHORT_DOMAINS = ["bit.ly", "bitly.com", "t.co", "tinyurl.com", "tiny.cc", "is.gd", "v.gd", "goo.gl", "g.co", "ow.ly", "buff.ly", "lnkd.in", "rb.gy", "rebrand.ly", "cutt.ly", "shorturl.at", "t.ly", "s.id", "soo.gd", "bl.ink", "shorte.st", "adf.ly", "tr.ee", "dlvr.it", "ift.tt", "amzn.to", "wp.me", "youtu.be", "fb.me", "b23.tv", "xhslink.com", "v.douyin.com", "dwz.cn", "url.cn", "t.cn", "mrw.so", "lin.ee", "kutt.it", "qr.ae", "po.st", "su.pr", "j.mp", "x.co", "trib.al", "short.io", "spoti.fi", "maps.app.goo.gl"];
const SOCIAL_HOST = { test: h => { h = String(h).toLowerCase().replace(/[.]$/, ""); return SOCIAL_DOMAINS.concat(SHORT_DOMAINS).some(d => h === d || h.endsWith("." + d)) || h.split(".").includes("pinterest"); } };
const host = u => { try { return new URL(u).hostname; } catch (e) { return ""; } };
const SOCIAL = { test: u => SOCIAL_HOST.test(host(u)) };
const seen = new Set();
for (const k of keys) {
  const e = SX_DATA[k];
  for (const z of [k, ...(e.alias || [])]) { { const pr = keyProblem(z, !!e.jp, cnSrc, jpSrc); if (pr) fail(`${k}: ${pr}`); } if (seen.has(z)) fail(`${k}: zh ซ้ำ "${z}"`); seen.add(z); }
  if (e.best !== undefined && (typeof e.best !== "string" || !e.best.trim() || len(e.best) > 170)) fail(`${k}: best ว่าง/เกิน 170 ตัวอักษร (${len(e.best)})`);
  if (e.angle !== undefined && (typeof e.angle !== "string" || !e.angle.trim() || len(e.angle) > 140)) fail(`${k}: angle ว่าง/เกิน 140 ตัวอักษร (${len(e.angle)})`);
  if (e.rn !== undefined && (typeof e.rn !== "string" || !e.rn.trim() || len(e.rn) > 40)) fail(`${k}: rn ไม่ถูกต้อง`);
  const srcs = e.src === undefined ? [] : [].concat(e.src);
  if ((e.best || e.angle) && !srcs.length) fail(`${k}: มี best/angle แต่ไม่มี src (ต้องมีแหล่งที่ตรวจได้)`);
  for (const u of srcs) if (!https(u) || SOCIAL.test(u)) fail(`${k}: src ต้องเป็น https และไม่ใช่โซเชียล: ${u}`);
  if (e.official !== undefined && (!https(e.official) || SOCIAL.test(e.official))) fail(`${k}: official ต้องเป็น https และไม่ใช่โซเชียล`);
  const i = e.img;
  if (i) {
    for (const f of ["file", "author", "license", "page", "alt"]) if (!i[f] || typeof i[f] !== "string" || !i[f].trim()) fail(`${k}: img.${f} ว่าง (ต้องมีผู้ถ่าย/สัญญาอนุญาต/หน้า Commons ครบ)`);
    if (!SX_LICENSES.includes(i.license)) fail(`${k}: สัญญาอนุญาต "${i.license}" ไม่อยู่ในรายการที่ใช้ได้ (${SX_LICENSES.join(", ")})`);
    if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:\S+$/.test(i.page || "")) fail(`${k}: img.page ต้องเป็นหน้าไฟล์บน commons.wikimedia.org`);
    if (!Number.isInteger(i.w) || !Number.isInteger(i.h) || i.w < 1 || i.h < 1 || Math.max(i.w, i.h) > 640) fail(`${k}: img.w/h ต้องเป็นจำนวนเต็ม ด้านยาวไม่เกิน 640`);
    if (!/^[\w-]+\.webp$/.test(i.file || "")) fail(`${k}: img.file ต้องเป็น .webp ในโฟลเดอร์ img/spots`);
    else {
      const p = path.join(root, "img/spots", i.file);
      if (!fs.existsSync(p)) fail(`${k}: ไม่พบไฟล์ img/spots/${i.file}`);
      else {
        const b = fs.readFileSync(p);
        if (b.length > 60 * 1024) fail(`${k}: ${i.file} ใหญ่เกิน 60KB (${b.length})`);
        if (b.slice(0, 4).toString() !== "RIFF" || b.slice(8, 12).toString() !== "WEBP") fail(`${k}: ${i.file} ไม่ใช่ WebP`);
      }
    }
  }
}
const files = fs.existsSync(path.join(root, "img/spots")) ? fs.readdirSync(path.join(root, "img/spots")) : [];
const used = new Set(keys.map(k => SX_DATA[k].img && SX_DATA[k].img.file).filter(Boolean));
for (const f of files) if (!used.has(f)) fail(`img/spots/${f} ไม่มีเจ้าของในข้อมูล (ไม่มีผู้ถ่าย/สัญญาอนุญาต)`);
// เครดิตรวมต้องตรงกับที่สร้างจากข้อมูล (ถ้าไม่ตรง ให้รัน node scripts/gen-spot-credits.mjs)
for (const [f, lang] of [["credits.html", "th"], ["credits-en.html", "en"]]) {
  if (!rd(f).includes(creditsBlock(SX_DATA, lang))) fail(`${f}: รายการเครดิตรูปไม่ตรงกับข้อมูล (รัน node scripts/gen-spot-credits.mjs)`);
}
// v123: เทสต์ตัวกรองโซเชียล/ลิงก์ย่อ (ต้องปฏิเสธ) และเว็บจริง (ต้องผ่าน)
for (const u of ["https://bit.ly/abc", "https://t.co/x", "https://tinyurl.com/y", "https://is.gd/z", "https://goo.gl/a", "https://ow.ly/b", "https://buff.ly/c", "https://lnkd.in/d", "https://xhslink.com/e", "https://v.douyin.com/f", "https://b23.tv/g", "https://BIT.LY/ABC", "https://www.bit.ly/abc", "https://user@bit.ly/abc", "https://bit.ly./abc", "https://maps.app.goo.gl/abc", "https://www.youtube.com/watch?v=1", "https://old.reddit.com/r/x", "https://x.com/a/status/1"])
  if (!SOCIAL.test(u)) fail("ตัวกรองต้องปฏิเสธ (ลิงก์ย่อ/โซเชียล): " + u);
for (const u of ["https://www.beilin-museum.com/", "https://www.env.go.jp/garden/shinjukugyoen/", "https://en.wikipedia.org/wiki/Bit.ly", "https://www.bitly-museum.example/", "https://zh.wikipedia.org/wiki/X"])
  if (SOCIAL.test(u)) fail("ตัวกรองไม่ควรปฏิเสธเว็บจริง: " + u);
// ตัวแปลงจากไฟล์งานวิจัย: ข้ามช่องที่ไม่มีแหล่งอ้างอิง
const t = sxFromResearch([{ zh: "测试", best_time: "x", best_time_src: "https://example.org/a", angle: "y" }, { zh: "无", best_time: "z" }]);
if (!t["测试"] || t["测试"].best !== "x" || t["测试"].angle !== undefined || t["无"]) fail("sxFromResearch ทำงานผิด");
const t2 = sxFromResearch([{ zh: "测试2", best_time: "x", best_time_src: [{ url: "https://example.org/a", title: "t" }, { url: "http://insecure.example/b" }], angle: "y", angle_src: [{ url: "https://example.org/c" }], official_url: "http://example.org/" }]);
if (!t2["测试2"] || !Array.isArray(t2["测试2"].src) || t2["测试2"].src.length !== 2 || t2["测试2"].official) fail("sxFromResearch รูปแบบ {url,title} ทำงานผิด");
// ญี่ปุ่น (กลไกเท่านั้น ข้อมูลมาใน v121): แถวที่มี ja แทน zh → ปุ่ม Google Maps/แท็ก Instagram ที่ผู้ใช้กดเอง ห้ามลิงก์โพสต์รายโพสต์
const j = sxFromResearch([{ ja: "東京タワー", best_time: "x", best_time_src: "https://example.org/a" }]);
if (!j["東京タワー"] || !j["東京タワー"].jp) fail("sxFromResearch ไม่รองรับแถวญี่ปุ่น (ja)");
const gm = sxGm("東京 タワー"), ig = sxIg("東京 タワー・展望台");
if (!/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=[^\s&]+$/.test(gm)) fail("ลิงก์รีวิว Google Maps ไม่ถูกรูปแบบ: " + gm);
if (!/^https:\/\/www\.instagram\.com\/explore\/tags\/[^\s/?#]+\/$/.test(ig) || /%20|%E3%80%80/.test(ig) || /\/(p|reel|reels|tv)\//.test(ig)) fail("ลิงก์แท็ก Instagram ไม่ถูกรูปแบบ: " + ig);
// v123: ชื่อรวม/วงเล็บ → แท็ก Instagram ใช้ชื่อหลักตัวแรก
for (const [k, want] of [["中目黒・代官山", "中目黒"], ["クリスロード・一番町", "クリスロード"], ["仙台城跡（青葉城址）", "仙台城跡"], ["東京タワー", "東京タワー"], ["RÊVE DES LUMIÈRES", "RÊVEDESLUMIÈRES"]]) {
  const u = sxIg(k), w = "https://www.instagram.com/explore/tags/" + encodeURIComponent(want) + "/";
  if (u !== w) fail("แท็ก Instagram ของ " + k + " ควรเป็น " + want + " แต่ได้ " + u);
}
if (sxIg("・（）") !== "") fail("ชื่อที่ไม่มีตัวอักษรต้องไม่สร้างแท็ก");
{
  const code = rd("spot-extras.js");
  if (/instagram\.com\/(p|reel|reels|tv)\//.test(code) || /<iframe|<script|<embed/i.test(code)) fail("ห้ามฝัง/ลิงก์โพสต์โซเชียลใน spot-extras.js");
}
if (bad) { console.error(`\nspot-extras: ${bad} ข้อผิดพลาด`); process.exit(1); }
console.log(`spot-extras ✓ ${keys.length} ที่เที่ยว · ${used.size} รูป`);
/* v125: ชุดตรวจใหม่ (CI เรียกสคริปต์นี้อยู่แล้ว จึงรันต่อกันตรงนี้) */
await import("./check-interests.mjs");
await import("./check-phototime.mjs");
