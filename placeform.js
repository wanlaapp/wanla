/* ฟอร์มเพิ่ม/แก้ไขสถานที่ (วันปัจจุบัน) + ปักหมุดบนแผนที่ + วางลิงก์/พิกัด */
let pickCb = null;

/* แปลงข้อความที่วางมาเป็นพิกัดแบบ Amap (GCJ-02) [lng, lat]
   - ลิงก์ Amap (position=lng,lat) และพิกัด "lng,lat" ใช้ตรงๆ
   - ลิงก์ Google Maps ในจีนใช้ระบบพิกัดเดียวกับ Amap (ทดสอบแล้ว) จึงใช้ตรงๆ เช่นกัน */
function parsePos(text) {
  const t = String(text || "").trim().replace(/%2C/gi, ","); if (!t) return null;
  const ok = (lng, lat) => lng > 70 && lng < 140 && lat > 0 && lat < 56 ? [lng, lat] : null;
  let m;
  if ((m = t.match(/position=(-?\d+\.?\d*),(-?\d+\.?\d*)/))) return ok(+m[1], +m[2]);
  if ((m = t.match(/amap\.com\/[^\s]*[?&]p=[A-Za-z0-9]*,(\d+\.\d+),(\d+\.\d+)/))) return ok(+m[2], +m[1]);   // v164: ลิงก์แชร์เต็มของ Amap = p=รหัส,ละติจูด,ลองจิจูด,ชื่อ
  if ((m = t.match(/amap\.com\/[^\s]*[?&](?:to|dest|daddr)=(\d+\.\d+),(\d+\.\d+)/))) return ok(+m[1], +m[2]);
  if ((m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/))) return ok(+m[2], +m[1]);
  if ((m = t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/))) return ok(+m[2], +m[1]);
  if ((m = t.match(/[?&](?:q|query|ll|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/))) return ok(+m[2], +m[1]);
  if ((m = t.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/))) { const a = +m[1], b = +m[2]; return a > 70 ? ok(a, b) : ok(b, a); }
  return null;
}
const fmtLL = ll => ll ? ll[0].toFixed(6) + "," + ll[1].toFixed(6) : "";

