/* ===== ทริปร่วมหลายบัญชี (v171): แชร์ครบทุกหมวดเป็นค่าเริ่มต้น (ที่พัก ใบจอง เลขใบจอง ประกัน เที่ยวบิน ค่าใช้จ่าย โน้ต เช็กลิสต์ เบอร์ฉุกเฉิน) =====
   ตรวจด้วย scripts/check-shared-trips.mjs (โหลดไฟล์นี้ใน Node ได้) · ชื่อทุกตัวขึ้นต้น st/ST_ กันชนกับไฟล์อื่น
   v171: เปิดแชร์ทุกหมวดเป็นค่าเริ่มต้น (v: 2) และเจ้าของปิดบางหมวดได้ในหน้าชวนเพื่อน */
const ST_CATS = ["rsv", "ins", "expenses", "notes", "emg"];
const ST_CAT_FIELD = { rsv: "rsv", ins: "ins", expenses: "expenses", notes: "notes", emg: "emg" };
const ST_CAT_FIELDS = { rsv: ["rsv", "flights", "bookings", "shows"], ins: ["ins"], expenses: ["expenses"], notes: ["notes", "checks", "checksJp"], emg: ["emg"] };
const ST_META = ["name", "start", "city", "cities"];
const stClone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
function stStable(v) {   // JSON ที่เรียงคีย์เสมอ ใช้เทียบค่าเท่ากัน
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(stStable).join(",") + "]";
  return "{" + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ":" + stStable(v[k])).join(",") + "}";
}
const stSame = (a, b) => stStable(a) === stStable(b);
/* v155: เทียบโดยไม่นับธง sy (เครื่องหมายช่วยผูกเที่ยวบิน) · แอปรุ่นเก่าตัดธงนี้ทิ้ง ถ้านับเป็นความต่างจะส่งแก้กลับไปมาไม่จบ */
const stNoSy = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o, (k, v) => k === "sy" ? undefined : v));
const stSameP = (a, b) => stStable(stNoSy(a)) === stStable(stNoSy(b));
const stHasSy = d => JSON.stringify(d || {}).includes('"sy":1');
/* ค่าเริ่มต้น v171: แชร์ทุกหมวด (รวมทริปร่วมรุ่นเก่าที่ยังไม่มี v:2 หรือไม่มีช่อง rsv/ins) */
const stShareOf = s => {
  if (s && typeof s === "object" && s.v === 0) return { v: 0, rsv: false, ins: false, expenses: !!s.expenses, notes: !!s.notes, emg: !!s.emg };
  const o = { v: 2 };
  const legacy = !s || typeof s !== "object" || (s.v !== 2 && s.rsv === undefined && s.ins === undefined);
  ST_CATS.forEach(k => { o[k] = legacy ? true : s[k] !== false; });
  return o;
};

/* โรงแรมในวัน = จุด kind:"hotel" ใน start / end / after */
const stIsHotel = p => !!p && p.kind === "hotel", stHoSame = (a, b) => (a.zh || a.name) === (b.zh || b.name);
function stStripHotels(day) {
  const d = stClone(day);
  if (stIsHotel(d.start)) delete d.start;
  if (stIsHotel(d.end)) delete d.end;
  if (Array.isArray(d.after)) d.after = d.after.filter(p => !stIsHotel(p));
  return d;
}
/* ป้ายเที่ยวบินในจุดสนามบิน ("CA421 · PEK → PVG") -> เหลือเส้นทาง (ใช้จับคู่กับแอปรุ่นเก่าและกันซ้ำ) */
const stRouteOnly = s => String(s).replace(/^[^·→]*·\s*/, "");
const stPointLists = d => ["points", "after", "extra"].filter(k => Array.isArray(d[k])).map(k => d[k]).concat([d.start, d.end].filter(Boolean).map(p => [p]));
const ST_CAR_RE = /^🚕 (?:รถรับส่ง|รับรถ|คืนรถ)/u;
const ST_PUB_KEYS = ["kind", "tag", "pub", "pk", "at", "stay", "bkOn", "bkAt", "rsv", "rsvCo", "rsvPart"];
const stPubBack = (p, o) => Object.keys(o).forEach(k => { if (["name", "zh"].includes(k) || (!ST_PUB_KEYS.includes(k) && p[k] === undefined)) p[k] = stClone(o[k]); });
const ST_DAY_KEYS = ["id", "no", "date", "short", "label", "c", "title", "sum", "city", "startTime", "flightMap", "start", "end", "points", "extra", "after"];
/* v171: คงโรงแรม เลขเที่ยวบิน และรายละเอียดรถรับส่งไว้ครบ · แปลงเฉพาะ syn → sy:1 (กันรหัสภายในชนกันระหว่างเครื่อง) */
function stSafeDay(day) {
  const d = stClone(day); Object.keys(d).forEach(k => { if (!ST_DAY_KEYS.includes(k)) delete d[k]; });
  stPointLists(d).forEach(l => l.forEach(p => { if (p && p.kind === "air") { if (Array.isArray(p.syn) && p.syn.length) p.sy = 1; delete p.syn; } }));
  return d;
}
/* ---------- v171: คัดกรองรายการจองและประกันเดินทางก่อนส่ง/หลังรับ ---------- */
const ST_RSV_FIELDS = {
  flight: ["airline", "no", "from", "to", "date", "time", "endTime", "code", "bag", "who", "seat"],
  hotel: ["title", "nameEn", "nameTh", "nameZh", "address", "date", "time", "endDate", "endTime", "code", "phone", "price", "freeCancel", "who"],
  transfer: ["title", "car", "pickup", "dropoff", "date", "time", "endDate", "endTime", "driver", "phone", "code", "price", "who"],
  rail: ["title", "from", "to", "date", "time", "endTime", "seat", "code", "who"],
  ticket: ["title", "place", "date", "time", "session", "code", "phone", "who"],
  doc: ["kind", "title", "date", "endDate", "code", "phone", "who"],
  note: ["title", "date", "time"]
};
const ST_RSV_STATUS = { ok: 1, wait: 1, cancel: 1 };
const stCleanTxt = (v, n, multi) => typeof v === "string" || typeof v === "number" ? String(v).replace(multi ? /[\u0000-\u0008\u000b\u000c\u000d\u000e-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n) : "";
function stRsvClean(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set(), out = [];
  for (const x of arr) {
    if (!x || typeof x !== "object" || !ST_RSV_FIELDS[x.type]) continue;
    const id = stCleanTxt(x.id, 80); if (!id || seen.has(id)) continue; seen.add(id);
    const o = { id, type: x.type, status: ST_RSV_STATUS[x.status] ? x.status : "ok", note: stCleanTxt(x.note, 2000, true) };
    ST_RSV_FIELDS[x.type].forEach(k => {
      let v = stCleanTxt(x[k], k === "seat" ? 60 : 500);
      if (k === "date" || k === "endDate" || k === "freeCancel") v = stDateOK(v) ? v : "";
      else if (k === "phone") v = String(x[k] == null ? "" : x[k]).replace(/[^0-9+()\-. ]/g, "").trim().slice(0, 30);
      if (k === "seat" && x.type === "flight") { if (v) o[k] = v; }
      else o[k] = v;
    });
    out.push(o);
  }
  out.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return out.slice(0, 200);
}
const ST_INS_PHOTO_MAX = 380000, ST_INS_PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+=*$/;
function stInsClean(ins) {
  if (!ins || typeof ins !== "object" || Array.isArray(ins)) return null;
  const phone = String(ins.phone == null ? "" : ins.phone).replace(/[^0-9+()\-. ]/g, "").trim().slice(0, 30);
  const o = {
    company: stCleanTxt(ins.company, 80),
    plan: stCleanTxt(ins.plan, 80),
    policy: stCleanTxt(ins.policy, 60),
    phone,
    start: stDateOK(ins.start) ? ins.start : "",
    end: stDateOK(ins.end) ? ins.end : "",
    note: stCleanTxt(ins.note, 1000, true)
  };
  if (typeof ins.photo === "string" && ins.photo.length <= ST_INS_PHOTO_MAX && ST_INS_PHOTO_RE.test(ins.photo)) o.photo = ins.photo;
  if (!(o.company || o.plan || o.policy || o.phone || o.start || o.end || o.note || o.photo)) return null;
  if (ins.photoTrim && !o.photo) o.photoTrim = 1;
  return o;
}
/* กันข้อมูลเกินเพดาน 1 MB ของ shared_trips (นับเป็นไบต์ UTF-8) — เกินแล้วตัดเฉพาะรูปประกันออกก่อนและติดธง photoTrim ไม่ให้ลบต้นฉบับในเครื่อง */
const ST_MAX_BYTES = 880000;
const stByteLen = s => {
  if (typeof TextEncoder !== "undefined") try { return new TextEncoder().encode(s).length; } catch (e) { }
  let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c < 0x80) n++; else if (c < 0x800) n += 2; else if (c >= 0xD800 && c <= 0xDBFF) { n += 4; i++; } else n += 3; } return n;
};
function stTrimPayload(p) {
  if (p && p.ins && p.ins.photo && stByteLen(JSON.stringify(p)) > ST_MAX_BYTES) {
    delete p.ins.photo;
    if (p.ins.company || p.ins.plan || p.ins.policy || p.ins.phone || p.ins.start || p.ins.end || p.ins.note) p.ins.photoTrim = 1;
    else p.ins = null;
  }
  return p;
}
/* ---------- v151: เที่ยวบินของเพื่อนในทริป ----------
   crew = { รหัสผู้ใช้: { f: [{ no, date, from, to, dep, arr, p: [{ n ชื่อเล่น, s ที่นั่ง }] }] } } · แต่ละคนเขียนเฉพาะช่องของตัวเอง */
