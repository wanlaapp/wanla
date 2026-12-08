/* ===== จองร้าน + หาราคาดี (สมาชิก) =====
   แอปไม่ได้จองให้เองและไม่เปรียบเทียบราคาสด (ไม่มี API ของแพลตฟอร์มจีนที่เปิดให้ใช้) จึงช่วยใน 4 ส่วน:
   1) เปิดแอป/เว็บที่ขายคูปอง-จองโต๊ะ พร้อมคัดลอกชื่อร้านภาษาจีนไว้วางค้น  2) สร้างข้อความขอจองภาษาจีนพร้อมคัดลอก
   3) ขั้นตอนจองและจ่ายเงินสำหรับต่างชาติ  4) เคล็ดลับเทียบราคาเอง (ไม่การันตีว่าถูกที่สุด) */
function openApp(scheme, web) {
  const AL = typeof plug === "function" && plug("AppLauncher");
  if (AL) AL.openUrl({ url: scheme }).then(r => { if (r && r.completed === false) window.open(web, "_blank"); }).catch(() => window.open(web, "_blank"));
  else window.open(web, "_blank");
}
const bookGateOk = () => !paywallOn() || subActive();

function bookDialog(idx) {
  const s = SHEETS[idx]; if (!s) return; if (typeof placeCountry === "function" && placeCountry(s.p) !== "cn") return;   // หน้านี้เป็นของจีน (แอป 大众点评/美团 + ข้อความจอง/วันหยุดจีน) ญี่ปุ่นยังไม่มี
  const p = s.p, zh = p.zh, nm = String(p.name).split(" · ")[0];
  DLG_NEXT = () => openSheet(idx);
  if (!bookGateOk()) {
    dlg(`<h3 style="margin-top:0">🍽 จองร้าน / หาราคาดี</h3><div class="pw-lock" style="margin-bottom:8px">🔒 ฟีเจอร์สำหรับสมาชิก</div>
      <ul style="margin:0 0 10px;padding-left:20px;line-height:1.7"><li>ข้อความขอจองโต๊ะภาษาจีนพร้อมคัดลอก</li><li>ลิงก์เปิด 大众点评 / 美团 / Trip.com ค้นร้านนี้ + ดูโปรและรีวิว</li><li>ขั้นตอนจองและจ่ายเงินสำหรับต่างชาติ และเคล็ดลับเทียบราคา</li></ul>
      <div class="acts"><button class="btn primary" id="rv-demo" style="--c:var(--accent)">🧪 ทดลองใช้ 7 วัน (เดโม่)</button></div>`);
    document.getElementById("rv-demo").onclick = () => { subDemoStart(); renderAcct(); bookDialog(idx); };
    return;
  }
  const todayISO = isoOf(new Date());
  dlg(`<h3 style="margin-top:0">🍽 จองร้าน · ${esc(nm)}</h3><div class="cn" style="font-size:18px;margin:-4px 0 10px">${esc(zh)}</div>
    <div class="section-title" style="margin-top:0">1) ค้นร้านนี้ในแอปที่มีคูปองและจองโต๊ะ</div>
    <div class="acts"><button class="btn" data-bkapp="dp">大众点评</button><button class="btn" data-bkapp="mt">美团</button><a class="btn" href="${esc(tripcomUrl(zh))}" target="_blank" rel="noopener">Trip.com</a><a class="btn" href="${esc(xhsUrl(zh))}" target="_blank" rel="noopener">小红书 รีวิว</a></div>
    <p class="mut" style="font-size:13px;margin:6px 0 12px">แตะแล้วแอปจะคัดลอกชื่อจีนให้ ไปวางที่ช่องค้นหา เทียบ "ราคาคูปอง (团购)" กับราคาหน้าร้าน และดูคิวหรือจองโต๊ะ ราคาแต่ละแอปไม่เท่ากันและเปลี่ยนตลอด แอปนี้ไม่การันตีว่าถูกที่สุด</p>
    <div class="section-title">2) ข้อความขอจองโต๊ะ (ภาษาจีน)</div>
    <div class="row2"><div><label class="flab" for="rv-d">วัน</label>${dateInputHTML("rv-d", todayISO, "วันที่จอง")}</div><div><label class="flab" for="rv-t">เวลา</label><input class="fld" id="rv-t" type="time" value="18:30"></div></div>
    <div class="row2"><div><label class="flab" for="rv-n">กี่ท่าน</label><input class="fld" id="rv-n" type="number" inputmode="numeric" min="1" max="30" value="2"></div><div><label class="flab" for="rv-name">ชื่อ (อังกฤษ)</label><input class="fld" id="rv-name" maxlength="30" placeholder="เช่น Somchai" autocapitalize="words"></div></div>
    <label class="chk" style="border:0;min-height:0;padding:2px 0"><input type="checkbox" id="rv-k"><span>มีเด็กไปด้วย</span></label>
    <label class="chk" style="border:0;min-height:0;padding:2px 0"><input type="checkbox" id="rv-w"><span>อยากได้โต๊ะริมหน้าต่าง/ห้องส่วนตัวถ้ามี</span></label>
    <label class="chk" style="border:0;min-height:0;padding:2px 0 8px"><input type="checkbox" id="rv-s"><span>ไม่ทานเผ็ด</span></label>
    <div class="bk-out" id="rv-out"></div><div id="rv-crowd"></div>
    <div class="acts" style="margin-top:8px"><button class="btn primary" id="rv-cp" style="--c:var(--accent)">คัดลอกข้อความจีน</button><button class="btn" id="rv-big">โชว์ตัวใหญ่</button></div>
    <div class="section-title">3) จองและจ่ายเงินยังไง (ต่างชาติ)</div>
    <ul class="bk-list"><li>ร้านเล็กๆ ของคนท้องถิ่นมักรับเฉพาะเดินเข้าไปหรือโทรจอง ใช้ข้อความด้านบนส่งทาง WeChat หรือยื่นให้พนักงาน เบอร์ร้านดูได้ในหน้าร้านบน Amap</li>
    <li>แอปจีนอย่าง 美团 สมัครด้วยเบอร์ +86 เป็นหลัก คนต่างชาติมักใช้ผ่านมินิโปรแกรมในแอป WeChat แทน (ข้อมูลทั่วไป ตรวจวิธีล่าสุดก่อนใช้)</li>
    <li>จ่ายเงินด้วย Alipay หรือ WeChat Pay ที่ผูกบัตรต่างประเทศไว้ล่วงหน้าก่อนเดินทาง บัตรต่างประเทศมีเพดานต่อครั้งและบางร้านใช้ไม่ได้ ค่าธรรมเนียมแตกต่างตามยอด ดูเงื่อนไขล่าสุดในแอป</li>
    <li>ร้านดังจำนวนมากมี "รับคิวออนไลน์ (排队取号)" ในแอปก่อนไปถึง ช่วยลดเวลายืนรอ</li></ul>
    <div class="section-title">4) เคล็ดลับให้ได้ราคาดี (ทั่วไป ไม่การันตี)</div>
    <ul class="bk-list"><li>เทียบราคาคูปองชุด (套餐) กับราคาสั่งเองในเมนู บางร้านคูปองถูกกว่ามาก บางร้านไม่ต่าง</li>
    <li>มื้อกลางวันวันธรรมดามักมีเซ็ตราคาประหยัดกว่ามื้อเย็น</li>
    <li>เลี่ยงวันหยุดยาวของจีน ราคาและคิวมักพุ่ง (ดูในปฏิทินของแอป)</li>
    <li>อ่านรีวิวล่าสุดและรูปจริงก่อนซื้อคูปอง ถ่ายภาพหน้าจอคูปองและเงื่อนไขการคืนเงินไว้</li>
    <li>ซื้อคูปองแล้วใช้ได้เฉพาะสาขา วัน และช่วงเวลาที่ระบุ ตรวจก่อนจ่าย</li></ul>
    <p class="mut" style="font-size:13px;margin:8px 0 0">ข้อมูลชุดนี้เป็นคำแนะนำทั่วไปจากแหล่งสาธารณะ ไม่ใช่ราคาหรือเงื่อนไขของร้านนี้โดยเฉพาะ</p>`);
  const g = id => document.getElementById(id);
  const msg = () => {
    const iso = dmyToISO(g("rv-d").value), t = g("rv-t").value || "18:30", n = Math.max(1, parseInt(g("rv-n").value, 10) || 2), who = g("rv-name").value.trim();
    const mo = iso ? +iso.slice(5, 7) : "?", da = iso ? +iso.slice(8) : "?";
    const extra = [g("rv-k").checked ? "有小孩同行" : "", g("rv-w").checked ? "如果有的话，想要靠窗位置或包间" : "", g("rv-s").checked ? "我们不吃辣" : ""].filter(Boolean);
    const zhT = `您好！我想预订${mo}月${da}日${t}，${n}位${who ? "，预订人：" + who : ""}（外国游客）。${extra.length ? extra.join("，") + "。" : ""}请问有位置吗？谢谢！`;
    const thT = `สวัสดี อยากจองวันที่ ${da}/${mo} เวลา ${t} จำนวน ${n} ท่าน${who ? " ชื่อ " + who : ""} (นักท่องเที่ยวต่างชาติ)${g("rv-k").checked ? " มีเด็ก" : ""}${g("rv-w").checked ? " ขอริมหน้าต่าง/ห้องส่วนตัวถ้ามี" : ""}${g("rv-s").checked ? " ไม่ทานเผ็ด" : ""} มีที่นั่งไหม`;
    return { zhT, thT, iso };
  };
  const draw = () => { const m = msg(); g("rv-out").innerHTML = `<div class="cn" style="font-size:16px;line-height:1.6">${esc(m.zhT)}</div><div class="mut" style="font-size:13px;margin-top:4px">${esc(m.thT)}</div>`; const c = m.iso && typeof cnCrowd === "function" ? cnCrowd(m.iso) : null; g("rv-crowd").innerHTML = c && c.lv >= 1 ? `<div class="hol-chip c${c.lv}" style="margin-top:6px">👥 ${esc(c.txt)} · ควรจองล่วงหน้า</div>` : ""; };
  ["rv-d", "rv-t", "rv-n", "rv-name", "rv-k", "rv-w", "rv-s"].forEach(id => { g(id).oninput = draw; g(id).onchange = draw; });
  draw();
  g("rv-cp").onclick = () => copy(msg().zhT);
  g("rv-big").onclick = () => showPhrase({ zh: msg().zhT, py: "", th: msg().thT });
  document.querySelectorAll("[data-bkapp]").forEach(b => b.onclick = () => { copy(zh); b.dataset.bkapp === "dp" ? openApp("dianping://", "https://www.dianping.com/") : openApp("imeituan://", "https://www.meituan.com/"); });
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-book]"); if (b) bookDialog(+b.dataset.book); });
