/* ตรวจ paywall: แท็บรถไฟของทริปญี่ปุ่นฟรี (ไม่มีผังของเราเอง เหลือแค่ปุ่ม Google Maps) · จีน พูดญี่ปุ่น/พูดจีน และ AI ล็อกเหมือนเดิม
   ใช้: node scripts/check-subs.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let tc = "cn", paywall = true, sub = null, fail = 0;
const ok = (n, c) => { if (!c) { fail++; console.log("FAIL " + n); } };
const sb = { window: { WANLA_CFG: { get paywall() { return paywall; } } }, localStorage: { getItem: () => sub, setItem() {}, removeItem() {} }, acctKey: k => k, tripCountry: () => tc,
  show() {}, view: "days", renderAcct() {}, syncPaywall() {}, document: { getElementById: () => null, createElement: () => ({ setAttribute() {} }), body: { appendChild() {} } }, esc: x => x, JSON, Date };
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "subs.js"), "utf8") + "\n;globalThis.__g = { gated, metroFree };", sb);
const g = sb.__g.gated;
tc = "cn"; ok("cn metro locked", g("metro") === true); ok("cn lang locked", g("lang") === true); ok("cn ai locked", g("ai") === true); ok("other tabs free", g("days") === false && g("notes") === false);
tc = "jp"; ok("jp metro (trains) free", g("metro") === false); ok("jp lang still locked", g("lang") === true); ok("jp ai still locked", g("ai") === true);
sub = JSON.stringify({ until: Date.now() + 1e6 }); tc = "cn"; ok("member: cn metro open", g("metro") === false && g("lang") === false);
sub = null; paywall = false; ok("paywall off: all open", g("metro") === false && g("lang") === false && g("ai") === false);
console.log(fail ? fail + " ข้อไม่ผ่าน" : "paywall ผ่านทั้งหมด (จีนล็อกเหมือนเดิม · รถไฟญี่ปุ่นฟรี)"); process.exit(fail ? 1 : 0);