const ST_FL_KEYS = ["no", "date", "from", "to", "dep", "arr"];
const stTxt = (v, n) => typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n) : "";
const stDateOK = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]; };
const stCrewFlight = f => { const o = {}; ST_FL_KEYS.forEach(k => { o[k] = stTxt(f[k], 20); }); ["dep", "arr"].forEach(k => { if (!/^\d{1,2}:\d{2}$/.test(o[k])) o[k] = ""; }); o.p = (Array.isArray(f.p) ? f.p : []).slice(0, 12).filter(x => x && typeof x === "object").map(x => ({ n: stTxt(x.n, 40), s: stTxt(x.s, 24) })); return o; };
function stCrewClean(c) {
  const o = {}; if (!c || typeof c !== "object" || Array.isArray(c)) return o;
  Object.keys(c).filter(k => /^[A-Za-z0-9][\w-]{0,63}$/.test(k) && !(k in {})).slice(0, 60).forEach(k => {
    const l = (c[k] && Array.isArray(c[k].f) ? c[k].f : []).filter(f => f && typeof f === "object").slice(0, 40).map(stCrewFlight).filter(f => stDateOK(f.date) && (f.no || (f.from && f.to)) && f.p.length);
    if (l.length) o[k] = { f: l };
  });
  return o;
}
/* ของเครื่องนี้: จากเที่ยวบินในทริป · ชื่อว่าง = ชื่อเล่นที่ตั้งไว้ หรือชื่อบัญชี (ซึ่งสมาชิกเห็นอยู่แล้ว) · ผู้ดูอย่างเดียวเขียนไม่ได้ · noFl = ปิดเอง */
function stCrewMine(t) {
  const sh = t.shared; if (!sh || !sh.uid || sh.role === "viewer" || sh.noFl) return null;
  const me = sh.nick || sh.me || "";
  const c = stCrewClean({ me: { f: ((t.data || {}).flights || []).filter(Boolean).slice().sort((a, b) => String(a.date + a.dep + a.no).localeCompare(String(b.date + b.dep + b.no))).map(f => {
    let k = 0; const p = (Array.isArray(f.pax) && f.pax.length ? f.pax : [{ n: "", s: f.seat }]).map(x => ({ n: x.n || (++k > 1 ? me + " (" + k + ")" : me), s: x.s }));
    return Object.assign({}, f, { p });
  }) } });
  return c.me || null;
}
function stCrewAll(t) {
  const sh = t.shared, o = stCrewClean(sh && sh.crew); if (!sh || !sh.uid || sh.role === "viewer") return o;
  const m = stCrewSlot(stCrewClean({ x: sh.mineLast }).x, stCrewMine(t), o[sh.uid], !!sh.noFl); if (m) o[sh.uid] = m; else delete o[sh.uid]; return o;
}
/* v153–v154: บัญชีเดียวเปิดหลายเครื่อง ช่องของตัวเองเป็นของทุกเครื่อง: เครื่องนี้ส่งเฉพาะ "คนในเที่ยว" ที่ตัวเองเพิ่ม/ลบ/แก้ตั้งแต่ส่งครั้งก่อน (last → mine) ที่เหลือใช้ตามเซิร์ฟเวอร์ */
const stCrewKey = f => (f.no || f.from + ">" + f.to + "@" + f.dep) + "|" + f.date;
function stCrewSlot(last, mine, srv, off) {
  if (off) return null;
  const ent = c => new Map(((c && c.f) || []).flatMap(f => f.p.map(p => [stCrewKey(f) + "\n" + p.n + "\n" + p.s, { k: stCrewKey(f), p }]))), fl = c => new Map(((c && c.f) || []).map(f => [stCrewKey(f), f]));
  const info = f => { const o = Object.assign({}, f); delete o.p; return o; }, L = ent(last), M = ent(mine), R = ent(srv), LF = fl(last), MF = fl(mine), RF = fl(srv), out = new Map();
  const put = (k, p) => { if (!out.has(k)) { const m = MF.get(k), l = LF.get(k), own = m && (!l || !stSame(info(m), info(l))); out.set(k, Object.assign(info(own ? m : RF.get(k) || m), { p: [] })); } out.get(k).p.push(p); };
  R.forEach((v, e) => { if (!(L.has(e) && !M.has(e))) put(v.k, v.p); });
  M.forEach((v, e) => { if (!L.has(e) && !R.has(e)) put(v.k, v.p); });
  return out.size ? { f: [...out.values()].sort((a, b) => (a.date + a.dep + stCrewKey(a)).localeCompare(b.date + b.dep + stCrewKey(b))) } : null;
}
/* ข้อมูลจากเซิร์ฟเวอร์: เก็บเมตา วัน (พร้อมที่พัก/เลขไฟลต์/รถ) และหมวดที่แชร์ทั้งหมดโดยคัดกรองข้อมูลผิดรูปแบบ */
function stCleanRemote(rem) {
  rem = rem || {};
  const o = { v: rem.v >= 2 ? 2 : 0, meta: stClone(rem.meta || {}), days: (rem.days || []).map(stSafeDay) };
  if (rem.share && typeof rem.share === "object") o.share = stShareOf(rem.share);
  ST_CATS.forEach(c => ST_CAT_FIELDS[c].forEach(f => {
    if (rem[f] === undefined) return;
    if (f === "rsv") o.rsv = stRsvClean(rem.rsv);
    else if (f === "ins") o.ins = rem.ins === null ? null : stInsClean(rem.ins);
    else if (f === "emg") o.emg = typeof rem.emg === "string" ? rem.emg.slice(0, 500) : "";
    else if (f === "notes" || f === "checks" || f === "checksJp") o[f] = rem[f] && typeof rem[f] === "object" && !Array.isArray(rem[f]) ? stClone(rem[f]) : {};
    else o[f] = Array.isArray(rem[f]) ? stClone(rem[f]) : [];
  }));
  const cr = stCrewClean(rem.crew); if (Object.keys(cr).length) o.crew = cr;
  return o;
}
/* หลังรับวันจากเซิร์ฟเวอร์: คืนช่องนอก ST_DAY_KEYS, syn บนจุดสนามบิน, และรองรับแอปรุ่นเก่า (legacy = true เท่านั้นที่ใส่โรงแรมคืน) */
function stReinjectHotels(localDay, d, legacy) {
  /* v153: ธง sy ค้างไว้ในเครื่องเพื่อน (จุดนี้ซิงก์จากเที่ยวบินของคนอื่น) ส่งกลับไปพร้อมวัน · จุดที่ได้ syn คืนแล้วไม่ต้องมีธง */
  const dropSy = () => stPointLists(d).forEach(l => l.forEach(p => { if (p && p.kind === "air" && Array.isArray(p.syn) && p.syn.length) delete p.sy; }));
  if (!localDay) return d;
  Object.keys(localDay).forEach(k => { if (!ST_DAY_KEYS.includes(k) && d[k] === undefined) d[k] = stClone(localDay[k]); });
  if (legacy) {
    if (stIsHotel(localDay.start) && !d.start) d.start = stClone(localDay.start);
    if (stIsHotel(localDay.end) && !d.end) d.end = stClone(localDay.end);
    const hs = (localDay.after || []).filter(stIsHotel);
    if (hs.length) { const have = new Set((d.after || []).filter(stIsHotel).map(p => p.zh || p.name)); d.after = (d.after || []).concat(stClone(hs.filter(p => !have.has(p.zh || p.name)))); }
  }
  const pv = new Map(); stPointLists(localDay).forEach(l => l.forEach(p => { if (p && p.pub && p.pk) pv.set(p.pk, p); }));
  stPointLists(d).forEach(l => l.forEach(p => { const o = p && p.pub && p.name === p.pub && pv.get(p.pk); if (o) stPubBack(p, o); }));
  /* คืนเลขเที่ยวบินเฉพาะเมื่อแอปรุ่นเก่าตัดออกไปแล้ว · คืน syn เฉพาะจุดที่มีธง sy */
  const tq = new Map(), sq = new Map(), akey = p => (p.code || "") + "|" + (p.legText ? stRouteOnly(p.legText) : ""), push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  stPointLists(localDay).forEach(l => l.forEach(p => { if (p && p.kind === "air") { if (p.legText) push(tq, akey(p), p.legText); if (Array.isArray(p.syn) && p.syn.length) push(sq, akey(p), p.syn); } }));
  stPointLists(d).forEach(l => l.forEach(p => { if (p && p.kind === "air") {
    if (!p.legText || !/·/.test(p.legText)) { const t = tq.get(akey(p)); if (t && t.length) { const x = t.shift(); if (x) p.legText = x; } }
    if (p.sy) { const q = sq.get(akey(p)); if (q && q.length) p.syn = stClone(q.shift()); }
  } }));
  dropSy();
  return d;
}

