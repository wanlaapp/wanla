/* ข้อมูลเสริมที่เที่ยวในจีน "ก่อนไป" (v117): รูปตัวอย่าง + ช่วงเวลาแนะนำ + มุมที่แนะนำ + ลิงก์ค้นหา 小红书
   กติกา (ห้ามฝ่า):
   - 小红书 = ลิงก์ค้นหาที่ผู้ใช้กดเองเท่านั้น (xhsUrl) ไม่ฝัง ไม่ดึง ไม่เก็บ ไม่แคชเนื้อหา/รูป/รีวิวใด ๆ ของแพลตฟอร์มโซเชียล
   - รูป: เฉพาะ Wikimedia Commons ที่เป็น CC0 / สาธารณสมบัติ / CC BY / CC BY-SA ย่อเก็บไว้ในแอป (img/spots/ ไม่ใส่ใน sw.js FILES
     จะถูกแคชตอนเปิดดูครั้งแรก) ต้องมี author + license + page ครบ ไม่งั้น scripts/check-spot-extras.mjs ไม่ผ่าน
   - best/angle ต้องมีแหล่ง (src) ที่เปิดตรวจได้ ถ้าไม่แน่ใจให้ "ไม่ใส่" ช่องนั้น
   - รายการรูปในหน้าเครดิตสร้างจากข้อมูลนี้ด้วย scripts/gen-spot-credits.mjs (ไม่พิมพ์มือ)
   คีย์ = ชื่อจีน (zh) ของที่เที่ยวใน suggest.js/spots.js/data.js · alias = ชื่อจีนอื่นของที่เดียวกันในแผนตัวอย่าง
   ฟิลด์: best(ไทย ≤120) angle(ไทย ≤140) rn(คำค้น 小红书 ถ้าไม่ใช่ zh) official(https) src(https หรืออาร์เรย์)
          img{file,w,h,author,license,page,alt,why}
   ข้อมูลจริง 30 แห่งจะมาจากงานวิจัย (cn-spots-research.json) → ใช้ sxFromResearch() แปลงรูปแบบนั้น (scripts/import-spot-extras.mjs) */
const SX_LICENSES = ["CC0", "Public domain", "CC BY 2.0", "CC BY 3.0", "CC BY 4.0", "CC BY-SA 2.0", "CC BY-SA 3.0", "CC BY-SA 4.0"];
const SX_DATA = {
  "故宫博物院": {
    best: "เปิดอังคาร–อาทิตย์ (ปิดจันทร์) 08:30–17:00 เม.ย.–ต.ค. / 08:30–16:30 พ.ย.–มี.ค. จองตั๋วล่วงหน้า 7 วัน",
    angle: "ขึ้นเขาจิ่งซาน (景山 ตั๋ว ¥2) ที่ประตูเหนือ มองลงมาเห็นพระราชวังทั้งหมด วิวชัดเมื่ออากาศโปร่ง",
    official: "https://www.dpm.org.cn/",
    src: "https://en.wikivoyage.org/wiki/Beijing/Forbidden_City",
    img: {
      file: "forbidden-city.webp", w: 640, h: 425,
      author: "Güldem Üstün", license: "CC BY 2.0",
      page: "https://commons.wikimedia.org/wiki/File:China_(Beijing,_Forbidden_City)_Outer_court_and_the_Hall_of_Supreme_Harmony1_(38940482985).jpg",
      alt: "ลานด้านนอกและท้องพระโรงไท่เหอ พระราชวังต้องห้าม ปักกิ่ง",
      why: "เห็นอาคารหลักและขนาดลานชัด"
    }
  },
  "外滩": {
    best: "ตอนเย็นอาคารริมแม่น้ำและฝั่งผู่ตงเปิดไฟส่องสว่างทุกคืน ส่วนกลางวันนักท่องเที่ยวแน่นมาก",
    angle: "ยืนริมแม่น้ำฝั่งตะวันตก (ฝั่งเดอะบันด์) มองข้ามไปเห็นตึกระฟ้าผู่ตงทั้งแนว",
    src: ["https://en.wikipedia.org/wiki/The_Bund", "https://en.wikivoyage.org/wiki/Shanghai/Huangpu"],
    img: {
      file: "bund.webp", w: 640, h: 427,
      author: "Gary Todd", license: "CC0",
      page: "https://commons.wikimedia.org/wiki/File:Shanghai_The_Bund_(22219109059).jpg",
      alt: "แถวอาคารสไตล์ยุโรปริมถนนเดอะบันด์ เซี่ยงไฮ้",
      why: "เห็นลักษณะอาคารเก่าเรียงริมแม่น้ำ"
    }
  },
  "宽窄巷子": {
    alias: ["宽窄巷子景区"],
    img: {
      file: "kuanzhai.webp", w: 560, h: 373,
      author: "Daderot", license: "CC0",
      page: "https://commons.wikimedia.org/wiki/File:Street_scene_-_Kuanzhai_Alleys_-_Chengdu,_China_-_DSC05311.jpg",
      alt: "ทางเดินปูหินในตรอกกว้างแคบ เฉิงตู มีบ้านไม้ทรงเก่าสองข้างทาง",
      why: "เห็นบรรยากาศตรอกและบ้านทรงเก่า"
    }
  }
};