function placeForm(idx, draft) {
  const day = S.days[cur], editing = idx != null && idx >= 0, base = editing ? day.points[idx] : {};
  const v = Object.assign({ name: base.name || "", zh: base.zh || "", en: editing ? enOf(base) : "", tag: base.tag || "see", desc: base.desc || "", ll: base.ll || null }, draft || {});
  const canPick = !!BM.get("day") && !!document.getElementById("v-days").querySelector(".bmap");   // v115: เช็กว่ามีแผนที่แสดงจริง (ทริปญี่ปุ่นใช้แผนที่ออนไลน์)
  const fresh = !editing && !draft;
  /* เพิ่มใหม่: ที่เที่ยวฮิตอยู่บนสุด → ค้นหา/พิมพ์ชื่อเอง (Amap หาตำแหน่งให้) → ฟอร์มละเอียดพับไว้ล่างสุด */
  dlg(`<h3 style="margin-top:0">${editing ? "แก้ไขสถานที่" : "เพิ่มสถานที่"} · DAY ${esc(day.no)}</h3>
    ${fresh ? `${findBoxHTML()}<div id="nm-quick" class="nm-quick hide"></div><div id="fd-def"><div class="sg-or">หรือเลือกจากที่เที่ยวฮิต</div><div id="sg"></div>${nearbyAnchor() ? `<button class="btn nb-open" id="nb-open">🧭 ที่เที่ยวใกล้ ${esc(nearbyAnchor().label)}</button>` : ""}</div>` : ""}
    ${fresh ? `<details class="pf-more"><summary>เพิ่มเองแบบละเอียด (ลิงก์ / พิกัด / ปักหมุด)</summary>` : ""}
    <label class="flab">ชื่อที่แสดง</label><input class="fld" id="f-n" value="${esc(v.name)}" placeholder="เช่น ร้านหม้อไฟ ชื่ออะไรก็ได้">
    <label class="flab">${tripCountry() === "jp" ? "ชื่อภาษาญี่ปุ่น (ใช้ค้นใน Google Maps และโชว์คนขับ)" : "ชื่อภาษาจีน (ใช้ค้นใน Amap และโชว์คนขับ)"}</label><input class="fld" id="f-z" value="${esc(v.zh)}" placeholder="${tripCountry() === "jp" ? "เช่น 浅草寺" : "เช่น 宽窄巷子"}">
    <label class="flab">ชื่ออังกฤษ (ใช้พิมพ์ค้นใน Google/Trip.com)</label><input class="fld" id="f-e" value="${esc(v.en || "")}" placeholder="${tripCountry() === "jp" ? "เช่น Senso-ji" : "เช่น Kuanzhai Alley"}" autocapitalize="words" autocomplete="off">
    <label class="flab">ประเภท</label><select class="fld" id="f-t">${[["see", "เที่ยว"], ["eat", "กิน"], ["shop", "ช้อป"], ["cafe", "คาเฟ่"]].map(([k, l]) => `<option value="${k}" ${v.tag === k ? "selected" : ""}>${l}</option>`).join("")}</select>
    <label class="flab">โน้ต</label><input class="fld" id="f-d" value="${esc(v.desc)}" placeholder="เช่น เปิดถึง 22:00">
    <label class="flab">ตำแหน่ง (วางลิงก์ Amap/Google Maps หรือพิกัด หรือปักหมุดบนแผนที่)</label>
    <input class="fld" id="f-ll" value="${esc(fmtLL(v.ll))}" placeholder="วางลิงก์หรือพิกัดที่นี่ (ไม่ใส่ก็ได้)" autocomplete="off">
    <div class="acts" style="margin-bottom:6px">${canPick ? `<button class="btn sm" id="f-pick">📍 ปักหมุดบนแผนที่</button>` : `<span class="mut">${BM.ok() && S.days[cur] && !S.days[cur].flightMap && !hasFlight(sequence(S.days[cur])) ? "แผนที่ยังโหลดไม่เสร็จ ปิดแล้วเปิดใหม่อีกครั้งเพื่อปักหมุด หรือวางลิงก์/พิกัดแทน" : "วันนี้ไม่มีแผนที่ถนนให้ปักหมุด ใช้การวางลิงก์/พิกัดแทน"}</span>`}</div>
    <p class="mut" style="margin:0 0 10px;font-size:15px">ลิงก์สั้นของ Google (maps.app.goo.gl) แปลงพิกัดไม่ได้ ให้เปิดลิงก์แล้วคัดลอกที่อยู่เต็มจากเบราว์เซอร์ หรือใช้ปักหมุดแทน ถ้าไม่ใส่ตำแหน่ง ปุ่มนำทางจะค้นจากชื่อ${tripCountry() === "jp" ? "ญี่ปุ่น" : "จีน"}</p>
    <div class="acts"><button class="btn primary" id="f-ok" style="--c:var(--accent)">${editing ? "บันทึก" : "เพิ่มเข้าแผน"}</button><button class="btn" id="f-x">ยกเลิก</button>${editing ? `<button class="btn ghost" id="f-del" style="color:var(--danger)">ลบสถานที่นี้</button>` : ""}</div>${fresh ? "</details>" : ""}`);
  /* พิมพ์ชื่อแล้วเพิ่มได้เลยโดยไม่ต้องมีพิกัด: ปุ่มพาไปเลยให้ Amap ค้นชื่อและหาตำแหน่งเอง */
  { const fq = $("#fd-q"), nq = $("#nm-quick");
    if (fq && nq) {
      const upd = () => {
        const raw = fq.value.trim(), parsed = typeof parsePastedPlace === "function" ? parsePastedPlace(raw) : { cleanQ: raw, ll: null };
        const q = parsed.cleanQ || raw;
        const bare = !parsed.ll && !parsed.cleanQ && /https?:\/\//i.test(raw);   // ลิงก์ล้วนที่อ่านชื่อ/พิกัดไม่ได้ (เช่น ลิงก์สั้น) ห้ามเอา URL มาเป็นชื่อสถานที่
        nq.classList.toggle("hide", !raw);
        if (bare) nq.innerHTML = `<p class="mut" style="font-size:15px;margin:4px 0 0">⚠ ลิงก์นี้อ่านชื่อและตำแหน่งไม่ได้ (มักเป็นลิงก์สั้น) พิมพ์ชื่อสถานที่ในช่องค้นหาแทน แล้วแตะผลค้นหาที่ตรง</p>`;
        else if (raw) nq.innerHTML = `<div class="acts"><button class="btn${parsed.ll ? " primary" : ""}" id="nm-add" type="button" style="--c:var(--accent)">+ เพิ่ม “${esc(q)}” เลย</button><a class="btn" href="${esc(amapNear(q, null))}" target="_blank" rel="noopener">📍 ตรวจใน ${navName(tripCountry())}</a></div><p class="mut" style="font-size:15px;margin:4px 0 0">${parsed.ll ? "พบพิกัดจากลิงก์/ข้อความที่วางแล้ว กดเพิ่มได้เลย" : "ไม่ต้องมีพิกัด ปุ่ม “พาไปเลย” จะให้ " + navName(tripCountry()) + " ค้นชื่อนี้และหาตำแหน่งให้เอง (ชื่อภาษา" + (tripCountry() === "jp" ? "ญี่ปุ่น" : "จีน") + "แม่นที่สุด) ถ้ามีผลค้นหาด้านล่าง แตะเพื่อเอาตำแหน่งที่ตรงกว่า"}</p>`;
      };
      fq.addEventListener("input", upd);
      nq.onclick = async e => {
        if (!e.target.closest("#nm-add")) return;
        const raw = fq.value.trim(); if (!raw) return;
        const parsed = typeof parsePastedPlace === "function" ? parsePastedPlace(raw) : { cleanQ: raw, ll: null };
        if (!parsed.ll && !parsed.cleanQ && /https?:\/\//i.test(raw)) return;
        const q = parsed.cleanQ || raw;
        const item = { tag: "see", name: q, zh: q, en: "", desc: "" };
        if (parsed.ll) item.ll = parsed.ll;
        if (!(await askFarOk(day, item.ll))) return;
        dayAddPoint(day, item); save(); renderDays(); renderHero();
        toast(parsed.ll ? "เพิ่ม " + q + " พร้อมพิกัดแล้ว" : "เพิ่ม " + q + " แล้ว");
        fq.value = ""; upd();
      };
    } }
  if (!editing && !draft) { sgCity = null; sgTag = "all"; renderSg(); }   // เริ่มที่เมืองของทริปทุกครั้ง
  if (!editing && !draft) bindFindBox(
    x => {   // แตะผลค้นหา = เติมฟอร์มให้ตรวจก่อน
      $("#f-n").value = x.name; $("#f-z").value = x.zh; $("#f-e").value = x.en || ""; $("#f-t").value = x.tag || "see"; $("#f-d").value = x.sub || ""; $("#f-ll").value = fmtLL(x.ll);
      const more = $("#dlg details.pf-more"); if (more) more.open = true;   // ฟอร์มอยู่ในส่วนที่พับไว้ ไม่กางก่อน = ผู้ใช้เห็นเหมือนไม่เกิดอะไร
      const ok = $("#f-ok"); ok.scrollIntoView({ behavior: "smooth", block: "center" }); ok.classList.add("pulse"); setTimeout(() => ok.classList.remove("pulse"), 1500);
      toast("เติมข้อมูลแล้ว ตรวจแล้วกด \"เพิ่มเข้าแผน\"");
    },
    async x => {
      if (x.city && CITIES[tripCity()] && x.city !== tripCity()) {
        const ok = await askYes("สถานที่นี้อยู่เมือง" + cityName(x.city) + " (คนละเมืองกับทริป" + cityName(tripCity()) + ") แน่ใจไหมว่าจะเพิ่มเข้าวันนี้?", "เพิ่มต่อ", "ยกเลิก");
        if (!ok) return;
      } else if (!(await askFarOk(day, x.ll))) return;
      dayAddPoint(day, { tag: x.tag || "see", name: x.name, zh: x.zh, en: x.en || "", desc: x.sub || "", ll: x.ll }); save(); renderDays(); renderHero(); toast("เพิ่ม " + x.name + " แล้ว");
    },
    on => { const d = $("#fd-def"); if (d) d.classList.toggle("hide", on); }
  );
  const nbBtn = $("#nb-open"); if (nbBtn) nbBtn.onclick = () => { const a = nearbyAnchor(); nearbyDialog(a.ll, a.label, day.points.length); };
  const read = () => ({ name: $("#f-n").value.trim(), zh: $("#f-z").value.trim(), en: $("#f-e").value.trim(), tag: $("#f-t").value, desc: $("#f-d").value.trim(), raw: $("#f-ll").value });
  let llTouched = !!(draft && draft.llTouched);
  const llEl = $("#f-ll");
  if (llEl) ["input", "paste", "change"].forEach(ev => llEl.addEventListener(ev, () => { llTouched = true; }));
  $("#f-x").onclick = () => $("#dlg").close();
  const pickBtn = $("#f-pick");
  if (pickBtn) pickBtn.onclick = () => {
    const d = read(); d.ll = parsePos(d.raw) || v.ll; delete d.raw;
    $("#dlg").close();
    $("#pickbar").classList.remove("hide");
    const mapEl = BM.get("day").el; mapEl.scrollIntoView({ block: "center", behavior: "smooth" });
    pickCb = ll => { pickCb = null; $("#pickbar").classList.add("hide"); placeForm(idx, Object.assign(d, { ll, llTouched: true })); };
  };
  const del = $("#f-del");
  if (del) del.onclick = () => confirmDlg("ลบ \"" + base.name + "\" ออกจากแผนวันนี้?", () => { day.points.splice(idx, 1); if (typeof rpJoin === "function") rpJoin(day); save(); renderDays(); });
  $("#f-ok").onclick = async () => {
    const f = read();
    if (!f.name && !f.zh) return toast("ใส่ชื่อสถานที่");
    const name = f.name || f.zh; let zh = f.zh || f.name; if (editing && zh === base.zh && base.zh === base.name && name !== base.name && /^[一-龥·]{2,}(?:[(（][一-龥·]+[)）])?$/.test(name)) zh = name;   // การ์ดที่มีแต่ชื่อจีน แก้ช่องชื่อเป็นชื่อจีนใหม่ = เปลี่ยนที่
    /* v166: การ์ดที่มีแต่ชื่อไทย/อังกฤษ เปลี่ยนชื่อ = ชื่อที่ใช้ค้นตามไปด้วย · ชื่อจีนที่แอปเติมให้จากชื่อเดิม ถามก่อนว่ายังเป็นที่เดิมไหม (Summer Palace → Old Summer Palace คนละที่) */
    let anew = false, plain = false, note = false, sure = false;
    if (editing && !base.rsvPart && name !== base.name && zh === base.zh) {
      const o = normName(base.name), w = normName(name), oth = pinOther(base, name, pinWhere(base, cur)); note = !oth && !!o && !!w && (w.includes(o) || o.includes(w) || pinSameName(name, base.name));
      if (base.zh === base.name && !PIN_CJK.test(name + base.zh)) { zh = name; plain = true; sure = !oth && (pinSameName(name, base.name) || pinTypo(base.name, name) || pinAlias(base.name, name, pinWhere(base, cur))); note = note || sure; }   // sure = ที่เดิมแน่ · ชื่อซ้อนชื่อ (Summer Palace / Old Summer Palace) เก็บลิงก์ไว้ แต่ไม่รับหมุดของชื่อเดิมจากอีกเครื่อง
      else if ((base.zhBy || oth) && PIN_CJK.test(base.zh) && !(note && pinSameName(name, base.name)) && !pinAlias(base.zh, name, pinWhere(base, cur))) {
        let no = false; const ask = askYes(`“${name}” ยังเป็นที่เดียวกับ “${base.name}” (${base.zh}) ไหม?`, "ที่เดิม", "คนละที่"); $("#ay-n").addEventListener("click", () => { no = true; }, true);
        if (!(await ask)) { if (!no) return placeForm(idx, Object.assign(f, { llTouched })); zh = name; anew = true; if (f.en === base.en) f.en = ""; }   // ปิดคำถามโดยไม่ตอบ = กลับไปฟอร์ม ยังไม่บันทึก
      }
    }
    else if (editing && !base.rsvPart && name !== base.name && zh === name && base.zh === base.name && !PIN_CJK.test(base.zh)) { plain = true; sure = note = pinAlias(base.name, name, pinWhere(base, cur)); }   // The Bund → 外滩
    let ll = null;
    if (f.raw.trim()) { ll = parsePos(f.raw); if (!ll && amapShort(f.raw)) { const r = await amapRead(f.raw); if (r.err) return toast(r.err); ll = r.ll; }
      if (!ll) return toast("อ่านตำแหน่งไม่ออก วางพิกัดแบบ ลองจิจูด,ละติจูด หรือลิงก์เต็ม"); }
    const kd = editing ? pinKind(base) : "", auto = kd && kd !== "stn2", kept = !llTouched && !!ll && f.raw.trim() === fmtLL(base.ll);
    /* เปลี่ยนชื่อสถานที่แต่พิกัดยังเป็นของที่เก่าที่แอปใส่ให้ หรือที่ใหม่แอปรู้จักและอยู่คนละจุด = หาหมุดใหม่ (人民公园 → 青城山 เคยนำทางไปที่เดิม 55 กม.) · หมุดที่คนปักเองกับชื่อที่แอปไม่รู้จัก = แก้คำผิด คงหมุดไว้ */
    if (editing && kept && !anew && !auto && !base.rsvPart && zh !== base.zh && (/[一-龥぀-ヿ가-힣]{2}/.test(base.zh) || (plain && base.llMe && !sure)) && typeof pinLocal === "function") {
      const c = pinWhere(base, cur), fd = pinCity(c) ? await pinData(c) : [], near = l => !!l && !!l.ll && km(l.ll, base.ll) < .003, k = knownSpot(base.zh, pinCity(c)), n = pinLocal(zh, c, fd), old = !base.llMe && (near(k) || near(pinLocal(base.zh, c, fd)));   // llMe = ผู้ใช้ปัก/กดยืนยันเอง แม้ตรงกับจุดของแอปพอดี
      const ex = !!n && /^(?:known|name)$/.test(n.by), far = !old && n && (ex || plain) ? km(n.ll, base.ll) : 0;
      /* หมุดเดิมคนปักเอง แต่แอปรู้จักที่ชื่อใหม่และอยู่ห่างไป = ถามก่อน ไม่ย้ายเอง */
      if (old || (far > (ex ? .3 : 1) && (await askYes(`หมุดเดิมอยู่ห่างจาก “${zh}” ที่แอปรู้จัก ${fmtKm(far)} ย้ายหมุดไปที่นั่นไหม?`, "ย้ายหมุด", "ใช้หมุดเดิม")))) ll = null;
    }
    if (anew && kept) ll = null;
    if (auto && kept && zh !== base.zh && !(plain && note)) ll = null;   // v164: หมุดนี้แอปหามาจากชื่อเก่า เปลี่ยนชื่อแล้วต้องหาใหม่
    if (editing && f.en && zh !== base.zh && typeof knownSpot === "function") { const k = knownSpot(base.zh, tripCity()) || knownSpot(base.zh); if (k && k.en === f.en) f.en = ""; }   // ชื่ออังกฤษของที่เก่า ไม่ตามไปที่ใหม่
    const p = editing ? base : {}, was = { zh: base.zh, ll: base.ll, desc: base.desc }, same = plain && note, by = base.zhBy || base.zh;
    const moved = editing && ((zh !== base.zh && !same) || (ll && base.ll && (Math.abs(ll[0] - base.ll[0]) > 1e-6 || Math.abs(ll[1] - base.ll[1]) > 1e-6)) || (!!ll !== !!base.ll));
    Object.assign(p, { name, zh, tag: f.tag, desc: f.desc });
    if (editing && !f.desc && was.desc === undefined) delete p.desc;   // ช่องโน้ตว่างที่ไม่เคยมี ไม่นับเป็นการแก้ ไม่งั้นโน้ตที่อีกเครื่องเพิ่งเขียนหาย
    if (f.en) p.en = f.en; else delete p.en;
    if (ll || (editing && zh !== was.zh)) delete p.noPin; else if (was.ll && !(auto && kept)) p.noPin = 1;   // ลบพิกัดเอง = ไม่ต้องการหมุด แอปไม่ปักซ้ำ (แก้แค่โน้ตก็ยังไม่ปัก) · เปลี่ยนชื่อ = ที่ใหม่ หาให้อีกครั้ง
    if (zh !== was.zh && !same) { delete p.near; delete p.clip; }
    if (zh !== was.zh) {   // zhBy = ชื่อแรกของการ์ดนี้: เปลี่ยนชื่อแล้วอีกเครื่องยังรู้ว่าเป็นใบเดิม · เครื่องหมายไปแล้วผูกกับชื่อ ตามไปเมื่อยังเป็นการ์ดเดิม
      if (plain || anew) { p.zhBy = by; if (normName(name) === normName(by)) delete p.pl; else if (!sure) p.pl = name; } else { delete p.zhBy; delete p.pl; }   // pl = บอกอีกเครื่องว่าเปลี่ยนเป็นคนละที่
      if (!day.points.some(q => q !== p && q.zh === was.zh)) [S.done, S.autoSeen].forEach(m => { const a = day.id + "|" + was.zh; if (!m || m[a] === undefined) return; if (plain) m[day.id + "|" + zh] = m[a]; if (plain || anew) delete m[a]; });
    }
    if (!(kd && kept && ll)) delete p.llAuto;
    if (ll) { p.ll = ll; if (!kept) p.llMe = 1; } else { delete p.ll; delete p.llMe; }
    if (kd === "stn2" && kept && ll && p.llAuto) p.llAuto[4] = typeof stnKeyOf === "function" ? stnKeyOf(p) : zh;
    if (p.rsvPart) { if ((ll && !pinKind(p)) || p.noPin) p.llFor = typeof stnKeyOf === "function" ? stnKeyOf(p) : zh; else delete p.llFor; }   // หมุดที่ปักเองบนการ์ดใบจอง ผูกกับจุดขึ้นรถนี้
    if (moved) { delete p.link; if (editing && was.ll && typeof ppForget === "function") ppForget({ zh: was.zh }, pinWhere(p, cur)); }
    if (!editing) { const d = Object.assign({}, f, { ll: ll || null }); delete d.raw; if (!(await askFarOk(day, p.ll))) return placeForm(idx, d); }   // ไม่ยืนยัน = กลับไปฟอร์มเดิม ข้อมูลที่พิมพ์ไม่หาย
    if (!editing) dayAddPoint(day, p);
    save(); $("#dlg").close(); renderDays();
    if (!editing && !p.ll) toast(pinWant(p) && pinRefs(day, pinDay(cur)).length ? "เพิ่มแล้ว แอปจะหาตำแหน่งให้จากชื่อ" : "เพิ่มแล้ว (ยังไม่มีพิกัด จึงไม่ขึ้นบนแผนที่)");
  };
}
const addPlaceDialog = () => placeForm(null);

/* ===== ที่เที่ยวฮิตแนะนำ (อยู่บนสุดของหน้าต่างเพิ่มสถานที่) ===== */
let sgCity = null, sgTag = "all", sgSub = "all", sgMax = 40, sgX = "all", sgOpenDet = -1;   // sgX = ตัวกรองชั้นที่ 3 (ร้านอาหาร = มื้อ · ทริปนอกเมือง = ไปเช้าเย็นกลับ/ค้างคืน)
const SG_MEAL = [["all", "🍽️", "ทุกมื้อ"], ["1", "🌅", "มื้อเช้า"], ["2", "☀️", "มื้อกลางวัน"], ["4", "🌙", "มื้อเย็น"], ["0", "❔", "ไม่ระบุมื้อ"]];
const SG_STAY = [["all", "🚌", "ทุกแบบ"], ["y", "🌤️", "ไปเช้าเย็นกลับ"], ["p", "⏳", "ไปได้แต่นาน"], ["o", "🛏️", "ควรค้างคืน"]];
function renderSg() {
  const box = document.getElementById("sg"); if (!box) return;
  if (!sgCity || !SUGGEST[sgCity] || !cityShown(sgCity)) sgCity = SUGGEST[tripCity()] && cityShown(tripCity()) ? tripCity() : "chengdu";
  if (typeof cnPending === "function" && cnPending(sgCity)) { const c0 = sgCity; loadCnSpots(c0).then(() => { if (sgCity === c0 && document.getElementById("sg")) renderSg(); }); }   // ข้อมูลเมืองจีน (ร้าน/ที่เที่ยวเพิ่ม) โหลดตอนเปิดเมืองนี้
  const day = S.days[cur], list = SUGGEST[sgCity];
  const where = zh => { if (day.points.some(p => p.zh === zh)) return "today"; const d = S.days.find(x => x.points.some(p => p.zh === zh)); return d ? "DAY " + d.no : ""; };
  const hasTr = list.some(trHasBadge), hasTt = list.some(s => s.tt) || (typeof TT_NOTE !== "undefined" && !!TT_NOTE[sgCity]), hasTk = list.some(s => s.tk);
  if (sgTag === "trend" && !hasTr) sgTag = "all";
  if (sgTag === "tth" && !hasTt) sgTag = "all"; if (sgTag === "tkk" && !hasTk) sgTag = "all";
  const hasDay = list.some(s => s.day || s.dt), hasDt = list.some(s => s.dt);
  const hasPh = list.some(s => s.pw);
  if (sgTag === "photo" && !hasPh) sgTag = "all";
  const hasWalk = list.some(s => s.wk === "w"), hasNight = list.some(s => s.wk === "n");
  const tags = ["all"].concat(hasTr ? ["trend"] : [], hasTt ? ["tth"] : [], hasTk ? ["tkk"] : [], hasPh ? ["photo"] : [], Object.keys(TAG).filter(k => list.some(s => s.tag === k && !s.day)), hasWalk ? ["walk"] : [], hasNight ? ["night"] : [], hasDay ? ["day"] : []);
  if (sgTag === "day" && !hasDay || sgTag === "walk" && !hasWalk || sgTag === "night" && !hasNight) sgTag = "all";
  const inTag = (s, k) => k === "all" || (k === "trend" ? trHasBadge(s) : k === "tth" ? !!s.tt : k === "tkk" ? !!s.tk : k === "photo" ? !!s.pw : k === "day" ? !!(s.day || s.dt) : k === "walk" ? s.wk === "w" : k === "night" ? s.wk === "n" : s.tag === k && !s.day);
  const cnt = k => list.filter(s => inTag(s, k)).length + (k === "tth" && typeof TT_NOTE !== "undefined" && TT_NOTE[sgCity] ? 1 : 0);
  const subs = {}; if (sgTag !== "all" && sgTag !== "trend" && sgTag !== "tth" && sgTag !== "tkk" && sgTag !== "photo") list.filter(s => inTag(s, sgTag) && s.sub).forEach(s => { subs[s.sub] = (subs[s.sub] || 0) + 1; });
  const subKeys = Object.keys(subs).sort((a, b) => subs[b] - subs[a]); if (subKeys.length < 2 || !subs[sgSub]) { if (!subs[sgSub] || subKeys.length < 2) sgSub = "all"; }
  /* ตัวกรองชั้นที่ 3: ร้านอาหาร = มื้อ (เฉพาะแถวที่ OSM ระบุเวลาเปิด ที่เหลือ = ไม่ระบุมื้อ ไม่เดา) · ทริปนอกเมือง = ไปเช้าเย็นกลับ/ค้างคืน */
  const xKind = sgTag === "eat" && list.some(s => s.tag === "eat" && s.ml) ? "meal" : sgTag === "day" && list.some(s => s.dt) ? "stay" : "";
  if (!xKind) sgX = "all";
  const xOk = (s, k) => k === "all" || (xKind === "meal" ? (k === "0" ? !s.ml : !!(s.ml & +k)) : !!s.dt && s.dt.st === k);
  const pass = s => inTag(s, sgTag) && (sgSub === "all" || s.sub === sgSub) && (!xKind || xOk(s, sgX));
  const nAll = list.filter(pass).length;
  const rows = list.map((s, i) => ({ s, i })).filter(x => pass(x.s)).slice(0, sgMax).map(({ s, i }) => {
    const w = where(s.zh);
    return `<div class="sg-row${typeof sxHas === "function" && sxHas(s.zh) ? " sx-has" : ""}${s.dt && sgTag === "day" || s.tt && sgTag === "tth" || s.tk && sgTag === "tkk" || s.rn ? " tr-wrap" : ""}">${placeThumb(s.zh, typeof cnIcon === "function" ? cnIcon(s) : (TAGI[s.tag] || "📍"))}<div class="sg-b">${trBadgesHTML(s)}${typeof ttBadgeHTML === "function" ? ttBadgeHTML(s) : ""}${typeof tkBadgeHTML === "function" ? tkBadgeHTML(s) : ""}${s.pw ? `<span class="pz-badge">📸 <span>ถ่ายรูปสวย</span></span>` : ""}${s.dt ? tripBadgeHTML(s) : ""}<b>${esc(typeof spDisp === "function" ? spDisp(s) : s.name)}</b>${s.en && !(LANG === "en" && s.th) && !(LANG === "en" && tl(s.name).trim().toLowerCase() === s.en.trim().toLowerCase()) ? `<span class="sg-en">${esc(s.en)}</span>` : ""}${s.zh !== s.name || (w && w !== "today") ? `<span class="sg-z">${s.zh !== s.name ? esc(s.zh) : ""}${s.tr && LANG !== "en" ? " · ถอดเสียง" : ""}${w && w !== "today" ? `${s.zh !== s.name ? " · " : ""}มีใน ${w}` : ""}</span>` : ""}<span class="sg-d">${s.ar ? `<span>${esc(s.desc)}</span> · <span>${esc(s.ar)}</span>` : esc(s.desc)}${s.day ? ` · ~${s.day} km` : ""}${s.far ? " · นอกแผนที่ออฟไลน์" : ""}</span>${s.ml ? mealTagsHTML(s.ml) : ""}${s.hr ? `<span class="sg-hr">🕒 ${esc(s.hr)}</span>` : ""}${s.dt ? tripSumHTML(s) : ""}${(sgTag === "photo" && s.pw || (sgTag === "walk" || sgTag === "night" || sgTag === "shop") && s.ph) && typeof phCardHTML === "function" ? phCardHTML(s) : ""}${(sgTag === "photo" && s.pw || sgTag === "walk" || sgTag === "night" || sgTag === "day" && s.dt) && suggestLL(s) && typeof goUrl === "function" ? `<a class="btn pz-go" href="${esc(goUrl({ ll: suggestLL(s), zh: s.zh, name: s.name }))}" target="_blank" rel="noopener"><span>พาไปเลย</span></a>` : ""}</div>${w === "today" ? `<span class="sg-ok">✓</span>` : `<button class="sg-add" data-sg="${i}" aria-label="เพิ่ม ${esc(s.name)}">+</button>`}${typeof sxHas === "function" && sxHas(s.zh) ? `<details class="sx-det"><summary>🧳 ข้อมูลน่ารู้</summary>${sxHTML(s.zh, true, true)}<button type="button" class="sx-close" data-sxclose="1">ปิด ▲</button></details>` : ""}${s.dt && sgTag === "day" ? tripDetHTML(s, i, zh => day.points.some(p => p.zh === zh)) : ""}${s.tt && sgTag === "tth" ? ttDetHTML(s) : ""}${s.tk && sgTag === "tkk" ? tkDetHTML(s) : ""}${s.rn && typeof rnDetHTML === "function" ? rnDetHTML(s) : ""}</div>`;
  }).join("");
  box.innerHTML = `<div class="sg-h"><span>⭐ ที่เที่ยวฮิต</span><select class="sg-city" id="sg-city">${Object.keys(SUGGEST).filter(cityShown).map(k => `<option value="${k}" ${k === sgCity ? "selected" : ""}>${CITIES[k].th}</option>`).join("")}</select></div>
    <div class="sg-f">${tags.map(k => `<button class="sg-tag ${k === sgTag ? "on" : ""}" data-sgtag="${k}">${k === "all" ? "ทั้งหมด" : k === "trend" ? "🔥 ตามเทรนด์" : k === "tth" ? "📰 <span>คนไทยฮิต (ตามบทความ)</span>" : k === "tkk" ? "🎵 <span>มีคนพูดถึงในแท็ก TikTok ไทย</span>" : k === "photo" ? "📸 <span>มุมถ่ายรูป</span>" : k === "day" ? "🚌 <span>" + (hasDt ? "ทริปวันเดียว/ค้างคืน" : "ทริปวันเดียว") + "</span>" : k === "walk" ? "🏮 <span>ถนนคนเดิน/ย่านเก่า</span>" : k === "night" ? "🌙 <span>ตลาดกลางคืน/ถนนอาหาร</span>" : TAGI[k] + " <span>" + TAG[k] + "</span>"} <small>${cnt(k)}</small></button>`).join("")}</div>
    ${subKeys.length > 1 ? `<div class="sg-f sg-sub" role="group" aria-label="ประเภทย่อย">${["all"].concat(subKeys).map(k => `<button class="sg-tag sm ${k === sgSub ? "on" : ""}" data-sgsub="${k}">${k === "all" ? "<span>ทุกประเภท</span>" : (CN_SUBI[k] || "") + " <span>" + CN_SUBL[k] + "</span>"} <small>${k === "all" ? list.filter(s => inTag(s, sgTag)).length : subs[k]}</small></button>`).join("")}</div>` : ""}
    ${xKind ? `<div class="sg-f sg-sub" role="group" aria-label="${xKind === "meal" ? "มื้ออาหาร" : "รูปแบบการไป"}">${(xKind === "meal" ? SG_MEAL : SG_STAY).map(([k, ic, lb]) => `<button class="sg-tag sm ${k === sgX ? "on" : ""}" data-sgx="${k}">${ic} <span>${lb}</span> <small>${list.filter(s => inTag(s, sgTag) && (sgSub === "all" || s.sub === sgSub) && xOk(s, k)).length}</small></button>`).join("")}</div>${xKind === "meal" ? `<p class="sg-nt"><span>มื้อที่ระบุมาจากเวลาเปิดในข้อมูล OpenStreetMap เท่านั้น ร้านที่ไม่มีเวลาเปิดอยู่ในกลุ่มไม่ระบุมื้อ ไม่ได้เดา</span></p>` : ""}` : ""}
    ${sgTag === "day" && hasDt ? tripWarnHTML() : ""}${sgTag === "tth" && typeof ttNoteHTML === "function" ? ttNoteHTML(sgCity) : ""}
    <div class="sg-list">${rows}</div>${nAll > sgMax ? `<button class="btn sg-more" data-sgmore="1" type="button"><span>แสดงเพิ่ม</span> (+${nAll - sgMax})</button>` : ""}`;
  $("#sg-city").onchange = e => { sgOpenDet = -1; sgCity = e.target.value; sgTag = "all"; sgSub = "all"; sgX = "all"; sgMax = 40; renderSg(); };
  box.onclick = async e => {
    const t = e.target.closest("button"); if (!t) return;
    e.stopPropagation();
    if (t.dataset.sgtag) { sgOpenDet = -1; sgTag = t.dataset.sgtag; sgSub = "all"; sgX = "all"; sgMax = 40; return renderSg(); }
    if (t.dataset.sgsub) { sgSub = t.dataset.sgsub; sgX = "all"; sgMax = 40; return renderSg(); }
    if (t.dataset.sgx) { sgX = t.dataset.sgx; sgMax = 40; return renderSg(); }
    if (t.dataset.sgmore) { sgMax += 40; return renderSg(); }
    if (t.dataset.sgnb !== undefined) {   // เพิ่มที่เที่ยวใกล้ฐานทริปลงวัน (พิกัด Wikidata ผ่านตัวแปลงเดิม)
      const [bi, k] = t.dataset.sgnb.split(":").map(Number), b = SUGGEST[sgCity][bi], n = b && b.nb && b.nb[k]; if (!n) return;
      const ll = suggestLL({ w: n.w }), nm = n.th || n.z, ct = (typeof NB_CAT !== "undefined" && NB_CAT[n.ct]) || ["", "สถานที่"];
      if (!(await askFarOk(day, ll))) return;
      dayAddPoint(day, { tag: "see", name: nm, zh: n.z, en: n.e || "", desc: ct[1], ll });
      sgOpenDet = bi; save(); renderDays(); renderHero(); renderSg(); toast("เพิ่ม " + nm + " แล้ว"); return;
    }
    if (t.dataset.sg !== undefined) {
      const s = SUGGEST[sgCity][+t.dataset.sg];
      if (!(await askFarOk(day, suggestLL(s)))) return;
      dayAddPoint(day, { tag: s.tag, name: s.name, zh: s.zh, en: s.en || "", desc: s.desc, ll: suggestLL(s) });
      save(); renderDays(); renderHero(); renderSg(); toast("เพิ่ม " + s.name + " แล้ว");
    }
  };
}
function cancelPick() { pickCb = null; $("#pickbar").classList.add("hide"); }