/* เพื่อน (รุ่นเก่า) ย้ายจุดป้ายกลางไปวันอื่น: หารายละเอียดของเครื่องนี้จากทุกวัน */
function stRestorePub(localDays, days) {
  const m = new Map(), each = (l, f) => (l || []).forEach(d => stPointLists(d).forEach(x => x.forEach(p => { if (p && p.pub && p.pk) f(p); })));
  each(localDays, p => { if (p.name !== p.pub) m.set(p.pk, p); });
  (days || []).forEach(d => stPointLists(d).forEach(l => l.forEach(p => { if (!p || !p.pub || p.pk) return; const c = [...m.values()].filter(o => o.pub === p.pub && (o.at || "") === (p.at || "")); if (c.length === 1) p.pk = c[0].pk; })));
  each(days, p => { const o = p.name === p.pub && m.get(p.pk); if (o) stPubBack(p, o); });
  return days;
}
/* สิ่งที่ส่งขึ้นเซิร์ฟเวอร์: เมตาทริป + วัน (พร้อมที่พัก/ไฟลต์/รถ) + หมวดที่เปิดแชร์ (ค่าเริ่มต้น: แชร์ทั้งหมด) */
function stPayload(t, share) {
  const sh = stShareOf(share), data = t.data || {}, meta = {};
  ST_META.forEach(k => { if (t[k] !== undefined) meta[k] = stClone(t[k]); });
  if (sh.v === 0) {
    const days = (data.days || []).map(d => stStripHotels(stSafeDay(d)));
    const p = { meta, days };
    ["expenses", "notes", "emg"].forEach(c => {
      if (!sh[c]) return;
      ST_CAT_FIELDS[c].forEach(f => {
        if (f === "emg") p.emg = typeof data.emg === "string" ? data.emg.slice(0, 500) : "";
        else if (f === "notes" || f === "checks" || f === "checksJp") p[f] = data[f] && typeof data[f] === "object" && !Array.isArray(data[f]) ? stClone(data[f]) : {};
        else p[f] = Array.isArray(data[f]) ? stClone(data[f]) : [];
      });
    });
    const cr = t.shared && t.shared.hold > Date.now() ? {} : stCrewAll(t); if (Object.keys(cr).length) p.crew = cr;
    return p;
  }
  const days = (data.days || []).map(stSafeDay);
  const p = { v: 2, meta, days, share: sh };
  ST_CATS.forEach(c => {
    if (!sh[c]) return;
    ST_CAT_FIELDS[c].forEach(f => {
      if (f === "rsv") p.rsv = stRsvClean(data.rsv || []);
      else if (f === "ins") p.ins = stInsClean(data.ins);
      else if (f === "emg") p.emg = typeof data.emg === "string" ? data.emg.slice(0, 500) : "";
      else if (f === "notes" || f === "checks" || f === "checksJp") p[f] = data[f] && typeof data[f] === "object" && !Array.isArray(data[f]) ? stClone(data[f]) : {};
      else p[f] = Array.isArray(data[f]) ? stClone(data[f]) : [];
    });
  });
  const cr = t.shared && t.shared.hold > Date.now() ? {} : stCrewAll(t); if (Object.keys(cr).length) p.crew = cr;
  return stTrimPayload(p);
}