/* แปลงรูปแบบไฟล์งานวิจัย (cn-spots-research.json: รายการ {zh,best_time,best_time_src,angle,angle_src,official_url,image{...}})
   เป็นรูปแบบ SX_DATA — ไม่ใส่ img ให้ (ต้องมีไฟล์ที่ย่อแล้วใน img/spots/ ก่อนจึงจะแสดง) และข้ามช่องที่ไม่มีแหล่งอ้างอิง */
function sxFromResearch(rows) {
  const out = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !r.zh) continue;
    const e = {};
    const srcs = [];
    if (r.best_time && r.best_time_src) { e.best = String(r.best_time); srcs.push(r.best_time_src); }
    if (r.angle && r.angle_src) { e.angle = String(r.angle); srcs.push(r.angle_src); }
    if (/^https:\/\//.test(r.official_url || "")) e.official = r.official_url;
    const u = [...new Set(srcs.filter(x => /^https:\/\//.test(x)))];
    if (u.length) e.src = u.length === 1 ? u[0] : u;
    if (Object.keys(e).length) out[r.zh] = e;
  }
  return out;
}

const sxFind = zh => {
  if (!zh) return null;
  if (SX_DATA[zh]) return SX_DATA[zh];
  for (const k of Object.keys(SX_DATA)) if ((SX_DATA[k].alias || []).includes(zh)) return SX_DATA[k];
  return null;
};
const sxKey = zh => { const e = sxFind(zh); return e ? Object.keys(SX_DATA).find(k => SX_DATA[k] === e) : ""; };
const sxHas = zh => !!sxFind(zh);
/* รูปที่ย่อเก็บในแอป (ใช้เป็นรูปย่อในรายการแนะนำด้วย: ใช้ได้ในจีนที่ Wikimedia เข้าไม่ถึง) */
const sxImg = zh => { const e = sxFind(zh); return e && e.img ? e.img : null; };
/* ลิงก์ค้นหา 小红书 ต่อหัวข้อ: ผู้ใช้กดเองเท่านั้น (ไม่ดึงเนื้อหามาเก็บ) */
const sxRn = (zh, kind) => {
  const e = sxFind(zh) || {}, base = e.rn || zh;
  return xhsUrl(kind === "angle" ? base + " 机位" : kind === "time" ? base + " 最佳时间" : base);
};
/* บล็อก "ก่อนไป" (HTML) — คืนค่าว่างถ้าไม่ใช่จีนหรือไม่มีข้อมูล */
function sxHTML(zh, cn, noHead) {
  const e = sxFind(zh);
  if (!e || cn === false) return "";
  const A = (cls, ic, t, href) => `<a class="sx-chip ${cls}" href="${esc(href)}" target="_blank" rel="noopener"><i>${ic}</i><span>${t}</span></a>`;
  const im = e.img;
  const fig = im ? `<figure class="sx-fig"><img class="sx-img" src="img/spots/${esc(im.file)}" width="${im.w}" height="${im.h}" loading="lazy" alt="${esc(im.alt)}"><figcaption><span>ภาพ</span>: ${esc(im.author)} · ${esc(im.license)} · <a href="${esc(im.page)}" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>` : "";
  const row = (ic, t, v) => v ? `<div class="sx-r"><b>${ic} ${t}</b><span>${esc(v)}</span></div>` : "";
  const srcs = e.src ? [].concat(e.src) : [];
  const chips = [
    A("xhs", "📕", "รีวิว", sxRn(zh, "review")),
    A("xhs", "📕", "มุมถ่ายรูป", sxRn(zh, "angle")),
    A("xhs", "📕", "ช่วงเวลา", sxRn(zh, "time")),
    e.official ? A("off", "🏛️", "เว็บทางการ", e.official) : "",
    ...srcs.map((u, i) => A("src", "🔎", srcs.length > 1 ? "แหล่งข้อมูล " + (i + 1) : "แหล่งข้อมูล", u))
  ].join("");
  return `<div class="sx">${noHead ? "" : `<div class="sh-gh">🧳 ก่อนไป</div>`}${fig}${row("🕒", "ช่วงเวลาแนะนำ", e.best)}${row("📸", "มุมที่แนะนำ", e.angle)}<div class="sx-chips">${chips}</div><p class="sx-w">รีวิวบน 小红书 เป็นของผู้ใช้ภายนอก แอปนี้ไม่ได้ดึงหรือรับรอง</p>${e.best || e.angle ? `<p class="sx-w">ช่วงเวลา/มุมเป็นคำแนะนำทั่วไป ตรวจเวลาเปิดจริงก่อนไป</p>` : ""}</div>`;
}
/* รูปเสีย/ออฟไลน์ที่ยังไม่เคยแคช: ซ่อนรูป+เครดิต เหลือแต่ข้อความ */
document.addEventListener("error", ev => { const t = ev.target; if (t && t.classList && t.classList.contains("sx-img")) { const f = t.closest(".sx-fig"); if (f) f.hidden = true; } }, true);
