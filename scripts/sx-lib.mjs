// ตัวช่วยร่วมของ spot-extras: โหลดข้อมูลจาก spot-extras.js และสร้างรายการเครดิตรูป (ใช้ทั้งสคริปต์สร้างและสคริปต์ตรวจ)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
export const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
export const rd = f => fs.readFileSync(path.join(root, f), "utf8");
export function loadSX() {
  const ctx = vm.createContext({ document: { addEventListener() { } }, esc: x => String(x), xhsUrl: x => "https://www.xiaohongshu.com/search_result?keyword=" + encodeURIComponent(x) });
  vm.runInContext(rd("spot-extras.js") + "\n;globalThis.__sx = { SX_DATA, SX_LICENSES, sxFromResearch, sxHTML, sxGm, sxIg };", ctx);
  return ctx.__sx;
}
const h = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const MARK = ["<!-- sx-credits:start -->", "<!-- sx-credits:end -->"];
export function creditsBlock(data, lang) {
  const rows = Object.keys(data).filter(k => data[k].img).map(k => {
    const i = data[k].img;
    return lang === "en"
      ? `<li>${h(k)}: photo by ${h(i.author)} · ${h(i.license)} · <a href="${h(i.page)}">file page on Commons</a> (resized)</li>`
      : `<li>${h(k)} — ภาพโดย ${h(i.author)} · ${h(i.license)} · <a href="${h(i.page)}">หน้าไฟล์บน Commons</a> (ย่อขนาดแล้ว)</li>`;
  });
  return MARK[0] + "\n" + rows.join("\n") + "\n" + MARK[1];
}
export function applyCredits(html, block) {
  const a = html.indexOf(MARK[0]), b = html.indexOf(MARK[1]);
  if (a < 0 || b < a) return null;
  return html.slice(0, a) + block + html.slice(b + MARK[1].length);
}