/* ---------- v156: สองคนแก้วันเดียวกัน = รวมทีละจุด ไม่ใช่เลือกทั้งวันของฝั่งเดียว (เดิมสถานที่ที่อีกคนเพิ่มหาย) ---------- */
/* ต่างแค่เลขวัน/วันที่ที่แอปคำนวณเอง หรือตั๋ว/เที่ยวบินที่แอปย้ายตามวันบนใบ = ไม่ได้แก้วันนั้น */
const stDayBare = d => { const x = Object.assign({}, d); ["no", "date", "short", "label", "c"].forEach(k => { delete x[k]; }); x.points = (x.points || []).filter(p => p && !(p.bkOn && !p.bkIn) && !(p.kind === "air" && p.sy)); if (ST_TITLE_AUTO.test(x.title || "")) delete x.title; return x; };
const ST_DAY_LISTS = ["points", "after", "extra"], ST_DAY_AUTO = ["no", "date", "short", "label", "c"], ST_TITLE_AUTO = /^(?:วันที่ \d+|✈ .+ → .+)$/;   // ช่องที่แอปคำนวณเอง ต่างกันไม่นับว่าแก้ชนกัน
/* v157: รถไฟคนละขบวนจากสถานีเดียวกัน = คนละจุด (ชื่อจีนคือสถานี จึงเหมือนกัน) · ไม่มีเลขขบวนใช้เวลาออก */
const stTrain = p => { if (!p || !/^🚆/.test(p.name || "")) return ""; const m = /(?:^|[\s(])([A-Z]{1,2}\d{1,5}|\d{2,5})(?=$|[\s),·\/])/i.exec(p.name); return m ? m[1].toUpperCase() : p.at || ""; };
const stPtKey = p => !p ? "" : p._mv ? "mv|" + p._mv : p.pk ? "pk|" + p.pk : p.bkId ? "bk|" + p.bkId + "|" + (p.bkOn || "") + "|" + (p.bkAt || "") :   // v160: ตั๋วที่แอปใส่ให้ จับคู่จากตัวตั๋ว ไม่ใช่ชื่อบนการ์ด
  p.kind === "air" ? "air|" + (p.code || "") + "|" + (p.leg || "") + "|" + (p.legText ? stRouteOnly(p.legText) : "") : (p.kind || "stop") + "|" + (p.zhBy || p.zh || p.name || "") + (stTrain(p) ? "|" + stTrain(p) : "");
/* รวมทีละช่องของสิ่งเดียวกัน: แก้ฝั่งเดียวใช้ฝั่งนั้น แก้ช่องเดียวกันทั้งคู่ใช้ฝั่งที่แก้ทีหลัง (hit = บอกว่ามีของที่ถูกแทนที่) */
function stMergeObj(l, r, b, localWins, skip, hit) {
  const o = {}, B = b || {}, au = p => !!p.ll && Array.isArray(p.llAuto) && p.llAuto[0] === p.ll[0] && p.llAuto[1] === p.ll[1];
  new Set([...Object.keys(l), ...Object.keys(r)]).forEach(k => {
    if (skip.includes(k)) return; let v;
    if (k === "ll" && au(l) !== au(r) && l.ll && r.ll && !stSameP(l.ll, r.ll)) v = au(l) ? r.ll : l.ll;   // v164: หมุดที่คนปักเอง ชนะหมุดที่แอปหาให้จากชื่อ
    else if (k === "sy") v = l[k] || r[k]; else if (stSameP(l[k], r[k])) v = l[k]; else if (b && stSameP(l[k], B[k])) v = r[k]; else if (b && stSameP(r[k], B[k])) v = l[k];
    else if (k === "title" && (ST_TITLE_AUTO.test(l[k] || "") || ST_TITLE_AUTO.test(r[k] || ""))) v = [localWins ? l[k] : r[k], localWins ? r[k] : l[k]].sort((x, y) => (/^✈/.test(x || "") ? 1 : ST_TITLE_AUTO.test(x || "") ? 2 : 0) - (/^✈/.test(y || "") ? 1 : ST_TITLE_AUTO.test(y || "") ? 2 : 0))[0];   // ชื่อวันที่แอปตั้งเอง แพ้ชื่อที่คนตั้ง
    else { v = localWins ? l[k] : r[k]; if (v === undefined && !b) v = l[k] === undefined ? r[k] : l[k]; else if (!ST_DAY_AUTO.includes(k) && !(l.kind === "air" && (k === "desc" || k === "legText")) && k !== "llAuto" && !(k === "ll" && au(l) && au(r))) hit(k); }
    if (v !== undefined) o[k] = v;
  });
  const st = p => (p.kind || "stop") === "stop";
  if (((l.zhBy || r.zhBy) && (l.zh !== r.zh || l.pl !== r.pl)) || (!skip.length && st(l) && st(r) && !stSameP(l.ll, r.ll))) stOnePlace(o, l, r, b, localWins);   // หมุดกับเครื่องหมาย "คนปัก" ต้องมาจากฝั่งเดียวกัน
  return o;
}
/* v166: ชื่อ ชื่อจีน และหมุดเป็นของที่เดียวกัน ห้ามหยิบคนละฝั่ง · pl = ชื่อที่ตั้งตอนเปลี่ยนการ์ดเป็นคนละที่ (ฟอร์มแก้ไขใส่ให้)
   ฝั่งหนึ่งเปลี่ยนเป็นคนละที่ = ใช้ของฝั่งนั้นทั้งชุด (เคยได้ชื่อใหม่กับหมุดของที่เก่าที่อีกเครื่องเพิ่งเติม)
   ยังเป็นที่เดิม (แก้คำผิด เติมโน้ตในชื่อ แอปเติมชื่อจีน) = ชื่อจีนจากฝั่งที่เติมแล้ว หมุดจากฝั่งที่คนแก้ ช่องอื่นรวมตามปกติ */
function stOnePlace(o, l, r, b, localWins) {
  const w = localWins ? l : r, one = f => !!f(l) !== !!f(r) ? (f(l) ? l : r) : w, put = (x, ks) => ks.forEach(k => { if (x[k] === undefined) delete o[k]; else o[k] = x[k]; });
  const mv = x => (x.pl || "") !== ((b && b.pl) || ""), pin = ["ll", "llAuto", "llMe", "noPin", "llFor"], ch = x => !b || pin.some(k => !stSameP(x[k], b[k]));
  if (mv(l) || mv(r)) {
    const a = one(mv), z = a === l ? r : l; put(a, ["name", "zh", "zhBy", "pl", "en", "near", "cty", "clip", "link"].concat(pin));
    if (!b || z.zh !== b.zh || b.zh !== b.name) return;
    if (b.llMe && !ch(a) && ch(z)) put(z, pin);   // หมุดที่คนปักยังติดมากับชื่อใหม่ อีกคนเพิ่งย้าย/เอาออก = ใช้ตามที่เพิ่งแก้
    else if (!a.ll && !a.noPin && z.ll && z.llMe) { o.ll = z.ll; o.llAuto = [z.ll[0], z.ll[1], "area", b.name]; }   // อีกคนปักหมุดให้ชื่อเดิมไว้: ไม่ทิ้ง แต่เป็น "โดยประมาณ แถวชื่อเดิม" ให้คนตรวจ ไม่ใช้นำทาง
    return;
  }
  const fill = x => x.zh !== x.name && (!b || x.zh !== b.zh), ren = x => !!b && x.name !== b.name, rank = x => x.llMe || x.noPin ? 2 : x.ll && !(x.llAuto && x.llAuto[0] === x.ll[0] && x.llAuto[1] === x.ll[1]) ? 1 : 0;   // คนปัก/เอาออก > หมุดตรง > หมุดโดยประมาณ
  put(fill(l) || fill(r) ? one(fill) : one(ren), ["zh", "zhBy"]); put(ch(l) && ch(r) ? (rank(l) === rank(r) ? w : rank(l) > rank(r) ? l : r) : one(ch), pin);
}
/* ต่างจากฐานแค่หมุด/ชื่อจีนที่แอปหาให้เอง ไม่ใช่คนแก้: อีกเครื่องลบการ์ดนี้ = ลบ (เดิมการ์ดที่ลบกลับมา) */
function stAutoOnly(p, z) {
  if (!p.ll || p.llMe || z.ll || !(p.llAuto || p.zhBy)) return false; const cut = x => { const y = Object.assign({}, x); ["ll", "llAuto", "zh", "zhBy", "en", "near", "cty"].forEach(k => { delete y[k]; }); return y; }; return stSameP(cut(p), cut(z));
}
function stMergeList(l, r, b, localWins, hit, o) {
  const bk = new Map(); (b || []).forEach(p => { const k = stPtKey(p); if (!bk.has(k)) bk.set(k, []); bk.get(k).push(p); });
  const keyed = a => {   // ชื่อเดียวกันหลายใบ: ใบที่เหมือนฐานได้เลขของใบฐานนั้น แล้วใบที่เปลี่ยนชื่อมา (zhBy) แล้วใบที่เพิ่มใหม่ · ลำดับในรายการคงเดิม
    const m = new Map(), by = new Map(), g = new Map(); (a || []).forEach(p => { const k = stPtKey(p); if (!g.has(k)) g.set(k, []); g.get(k).push(p); });
    g.forEach((l, k) => { if (l.length === 1) { by.set(l[0], k + "#1"); return; } const used = new Set(), z = bk.get(k) || [], give = (p, n) => { used.add(n); by.set(p, k + "#" + (n + 1)); };
      l.forEach((p, i) => { if (z[i] && stSameP(p, z[i])) give(p, i); }); l.forEach(p => { if (by.has(p)) return; const n = z.findIndex((q, x) => !used.has(x) && stSameP(p, q)); if (n >= 0) give(p, n); });
      [1, 0].forEach(w => l.forEach(p => { if (by.has(p) || !!(p && p.zhBy) !== !!w) return; let n = 0; while (used.has(n)) n++; give(p, n); })); });
    (a || []).forEach(p => m.set(by.get(p), p)); return m; }, L = keyed(l), R = keyed(r), B = keyed(b), out = new Map(), two = [];
  new Set([...L.keys(), ...R.keys()]).forEach(k => {
    const x = L.get(k), y = R.get(k), z = B.get(k);
    const ap = x && y && o && o.apart ? o.apart(x, y, z) : null;
    if (ap) { out.set(k, ap[0]); two.push([k, ap[1]]); }   // v159: ต่างคนเพิ่งเพิ่มที่เดียวกันแต่เป็นคนละรายการ
    else if (x && y) { const m = stSameP(x, y) ? (x.sy ? x : y) : stMergeObj(x, y, z, localWins, [], hit); if (o && o.point && m !== x && m !== y && o.point(m, x, y, z) === false) return; out.set(k, m); }
    else { const one = x || y; if (!z || !(stSameP(one, z) || stAutoOnly(one, z))) out.set(k, z && o && o.left ? o.left(one, z) : one); }   // เพิ่มใหม่ หรืออีกฝั่งลบแต่ฝั่งนี้แก้ไว้ = เก็บ · อีกฝั่งลบและฝั่งนี้ไม่ได้แตะ = ลบตาม
  });
  /* ลำดับ: ใครสลับลำดับใช้ของคนนั้น (สลับทั้งคู่ = คนที่แก้ทีหลัง) ของที่มีอีกฝั่งเดียวแทรกต่อจากตัวที่มันอยู่หลังเดิม */
  const both = [...B.keys()].filter(k => L.has(k) && R.has(k)), seq = m => [...m.keys()].filter(k => both.includes(k)).join("\n"), s0 = both.join("\n"), lm = seq(L) !== s0, rm = seq(R) !== s0;
  const useL = lm && rm ? localWins : lm, X = [...(useL ? L : R).keys()], Y = [...(useL ? R : L).keys()], ids = X.filter(k => out.has(k));
  Y.forEach((k, i) => { if (!out.has(k) || ids.includes(k)) return; let at = -1; for (let j = i - 1; j >= 0 && at < 0; j--) at = ids.indexOf(Y[j]); at++;
    const tm = x => (out.get(ids[x]) || {}).at || "", my = out.get(k).at || ""; if (my) { while (at > 0 && tm(at - 1) > my) at--; while (at < ids.length && tm(at) && tm(at) < my) at++; }   // v157: มีเวลานัดทั้งคู่ = เรียงตามเวลา
    ids.splice(at, 0, k); });
  two.forEach(([k, y]) => { let at = ids.indexOf(k); if ((y.at || "") > (out.get(k).at || "")) at++; out.set(k + "+", y); ids.splice(at, 0, k + "+"); });
  return ids.map(k => out.get(k));
}
/* เครื่องหมาย "ไปแล้ว" (วัน|ชื่อ) ตามที่ที่ย้ายวันไป · days0 = ก่อนรวม · own = เครื่องหมายเป็นของเครื่องนี้คนเดียว (ทริปร่วม): เครื่องหมายค้างในวันใหม่ของการ์ดที่ลบไปนานแล้ว ไม่นับ */
function stMoveTicks(data, days0, days, own) {
  stMoves({ days: days0 }, { days }, true).forEach(m => [data.done, data.autoSeen].forEach(t => { const a = m.from + "|" + m.b.zh, b = m.to + "|" + m.p.zh; if (!t || a === b) return; if (own && !(days0 || []).some(d => d.id === m.to && (d.points || []).some(p => p && p !== m.b && p.zh === m.p.zh))) delete t[b]; if (t[a] === undefined) return; if (t[b] === undefined) t[b] = t[a]; delete t[a]; }));
}
function stMergeDay(l, r, b, localWins, o) {
  let clash = false; const quiet = (o && o.quiet) || [], hit = k => { if (!quiet.includes(k)) clash = true; }, ho = ["start", "end"].filter(k => stIsHotel(l[k]) && stIsHotel(r[k]) && stHoSame(l[k], r[k])), day = stMergeObj(l, r, b, localWins, ST_DAY_LISTS.concat(ho), hit);
  ho.forEach(k => { day[k] = stSameP(l[k], r[k]) ? l[k] : stMergeObj(l[k], r[k], b && stIsHotel(b[k]) && stHoSame(l[k], b[k]) ? b[k] : null, localWins, [], hit); });   // v165: ที่พักเดียวกัน เครื่องหนึ่งปักหมุด อีกเครื่องแก้เวลาในใบ = ได้ทั้งสองอย่าง
  ST_DAY_LISTS.forEach(k => { if (l[k] || r[k]) day[k] = stMergeList(l[k], r[k], b && b[k], localWins, hit, o); });
  return { day, clash };
}

/* รวมแบบ 3 ทาง (base = ครั้งล่าสุดที่ซิงก์ตรงกัน, loc = ในเครื่อง, rem = บนเซิร์ฟเวอร์)
   - วันที่แก้ฝั่งเดียว: ใช้ฝั่งที่แก้ · แก้ทั้งสองฝั่ง: รวมทีละจุด (stMergeDay) · แก้ช่องเดียวกันชนกันจริง: ฝั่งที่แก้ทีหลัง (localAt เทียบ remoteAt) ชนะ แล้วเก็บวันของฝั่งที่แพ้ไว้ใน conflicts
   - วันที่ถูกลบฝั่งหนึ่งแต่อีกฝั่งแก้ไว้: เก็บวันนั้น (ไม่ลบข้อมูลที่มีคนแก้) · วันที่เพิ่มใหม่ฝั่งไหนก็อยู่ครบ
   - หมวดข้อมูลส่วนตัว: เป็นของเจ้าของ (role:"owner" ใช้ฝั่งในเครื่อง ไม่ใช่ owner ใช้ของเซิร์ฟเวอร์) */
function stRenumber(days, start, label) {   // เลขวันและวันที่มาจากลำดับจริงหลังรวม (สองคนเพิ่ม/ลบวันพร้อมกัน เดิมได้เลขซ้ำ)
  days.forEach((d, i) => { d.no = String(i + 1); Object.assign(d, label(start, i)); if (/^วันที่ \d+$/.test(d.title || "")) d.title = "วันที่ " + d.no; });
  return days;
}
/* v165: ย้ายสถานที่ไปวันอื่น = หายจากวันเดิม + โผล่ในวันใหม่ · อีกเครื่องแก้ใบเดิม (หรือแอปเพิ่งปักหมุดให้) หรือย้ายไปอีกวันพร้อมกัน เดิมเหลือสองใบคนละวัน
   → เหลือใบเดียวในวันที่ย้ายไป พร้อมสิ่งที่อีกฝั่งแก้ · นับเฉพาะที่ที่มีใบเดียวทั้งทริป ไม่รวมตั๋ว/สนามบิน/ที่พัก */
function stMoves(base, side, zh) {   // zh = รวมใบที่อยู่วันเดิมแต่ชื่อที่ใช้ผูกเปลี่ยนไป (แอปเติมชื่อจีน/เปลี่ยนชื่อ)
  const cnt = days => { const m = new Map(); (days || []).forEach(d => (d.points || []).forEach(p => { if (!p || (p.kind || "stop") !== "stop" || p.bkId || p.pk || p.pub) return; const k = stPtKey(p), x = m.get(k); if (x) x.n++; else m.set(k, { n: 1, day: d.id, p }); })); return m; };
  const b = cnt(base.days), s = cnt(side.days), out = new Map(); s.forEach((x, k) => { const y = b.get(k); if (y && y.n === 1 && x.n === 1 && (y.day !== x.day || (zh && y.p.zh !== x.p.zh))) out.set(k, { from: y.day, to: x.day, b: y.p, p: x.p }); }); return out;
}
function stFollow(base, loc, rem, localWins) {   // _mv = ป้ายชั่วคราวของใบที่ย้าย: วันปลายทางมีใบชื่อเดียวกันที่เพิ่งเพิ่ม ต้องไม่รวมเป็นใบเดียว (stMerge เอาออกให้)
  const ml = stMoves(base, loc), mr = stMoves(base, rem); if (!ml.size && !mr.size) return [loc, rem];
  const L = Object.assign({}, loc, { days: stClone(loc.days || []) }), R = Object.assign({}, rem, { days: stClone(rem.days || []) });
  const at = (side, id, k, b) => {   // ชื่อเดียวกันหลายใบ: ใบที่ยังเหมือนฐาน หรือใบที่เปลี่ยนชื่อมา (zhBy) คือใบเดิม
    const d = side.days.find(x => x.id === id), l = d ? (d.points || []).map((p, i) => [i, p]).filter(x => stPtKey(x[1]) === k) : [], x = l.find(y => stSameP(y[1], b)) || l.find(y => y[1].zhBy) || l[0]; return x ? { a: d.points, i: x[0], p: x[1] } : null; };
  const has = (side, id) => side.days.some(d => d.id === id), gone = [];
  new Set([...ml.keys(), ...mr.keys()]).forEach(k => {
    const l = ml.get(k), r = mr.get(k), same = l && r && l.to === r.to;
    const mine = l && (!r || localWins), mv = mine ? l : r, w = at(mine ? L : R, mv.to, k), x = at(mine ? R : L, l && r ? (mine ? r : l).to : mv.from, k, mv.b); if (!w || !x) return;
    w.a[w.i] = stMergeObj(mine ? w.p : x.p, mine ? x.p : w.p, mv.b, localWins, [], () => { }); w.a[w.i]._mv = k;
    if (same) x.a[x.i] = stClone(w.a[w.i]); else if (l && r) x.a.splice(x.i, 1); else { x.a[x.i] = stClone(mv.b); if (!has(mine ? L : R, mv.from)) gone.push([mine ? R : L, mv.from, k]); }   // เท่ากับฐาน = การเอาออกของฝั่งที่ย้ายมีผล
  });
  /* ฝั่งที่ย้ายลบวันเดิมทิ้งด้วย แต่อีกฝั่งแก้วันนั้นไว้ (วันจะกลับมาทั้งวัน): ใบที่ย้ายไปแล้วไม่กลับมาด้วย */
  const kept = new Map(); gone.forEach(([side, id, k]) => { const d = side.days.find(x => x.id === id), b = (base.days || []).find(x => x.id === id), key = (side === L ? "L" : "R") + id; if (!kept.has(key)) kept.set(key, !stSameP(stDayBare(d), stDayBare(b))); if (kept.get(key)) { const x = at(side, id, k, b && (b.points || []).find(p => stPtKey(p) === k)); if (x) x.a.splice(x.i, 1); } });
  return [L, R];
}
/* ---------- v171: รวมสามทางสำหรับหมวดข้อมูลที่แชร์ทั้งหมด ---------- */
const stIsObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const stMergeScalar = (l, r, b, localWins) => stSameP(l, r) ? l : b !== undefined && stSameP(l, b) ? r : b !== undefined && stSameP(r, b) ? l : localWins ? l : r;
function stMergeMap(l, r, b, localWins) {
  const L = stIsObj(l) ? l : {}, R = stIsObj(r) ? r : {}, B = stIsObj(b) ? b : undefined, o = {};
  new Set([...Object.keys(L), ...Object.keys(R)]).forEach(k => {
    if (k === "__proto__" || k === "constructor" || k === "prototype") return;
    const lv = L[k], rv = R[k], bv = B ? B[k] : undefined;
    let v;
    if (stSameP(lv, rv)) v = lv;
    else if (B && stSameP(lv, bv)) v = rv;
    else if (B && stSameP(rv, bv)) v = lv;
    else if (lv === undefined) v = B && stSameP(rv, bv) ? undefined : rv;
    else if (rv === undefined) v = B && stSameP(lv, bv) ? undefined : lv;
    else if (stIsObj(lv) && stIsObj(rv)) v = stMergeMap(lv, rv, bv, localWins);
    else v = localWins ? lv : rv;
    if (v !== undefined) o[k] = stClone(v);
  });
  return o;
}
function stMergeById(l, r, b, localWins, keyFn) {
  const mapOf = a => { const m = new Map(); (Array.isArray(a) ? a : []).forEach(x => { if (!stIsObj(x)) return; const k = keyFn(x); if (k) m.set(k, x); }); return m; };
  const L = mapOf(l), R = mapOf(r), B = mapOf(b), hasB = Array.isArray(b), out = [];
  [...new Set([...L.keys(), ...R.keys()])].sort().forEach(k => {
    const x = L.get(k), y = R.get(k), z = B.get(k);
    if (x && y) out.push(stSameP(x, y) ? stClone(x) : stMergeMap(x, y, z, localWins));
    else { const one = x || y; if (!hasB || !z || !stSameP(one, z)) out.push(stClone(one)); }
  });
  return out;
}
function stMergeArr(l, r, b, localWins) {
  const keyed = a => { const n = {}, m = new Map(); (Array.isArray(a) ? a : []).forEach(x => { const k = stIsObj(x) && x.id != null ? "i" + x.id : "v" + stStable(x); n[k] = (n[k] || 0) + 1; m.set(k + "#" + n[k], x); }); return m; };
  const L = keyed(l), R = keyed(r), B = keyed(b), hasB = Array.isArray(b), out = [];
  [...new Set([...L.keys(), ...R.keys()])].sort().forEach(k => {
    const x = L.get(k), y = R.get(k), z = B.get(k);
    if (x !== undefined && y !== undefined) {
      if (stSameP(x, y)) out.push(stClone(x));
      else if (hasB && stSameP(x, z)) out.push(stClone(y));
      else if (hasB && stSameP(y, z)) out.push(stClone(x));
      else out.push(stClone(stIsObj(x) && stIsObj(y) ? stMergeMap(x, y, z, localWins) : (localWins ? x : y)));
    } else {
      const one = x !== undefined ? x : y;
      if (!hasB || z === undefined || !stSameP(one, z)) out.push(stClone(one));
    }
  });
  return out;
}
function stMerge(base, loc, rem, o) {
  o = o || {}; base = base || { days: [], meta: {} };
  const lat = +o.localAt || 0, rat = +o.remoteAt || 0, localWins = lat >= rat, loc0 = loc, rem0 = rem;
  /* รองรับเซิร์ฟเวอร์รุ่นเก่า (v170, v===0): คืนโรงแรม/เลขไฟลต์/รถจากเครื่องก่อนรวม เพื่อไม่ให้ถูกลบโดยแอปรุ่นเก่า */
  const legacyRemote = !!(rem0 && rem0.v === 0 && ((loc0 && loc0.v === 2) || (base && base.v === 2)));
  if (legacyRemote) {
    const lBy = new Map(((loc0 && loc0.days) || []).map(d => [d.id, d]));
    rem = Object.assign({}, rem0, { days: (rem0.days || []).map(d => stReinjectHotels(lBy.get(d.id), stClone(d), true)) });
    if (base && base.v !== 2) base = Object.assign({}, base, { days: (base.days || []).map(d => stReinjectHotels(lBy.get(d.id), stClone(d), true)) });
  }
  [loc, rem] = stFollow(base, loc, rem, localWins);
  const idx = a => new Map((a || []).map(d => [d.id, d]));
  const B = idx(base.days), L = idx(loc.days), R = idx(rem.days);
  const out = new Map(), conflicts = [];
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const l = L.get(id), r = R.get(id), b = B.get(id); let pick = null;
    if (l && r) {
      if (stSameP(l, r)) pick = stHasSy(l) ? l : r;
      else if (b && stSameP(l, b)) { pick = r; }
      else if (b && stSameP(r, b)) pick = l;
      else { const m = stMergeDay(l, r, b, localWins, o); pick = m.day; if (m.clash) conflicts.push({ id, lost: localWins ? r : l, lostFrom: localWins ? "remote" : "local" }); }
    } else if (l) {
      if (!b || !stSameP(stDayBare(l), stDayBare(b))) pick = l;
    } else {
      if (!b) { pick = r; }
      else if (!stSameP(stDayBare(r), stDayBare(b))) { pick = r; }
    }
    if (pick) out.set(id, pick);
  }
  const orderOf = a => (a || []).map(d => d.id), ordB = orderOf(base.days), ordL = orderOf(loc.days), ordR = orderOf(rem.days);
  const prefer = stSame(ordL, ordB) ? ordR : ordL;
  const ids = prefer.filter(id => out.has(id));
  [ordL, ordR].forEach(o2 => o2.forEach((id, i) => { if (!out.has(id) || ids.includes(id)) return; let at = -1; for (let j = i - 1; j >= 0 && at < 0; j--) at = ids.indexOf(o2[j]); if (!B.has(id)) while (at + 1 < ids.length && !B.has(ids[at + 1])) at++; ids.splice(at + 1, 0, id); }));
  const meta = {}, bm = base.meta || {}, lm = loc.meta || {}, rm = rem.meta || {};
  ST_META.forEach(k => {
    let v;
    if (stSame(lm[k], rm[k])) v = lm[k]; else if (stSame(lm[k], bm[k])) { v = rm[k]; } else if (stSame(rm[k], bm[k])) v = lm[k]; else { v = localWins ? lm[k] : rm[k]; }
    if (v !== undefined) meta[k] = stClone(v);
  });
  const merged = { meta, days: ids.map(id => stClone(out.get(id))) };
  [merged.days, conflicts.map(c => c.lost)].forEach(l => l.forEach(d => (d.points || []).forEach(p => { if (p) delete p._mv; })));
  [[L, R], [R, L]].forEach(([mineD, other]) => mineD.forEach((d, id) => {
    if (out.has(id) || other.has(id)) return; const b = B.get(id), bs = new Map(((b && b.points) || []).map(p => [stPtKey(p), p]));
    (d.points || []).filter(p => p && p.bkId).forEach(p => {
      const k = stPtKey(p), bp = bs.get(k); if (bp && stSameP(p, bp)) return;
      const day = merged.days.find(x => (x.points || []).some(q => stPtKey(q) === k));
      if (day) { const i = day.points.findIndex(q => stPtKey(q) === k), m = stMergeObj(p, day.points[i], bp, true, [], () => { }); if (!(o.point && o.point(m, p, day.points[i], bp) === false)) day.points[i] = stClone(m); return; }
      const t = bp ? null : merged.days[Math.round((Date.parse(p.bkOn) - Date.parse(meta.start || "")) / 864e5)]; if (t) (t.points = t.points || []).push(stClone(p));
    });
  }));
  if (o.label && /^\d{4}-\d\d-\d\d$/.test(meta.start || "")) stRenumber(merged.days, meta.start, o.label);
  const hasV2 = !!((loc0 && (loc0.v === 2 || loc0.share)) || (rem0 && (rem0.v === 2 || rem0.share)) || (base && base.v === 2));
  const remSh = rem0 && rem0.share ? rem0.share : ((base && base.v === 2 && base.share) || (loc0 && loc0.v === 2 && loc0.share) || null);
  const effShare = o.role === "owner" ? stShareOf(loc0 && loc0.share) : stShareOf(remSh);
  if (hasV2) { merged.v = 2; merged.share = effShare; }
  ST_CATS.forEach(c => {
    if (hasV2 && !effShare[c]) return;
    ST_CAT_FIELDS[c].forEach(f => {
      const lv = loc0 ? loc0[f] : undefined, rv = rem0 ? rem0[f] : undefined, bv = base ? base[f] : undefined;
      if (o.role === "viewer") { if (rv !== undefined) merged[f] = stClone(rv); return; }
      if (lv === undefined && rv === undefined) return;
      if (lv === undefined) { if (bv === undefined || !stSameP(rv, bv)) merged[f] = stClone(rv); return; }
      if (rv === undefined) { if (legacyRemote || bv === undefined || !stSameP(lv, bv)) merged[f] = stClone(lv); return; }
      if (f === "rsv") merged.rsv = stRsvClean(stMergeById(lv, rv, bv, localWins, x => x.id));
      else if (f === "flights") merged.flights = stMergeById(lv, rv, bv, localWins, x => x.id ? "id:" + x.id : [x.no, x.date, x.from, x.to, x.dep].join("|"));
      else if (f === "ins") {
        let mi;
        if (stSameP(lv, rv)) mi = stClone(lv);
        else if (bv !== undefined && stSameP(lv, bv)) mi = stClone(rv);
        else if (bv !== undefined && stSameP(rv, bv)) mi = stClone(lv);
        else if (lv === null && rv && (bv === undefined || bv === null)) mi = stClone(rv);
        else if (rv === null && lv && (bv === undefined || bv === null)) mi = stClone(lv);
        else if (lv === null || rv === null) mi = localWins ? stClone(lv) : stClone(rv);
        else mi = stInsClean(stMergeMap(lv, rv, bv, localWins));
        if (mi && mi.photoTrim && !mi.photo) {
          const ph = (lv && lv.photo) || (rv && rv.photo);
          if (ph) { mi.photo = ph; delete mi.photoTrim; }
        }
        if (mi && mi.photo && mi.photoTrim) delete mi.photoTrim;
        merged.ins = mi;
      } else if (f === "emg") merged.emg = stMergeScalar(lv, rv, bv, localWins);
      else if (stSameP(lv, rv)) merged[f] = stClone(lv);
      else if (bv !== undefined && stSameP(lv, bv)) merged[f] = stClone(rv);
      else if (bv !== undefined && stSameP(rv, bv)) merged[f] = stClone(lv);
      else if (f === "notes" || f === "checks" || f === "checksJp") merged[f] = stMergeMap(lv, rv, bv, localWins);
      else merged[f] = stMergeArr(lv, rv, bv, localWins);
    });
  });
  const lc = stCrewClean(loc.crew), rc = stCrewClean(rem.crew), bc = stCrewClean(base.crew), cr = {};
  new Set([...Object.keys(rc), ...Object.keys(lc)]).forEach(k => {
    const v = o.uid && k === o.uid && o.role !== "viewer" ? lc[k] : stSame(lc[k], bc[k]) ? rc[k] : stSame(rc[k], bc[k]) ? lc[k] : rc[k];
    if (v) cr[k] = stClone(v);
  });
  if (Object.keys(cr).length) merged.crew = cr;
  stTrimPayload(merged);
  const needPush = o.role !== "viewer" && !stSameP(merged, rem0);
  return { merged, conflicts, needPush, changedLocal: !stSameP(merged, loc0) };
}

/* ลิงก์เชิญ: รหัสสุ่ม 20 ตัวอักษร (ไม่มี 0/O/1/I สับสน) · randomBytes ส่งเข้ามาเพื่อให้ทดสอบได้ */
const ST_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function stNewCode(bytes) { let s = ""; for (let i = 0; i < 20; i++) s += ST_ALPHABET[bytes[i] % ST_ALPHABET.length]; return s; }
const stCodeOK = c => typeof c === "string" && /^[A-Z2-9]{20}$/.test(c) && !/[OI01]/.test(c);
function stCodeFromHash(h) { const m = /^#?join=([A-Za-z0-9]{20})$/.exec(String(h || "")); return m && stCodeOK(m[1].toUpperCase()) ? m[1].toUpperCase() : ""; }
