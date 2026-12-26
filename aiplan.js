/* ตัวจัดแผนของ AI Wanla (คำนวณในเครื่อง ไม่ส่งข้อมูลออก ไม่เสียค่า API)
   อ่าน "เที่ยวบิน + ที่พักแต่ละคืน" แล้วคำนวณช่วงเวลาเที่ยวจริงของแต่ละวัน จากนั้นแบ่งที่เที่ยวข้ามวันตามเมืองของที่พักคืนนั้น
   ระยะทาง และเวลาว่าง แล้วเรียงลำดับในแต่ละวัน ส่วนบนเป็นฟังก์ชันล้วน (ไม่แตะ S/DOM) ใช้ตรวจใน scripts/check-ai-plan.mjs
   ส่วนล่าง (aiBuildInput) อ่านข้อมูลทริปจริงของแอป
   ข้อห้าม: ไม่เดาพิกัด ไม่เดาเวลาเปิด-ปิด ไม่เดาเวลารถ/ราคา — ตัวเลขที่เป็นค่าประมาณบอกว่า "ประมาณ" เสมอ ที่ไม่มีข้อมูลบอก "ยังไม่มีข้อมูลยืนยัน" */
const AIPLAN = (function () {
  const NEAR_KM = 45, AIR_LEAD = 120, AIR_TRAVEL = 60, HOP = 20, MOVE_KM = 25, DAY_END = 1320, MIN_WIN = 60;
  const STAY = { see: 90, eat: 60, cafe: 45, shop: 60 };
  const PACE = { slow: { max: 3, use: 0.75 }, normal: { max: 5, use: 0.9 }, fast: { max: 7, use: 1 } };
  const NA = "ยังไม่มีข้อมูลยืนยัน";
  const hhmm = n => { n = Math.round(n); return String(Math.floor(n / 60) % 24).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0"); };
  /* เวลาที่อาจเลยเที่ยงคืน: hhmm ตัดวนรอบ 24 ชม. จึงใช้ clock เมื่อต้องบอกเวลา "จบ" (ไม่ให้ 25:15 กลายเป็น 01:15 เฉยๆ) */
  const clock = n => Math.round(n) >= 1440 ? hhmm(n) + " (หลังเที่ยงคืน)" : hhmm(n);
  const dur = m => m >= 60 ? "ราว " + (Math.round(m / 6) / 10) + " ชม." : "ราว " + Math.round(m) + " นาที";
  const km = (a, b) => {
    const R = 6371, t = Math.PI / 180, dLat = (b[1] - a[1]) * t, dLng = (b[0] - a[0]) * t;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const stayOf = p => p.stay != null && p.stay !== "" && +p.stay > 0 ? +p.stay : STAY[p.tag] || 60;
  /* เวลาเดินทางในเมือง (ประมาณจากระยะตรง) */
  const tMove = (a, b, walk) => { const k = km(a, b); if (k > NEAR_KM) return tFar(k); return k < walk ? k * 1.3 / 4.5 * 60 : k * 1.3 / 22 * 60 + 8; };
  /* เดินทางระหว่างเมือง (ประมาณจากระยะตรง ไม่ใช่เวลารถจริง) ปัดขึ้นทีละ 15 นาที */
  const tFar = k => Math.ceil((k * 1.4 / 50 * 60 + 15) / 15) * 15;
  const near = (a, b) => !a || !b ? true : km(a, b) <= NEAR_KM;

  /* ช่วงเวลาที่ใช้เที่ยวได้ของแต่ละวัน = [เริ่ม..22:00] ลบช่วงที่ติดเที่ยวบิน */
  function dayWindows(days, flights) {
    const blocks = days.map(() => []), why = days.map(() => []);
    const idx = iso => days.findIndex(d => d.iso === iso);
    (flights || []).forEach(f => {
      /* INVARIANT: เที่ยวบินที่มีวันแต่ไม่มีเวลา = ไม่รู้เวลา → กันทั้งวันบิน (ไม่จัดที่เที่ยว) พร้อมเตือน ไม่เดาเวลา */
      if (f.dep == null && f.arr == null) {
        const u = idx(f.iso); if (u < 0) return;
        blocks[u].push([0, 1440, f]); why[u].push(`ยังไม่มีเวลาบิน (${NA}) จึงไม่จัดที่เที่ยวในวันบิน`); return;
      }
      const a = idx(f.iso), b = f.arrIso ? idx(f.arrIso) : a, buf = f.intl && f.toIn && !f.fromIn ? 90 : 45;
      const dep = f.fromIn && f.dep != null ? f.dep - (AIR_LEAD + AIR_TRAVEL) : 0, arr = f.toIn && f.arr != null ? f.arr + buf : 1440;
      const noteDep = f.fromIn ? (f.dep != null ? `ต้องถึงสนามบินก่อนบิน ${hhmm(f.dep)} ราว ${AIR_LEAD / 60} ชม. + เดินทางไปสนามบิน ~${AIR_TRAVEL} นาที (ประมาณ)` : `ยังไม่มีเวลาบินออก (${NA}) จึงไม่จัดที่เที่ยวในวันบิน`) : "";
      const noteArr = f.toIn ? (f.arr != null ? `ถึงที่หมาย ${hhmm(f.arr)} + ผ่านตม./เดินทางเข้าเมือง ~${buf} นาที (ประมาณ)` : `ยังไม่มีเวลาถึง (${NA}) จึงไม่จัดที่เที่ยวต่อจากเที่ยวบินนี้`) : "";
      if (a >= 0 && (b < 0 || a === b)) { blocks[a].push([dep, a === b ? arr : 1440, f]); why[a].push(noteArr, noteDep); }
      else {
        if (a >= 0) { blocks[a].push([dep, 1440, f]); why[a].push(noteDep); }
        if (b >= 0) { blocks[b].push([0, arr, f]); why[b].push(noteArr); }
      }
      if (a >= 0 && !f.fromIn && a !== b) { /* ออกจากต่างประเทศ: วันบินไม่เที่ยวในทริป (บล็อกทั้งวันไว้แล้ว) */ }
    });
    return days.map((d, i) => {
      const s0 = d.start != null ? d.start : 540, e0 = DAY_END;
      let free = [[s0, e0]];
      blocks[i].forEach(([bs, be]) => {
        const nf = [];
        free.forEach(([fs, fe]) => { if (be <= fs || bs >= fe) nf.push([fs, fe]); else { if (bs > fs) nf.push([fs, bs, "pre"]); if (be < fe) nf.push([be, fe, "post"]); } });
        free = nf;
      });
      free = free.filter(x => x[1] - x[0] >= MIN_WIN).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]));
      const note = why[i].filter(Boolean);
      if (!free.length) return { s: null, e: null, kind: null, note };
      const f = free[0]; return { s: f[0], e: f[1], kind: f[2] || (blocks[i].length ? "mid" : "day"), note };
    });
  }

  /* จุดอ้างอิง (ที่พัก) ของแต่ละวัน และเวลาเดินทางย้ายเมืองช่วงเช้า */
  function dayLocs(days, stays, wins, hint) {
    return days.map((d, i) => {
      const w = wins[i]; if (w.s == null) return { c: null, move: 0, tips: [], known: false };
      const M = i > 0 ? stays[i - 1] : null, N = i < days.length - 1 ? stays[i] : null, tips = [];
      let at = w.kind === "pre" ? M : (N || M), move = 0, known = !!at;
      if (w.kind === "post") at = N || M;
      if (at && M && N && w.kind !== "pre" && w.kind !== "post" && M.name !== N.name) {
        if (M.ll && N.ll) {
          const k = km(M.ll, N.ll);
          if (k > MOVE_KM) {
            const h = hint ? hint(N.ll) || hint(M.ll) : null;
            move = h && h.min ? h.min : tFar(k);
            tips.push(`ย้ายที่พักไป ${N.name} (ห่าง ~${Math.round(k)} กม. ระยะตรง) เดินทางราว ${dur(move).replace("ราว ", "")} ${h && h.min ? "ตามข้อมูลของแอป: " + h.txt : "ค่าประมาณจากระยะทาง ไม่ใช่เวลารถจริง"} · เวลารถ/ราคาตั๋ว: ${NA}`);
          }
        } else tips.push(`ย้ายที่พักไป ${N.name} แต่ไม่ทราบพิกัดที่พัก จึงไม่ได้คิดเวลาเดินทาง (${NA})`);
      }
      if (at && at.approx) tips.push(`ตำแหน่ง${at.name ? "ที่พัก " + at.name : "ที่พัก"} ประมาณจาก${at.approx} ไม่ใช่พิกัดจริง`);
      return { c: at && at.ll ? at.ll : null, move, tips, known, at };
    });
  }

  /* INVARIANT (check-ai-plan.mjs ตรวจทุกข้อ): ไม่เดาเวลา/พิกัด/ราคา · วันถึงดึก/บินเช้า/ไม่รู้เวลาบิน ไม่มีจุด · ทุกวันไม่เกินเพดานจังหวะ (PACE.max) และเวลา (cap)
     · จุดที่ไม่มีวันรับได้ไปอยู่ unplaced (ไม่ยัดเกิน ไม่หาย ไม่ซ้ำ: จัดแล้ว + unplaced = ทั้งหมด) · ไม่มีที่พัก/ที่พักไม่รู้พิกัด = เตือน ไม่เดา */
  function plan(inp) {
    if (!PACE[inp.pace]) throw new Error("plan: จังหวะไม่ถูกต้อง " + inp.pace);
    const days = inp.days, n = days.length, pace = PACE[inp.pace], walk = inp.walkKm || 1.2, mealW = inp.mealW || 0.6;
    const stays = inp.stays || [], wins = dayWindows(days, inp.flights), locs = dayLocs(days, stays, wins, inp.hint);
    const cap = days.map((d, i) => wins[i].s == null ? 0 : Math.max(0, (wins[i].e - wins[i].s - locs[i].move) * pace.use));
    const start = days.map((d, i) => wins[i].s == null ? null : wins[i].s + locs[i].move);
    const all = []; days.forEach((d, di) => d.sights.forEach(s => all.push(Object.assign({ di }, s))));
    all.sort((a, b) => a.di - b.di || a.pi - b.pi);
    const load = days.map(() => 0), cnt = days.map(() => 0), place = {}; let moves = []; const unplaced = [];
    const unplace = (x, why) => { delete place[x.id]; moves = moves.filter(m => m.id !== x.id); unplaced.push({ id: x.id, from: x.di, why }); };
    /* ไม่ทราบพิกัดที่พักของวันนั้น: ใช้จุดที่วางไว้แล้วในวันนั้นเป็นหลัก (ไม่ใส่จุดต่างเมืองรวมวันเดียวกัน) */
    const placedNear = (x, d) => all.every(y => place[y.id] !== d || !y.ll || id0(y) === id0(x) || near(y.ll, x.ll));
    const id0 = y => y.id;
    const eligible = (x, d, far) => cap[d] > 0 && (x.ll ? (far || (locs[d].c ? near(locs[d].c, x.ll) : placedNear(x, d))) : true);
    const costOf = (x, d, far) => stayOf(x) + HOP + (far && x.ll && locs[d].c ? 2 * tFar(km(locs[d].c, x.ll)) : 0);
    const fits = (x, d, far) => cnt[d] < pace.max && load[d] + costOf(x, d, far) <= cap[d];
    const put = (x, d, far) => { place[x.id] = d; load[d] += costOf(x, d, far); cnt[d]++; };
    const anyNear = x => days.some((_, d) => eligible(x, d, false) && locs[d].c);
    const reasonOff = (x, d) => {
      if (cap[d] <= 0) return "วันนั้นไม่มีเวลาเที่ยว" + (wins[d].note.length ? " (" + wins[d].note[0] + ")" : "");
      if (x.ll && !near(locs[d].c, x.ll)) return "ที่นี่ไม่ใช่เมืองที่พักคืนวันนั้น";
      return "วันนั้นเวลาไม่พอ";
    };
    all.filter(x => x.pin).forEach(x => put(x, x.di, false));   // จองไว้แล้ว: วันนี้เท่านั้น แม้เวลาไม่พอ (ผู้ใช้จ่ายเงินไปแล้ว)
    all.forEach(x => {
      if (x.pin) return;
      const far = x.ll && !anyNear(x);
      if (eligible(x, x.di, far) && fits(x, x.di, far)) return put(x, x.di, far);
      const order = days.map((_, d) => d).filter(d => d !== x.di && eligible(x, d, far)).sort((a, b) => Math.abs(a - x.di) - Math.abs(b - x.di) || load[a] - load[b]);
      const d = order.find(k => fits(x, k, far));
      if (d != null) { put(x, d, far); moves.push({ id: x.id, from: x.di, to: d, why: reasonOff(x, x.di), far }); return; }
      /* INVARIANT: ไม่มีวันไหนรับได้ตามเพดานจังหวะ/เวลา → ไม่ยัดเกินเพดาน เก็บเป็น "จุดที่ยังไม่มีวันลง" (ไม่หาย ไม่ซ้ำ) */
      unplace(x, "ไม่มีวันไหนมีเวลา/จังหวะเหลือพอ (" + reasonOff(x, x.di) + ")");
    });

    /* เรียงลำดับในแต่ละวัน (ใกล้สุด + สลับ 2-opt + มื้ออาหารตรงเวลา + ไม่เลยเวลานัด + จบก่อนสิ้นสุดช่วงเวลา) */
    const orderDay = d => {
      const its = all.filter(x => place[x.id] === d), geo = its.filter(x => x.ll), loose = its.filter(x => !x.ll);
      const st = locs[d].c, t0 = start[d] != null ? start[d] : 540, endLim = wins[d].e != null ? wins[d].e : DAY_END;
      const en = wins[d].kind === "pre" ? null : locs[d].c;
      const sim = ord => {
        let t = t0, pos = st, pen = 0, tr = 0;
        ord.forEach(x => {
          if (pos) { const m = tMove(pos, x.ll, walk); t += m; tr += m; }
          if (x.at != null) { if (t < x.at) t = x.at; else pen += (t - x.at) * 3; }
          if (x.tag === "eat") pen += Math.max(0, Math.min(Math.abs(t - 750), Math.abs(t - 1110)) - 45) * mealW;
          t += stayOf(x); pos = x.ll;
        });
        if (en && pos) tr += tMove(pos, en, walk);
        if (t > endLim) pen += (t - endLim) * 2;
        return { cost: tr + pen, tr, end: t };
      };
      let ord = [], rest = geo.slice(), pos = st || (rest[0] && rest[0].ll);
      while (rest.length) { let bi = 0, bd = Infinity; rest.forEach((x, i) => { const k = km(pos, x.ll); if (k < bd) { bd = k; bi = i; } }); const x = rest.splice(bi, 1)[0]; ord.push(x); pos = x.ll; }
      let best = sim(ord), improved = true, guard = 0;
      while (improved && guard++ < 60) {
        improved = false;
        for (let i = 0; i < ord.length; i++) for (let j = 0; j < ord.length; j++) {
          if (i === j) continue; const o = ord.slice(), x = o.splice(i, 1)[0]; o.splice(j, 0, x);
          const s = sim(o); if (s.cost < best.cost - 0.5) { ord = o; best = s; improved = true; }
        }
        for (let i = 0; i < ord.length - 1; i++) for (let j = i + 1; j < ord.length; j++) {
          const o = ord.slice(0, i).concat(ord.slice(i, j + 1).reverse(), ord.slice(j + 1));
          const s = sim(o); if (s.cost < best.cost - 0.5) { ord = o; best = s; improved = true; }
        }
      }
      return { ord, loose, best, st, t0, endLim };
    };
    /* ถ้าเรียงแล้วจบเลยช่วงเวลา: ย้ายจุดท้ายไปวันอื่นที่ยังมีที่ (ครั้งเดียวต่อจุด) */
    const shed = new Set(); let res = days.map((_, d) => orderDay(d));
    for (let g = 0; g < 200; g++) {
      const d = res.findIndex((r, i) => cap[i] > 0 && r.best.end > r.endLim + 1 && r.ord.some(y => !y.pin));
      if (d < 0) break;
      const cand = res[d].ord.filter(y => !y.pin).reverse(), x = cand.find(y => !shed.has(y.id)) || cand[0], first = !shed.has(x.id); shed.add(x.id);
      const far = x.ll && !anyNear(x), alt = !first ? null : days.map((_, k) => k).filter(k => k !== d && eligible(x, k, far) && fits(x, k, far)).sort((a, b) => Math.abs(a - d) - Math.abs(b - d) || load[a] - load[b])[0];
      load[d] -= costOf(x, d, far); cnt[d]--;
      if (alt == null) { unplace(x, `วัน ${d + 1} เรียงแล้วจบเกิน ${hhmm(res[d].endLim)} และไม่มีวันอื่นรับได้`); res[d] = orderDay(d); continue; }
      place[x.id] = alt; load[alt] += costOf(x, alt, far); cnt[alt]++;
      const mv = moves.find(m => m.id === x.id); if (mv) { mv.to = alt; if (alt === x.di) moves = moves.filter(m => m !== mv); } else moves.push({ id: x.id, from: x.di, to: alt, why: `วัน ${d + 1} เรียงแล้วจบเกิน ${hhmm(res[d].endLim)}`, far });
      res[d] = orderDay(d); res[alt] = orderDay(alt);
    }
    /* ผลลัพธ์ + เหตุผล + เคล็ดลับของแต่ละวัน */
    const out = days.map((d, di) => {
      const r = res[di], tips = [], items = [];
      let t = r.t0, p0 = r.st, first = true;
      const fin = r.ord.slice(); r.loose.filter(x => x.at == null).sort((a, b) => a.pi - b.pi).forEach(x => fin.splice(Math.min(x.pi, fin.length), 0, x));
      /* มีเวลานัดแต่ไม่มีพิกัด: แทรกตามเวลา ไม่ใช่ตามลำดับเดิม */
      r.loose.filter(x => x.at != null).sort((a, b) => a.at - b.at || a.pi - b.pi).forEach(x => {
        let u = r.t0, q = r.st, k = fin.length;
        for (let i = 0; i < fin.length; i++) { const y = fin[i]; if (y.ll && q) u += tMove(q, y.ll, walk); if (y.at != null) u = y.at; if (u > x.at) { k = i; break; } u += stayOf(y); if (y.ll) q = y.ll; }
        fin.splice(k, 0, x);
      });
      fin.forEach(x => {
        const mv = moves.find(m => m.id === x.id); const why = [];
        if (x.ll) {
          if (p0) { const k = km(p0, x.ll), m = tMove(p0, x.ll, walk); t += m; why.push((k < walk ? "🚶 เดิน" : "🚕 นั่งรถ") + " ~" + Math.max(1, Math.round(m)) + " นาทีจาก" + (first && r.st && locs[di].known ? "ที่พัก" : "จุดก่อนหน้า")); }
          if (x.at != null) { if (t < x.at) t = x.at; why.push("นัด " + hhmm(x.at)); }
          if (x.tag === "eat") { if (Math.abs(t - 750) <= 75) why.push("ช่วงมื้อกลางวัน"); else if (Math.abs(t - 1110) <= 75) why.push("ช่วงมื้อเย็น"); }
          t += stayOf(x); p0 = x.ll; first = false;
        } else { why.push("ไม่มีพิกัด (" + NA + ")"); if (x.at != null) { why.push("นัด " + hhmm(x.at)); t = Math.max(t, x.at + stayOf(x)); } }
        if (mv && mv.to === di) why.unshift(`ย้ายจาก DAY ${mv.from + 1}: ${mv.why}`);
        items.push({ id: x.id, stay: null, why: why.join(" · "), moved: mv && mv.to === di ? mv.from : null, end: x.ll ? Math.round(t) : null });
      });
      const w = wins[di];
      if (w.s == null) tips.push("วันนี้ไม่มีเวลาเที่ยว" + (w.note.length ? ": " + w.note.join(" · ") : ""));
      else {
        if (w.note.length) tips.push(`ช่วงเที่ยววันนี้ ${hhmm(w.s)}–${hhmm(w.e)}: ${w.note.join(" · ")}`);
        locs[di].tips.forEach(x => tips.push(x));
        /* INVARIANT: เตือน "แผนแน่น จบราว" เฉพาะวันที่มีจุดเที่ยวจริง · วันย้ายเมือง/วันไม่มีจุด best.end = เวลาเริ่ม+เวลาเดินทาง ไม่ใช่เวลาจบแผน */
        if (r.ord.length && r.best.end > r.endLim + 1) tips.push(`แผนแน่น จบราว ${clock(r.best.end)} เลยเวลาที่มี (${hhmm(r.endLim)})`);
      }
      const un = unplaced.filter(u => u.from === di);
      /* INVARIANT: จุดค้าง (ยังไม่มีวันลง) ไม่ใช่แผนของวันนั้น · ถ้าวันนั้นไม่มีเวลาเที่ยว (ถึงดึก/บินเช้า/ไม่รู้เวลาบิน) บอกแยกชัดว่าแค่ "ค้างไว้" ไม่ได้มาเที่ยววันนั้น */
      if (un.length) tips.push(w.s == null ? `${un.length} จุดค้างอยู่ที่วันนี้ แต่วันนี้ไม่มีเวลาเที่ยว ไม่ได้อยู่ในแผน (ยังไม่มีวันลง): ${un[0].why} · ย้ายไปวันอื่นเองหรือเพิ่มวัน แล้วจัดใหม่` : `${un.length} จุดยังไม่มีวันลง (คงไว้ที่วันนี้ ไม่นับเป็นแผนที่จัดแล้ว): ${un[0].why} · เลือกจังหวะเร็วขึ้นหรือเพิ่มวัน แล้วจัดใหม่`);
      if (di < n - 1 && !stays[di]) tips.push(`คืนนี้ยังไม่มีข้อมูลที่พัก (${NA}) แอปไม่เดาที่พักให้`);
      if (r.loose.length) tips.push(`${r.loose.length} จุดยังไม่มีพิกัด (${NA}) แอปไม่เดาตำแหน่งให้`);
      return { day: di, items, tips, blocked: w.s == null, kept: un.map(u => u.id), win: w.s == null ? null : { s: w.s, e: w.e, kind: w.kind }, end: r.ord.length ? Math.round(r.best.end) : null, tr: r.best.tr };
    });
    const notes = []; if (inp.skippedFlights > 0) notes.push(`มีเที่ยวบิน ${inp.skippedFlights} เที่ยวไม่มีวันที่/ต้นทาง/ปลายทาง จึงไม่ได้คิดเวลา (${NA})`);
    return { days: out, moves, unplaced, notes, wins, locs, cap, load, cnt, max: pace.max };
  }
  /* ===== เติมทริปให้เอง (เลือกที่เที่ยว/ร้านจากข้อมูลในแอปลงวันที่ยังว่าง แล้วให้ plan() จัดเวลา/เส้นทางต่อ) =====
     inp = { days, stays, flights, pace, hint, pool, styles, fillDays:[bool], dayCity:[city|null], used:[ชื่อที่มีในทริปแล้ว], mealW }
     pool = [{ key, city, tag, sub, ll:[lng,lat] (พิกัดจริงที่แปลงแล้ว), name, zh, day(กม.ถ้าเป็นทริปนอกเมือง), th, tr, photo, ps, hr, hidden, status }]
     INVARIANT (check-ai-plan.mjs ตรวจทุกข้อ, ข้อ 13-14): ไม่เลือกจุดที่ไม่มีพิกัดจริง/ซ่อนอยู่/ปิด · ไม่ซ้ำกันเองและไม่ซ้ำของที่มีอยู่ ·
     ไม่เกินเพดานจังหวะของวัน (รวมจุดที่มีอยู่) และเวลาที่ใช้ได้ · เมืองตรงกับวันนั้นเสมอ (ไม่รู้เมือง = ไม่เติม) และถ้ารู้พิกัดที่พักต้องห่างไม่เกิน NEAR_KM (ทริปวันเที่ยวไกลไม่เกิน DAYTRIP_KM มีป้ายระยะ) · วันที่ไม่มีเวลาเที่ยว/ไม่ได้เลือก ไม่ถูกเติม
     · ข้อมูลไม่ครบ (ไม่มีเวลาเปิด-ปิด) เลือกหลังจุดที่ครบเสมอเมื่อคะแนนอื่นเท่ากัน และบอกว่า "ยังไม่มีข้อมูลยืนยัน" */
  /* ระยะจากที่พัก: จุดปกติ ≤ NEAR_KM (45 กม.) และต้องเป็นเมืองเดียวกับวันนั้น · 'ทริปวันเที่ยวไกล' (day>0 + เลือกสไตล์ทริปนอกเมือง) ได้ NEAR_KM < ระยะ ≤ DAYTRIP_KM (150 กม.) มีป้ายบอกระยะในเหตุผลของจุดนั้นเสมอ */
  const FILL_N = { slow: 3, normal: 4, fast: 6 }, DAYTRIP_KM = 150;
  const STYLE_OF = {
    food: c => c.tag === "eat", cafe: c => c.tag === "cafe", photo: c => !!(c.photo || c.ps) || c.sub === "viewpoint",
    nature: c => c.sub === "park" || c.sub === "mountain", culture: c => ["historic", "temple", "museum", "old_town", "old_quarter"].includes(c.sub),
    shop: c => c.tag === "shop" || ["mall", "market", "food_street"].includes(c.sub), daytrip: c => c.day > 0, thai: c => !!c.th
  };
  const STYLE_LABEL = { food: "กิน", cafe: "คาเฟ่", photo: "ถ่ายรูป", nature: "ธรรมชาติ", culture: "วัฒนธรรม", shop: "ช้อป", daytrip: "ทริปนอกเมือง", thai: "ฮิตในหมู่คนไทย" };
  const normName = s => String(s || "").toLowerCase().replace(/[\s·・\-_,.，。]/g, "").replace(/[(（][^)）]*[)）]/g, "");
  const llOk = ll => Array.isArray(ll) && ll.length === 2 && isFinite(ll[0]) && isFinite(ll[1]) && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 90 && !(ll[0] === 0 && ll[1] === 0);
  function fill(inp) {
    if (!PACE[inp.pace] || !FILL_N[inp.pace]) throw new Error("fill: จังหวะไม่ถูกต้อง " + inp.pace);
    if (!Array.isArray(inp.days)) throw new Error("fill: ไม่มีข้อมูลวัน (days)");
    if (!Array.isArray(inp.styles) || !inp.styles.length) throw new Error("fill: ต้องเลือกสไตล์อย่างน้อย 1 อย่าง");
    inp.styles.forEach(s => { if (!STYLE_OF[s]) throw new Error("fill: สไตล์ไม่ถูกต้อง " + s); });
    ["fillDays", "dayCity"].forEach(k => { if (!Array.isArray(inp[k]) || inp[k].length !== inp.days.length) throw new Error("fill: " + k + " ต้องมีครบทุกวัน"); });
    if (!Array.isArray(inp.pool)) throw new Error("fill: ไม่มีพูลที่เที่ยว (pool)");
    const days = inp.days, n = days.length, pace = PACE[inp.pace], styles = inp.styles.slice(), mealW = inp.mealW || 0.6;
    const stays = inp.stays || [], wins = dayWindows(days, inp.flights), locs = dayLocs(days, stays, wins, inp.hint);
    const cap = days.map((d, i) => wins[i].s == null ? 0 : Math.max(0, (wins[i].e - wins[i].s - locs[i].move) * pace.use));
    const want0 = Math.min(FILL_N[inp.pace], pace.max);
    const taken = new Set((inp.used || []).map(normName).filter(Boolean)), takenKey = new Set();
    const cnt = days.map(d => d.sights.length), load = days.map(d => d.sights.reduce((a, s) => a + stayOf(s) + HOP, 0));
    const picks = days.map(() => []), skipped = [], notes = [];
    const pool = inp.pool.filter(c => c && c.key != null && llOk(c.ll) && !c.hidden && !(c.status && c.status !== "open") && (c.name || c.zh));
    const cost = (c, anchor) => stayOf(c) + HOP + (anchor && !near(anchor, c.ll) ? 2 * tFar(km(anchor, c.ll)) : 0);
    const complete = c => (c.hr ? 1 : 0);
    const sc = (c, last, eatN) => {
      let s = c.tag === "see" ? 2 : c.tag === "eat" ? 1.6 : c.tag === "cafe" ? 1.2 : 1;
      styles.forEach(st => { if (STYLE_OF[st](c)) s += 3; });
      s += complete(c) + (c.th ? 0.4 : 0) + (c.tr ? 0.3 : 0);
      if (c.tag === "eat" && eatN === 0) s += 1.5;   // วันหนึ่งควรมีมื้ออาหารอย่างน้อย 1
      if (last && !(c.day > 0)) s -= 0.12 * km(last, c.ll);   // ทริปนอกเมืองไกลอยู่แล้ว ไม่หักระยะ (มีค่าเดินทางไป-กลับในเวลาที่ใช้ได้แล้ว)
      return s;
    };
    const byKeyDay = k0 => { const c = pool.find(x => x.key === k0); return !!(c && c.day > 0); };
    for (let d = 0; d < n; d++) {
      if (!inp.fillDays[d]) { skipped.push({ day: d, why: "ไม่ได้เลือกเติมวันนี้" }); continue; }
      if (cap[d] <= 0) { skipped.push({ day: d, why: "วันนี้ไม่มีเวลาเที่ยว" + (wins[d].note.length ? " (" + wins[d].note[0] + ")" : "") }); continue; }
      const anchor = locs[d].c, city = inp.dayCity[d] || null;
      if (!city) { skipped.push({ day: d, why: `ไม่ทราบที่พัก/เมืองของวันนี้ (${NA}) จึงไม่เดาที่เที่ยวให้` }); continue; }   // INVARIANT: ทุกจุดที่เติมต้องตรงเมืองของวันนั้น (รู้ที่พักแล้วต้องใกล้ด้วย) ไม่รู้เมืองก็ไม่เติม
      const want = Math.max(0, Math.min(want0, pace.max) - cnt[d]); let last = anchor, eatN = 0, cafeN = 0;
      const maxEat = 2, maxCafe = styles.includes("cafe") ? 2 : 1;
      for (let k = 0; k < want; k++) {
        let best = null, bs = -Infinity; const cands = [];
        pool.forEach(c => {
          if (takenKey.has(c.key) || taken.has(normName(c.zh)) || taken.has(normName(c.name))) return;
          const isDay = c.day > 0;
          if (c.city !== city) return;
          if (isDay) { if (!styles.includes("daytrip") || cnt[d] > 0 || !anchor || km(anchor, c.ll) > DAYTRIP_KM || km(anchor, c.ll) <= NEAR_KM) return; }
          else if (anchor && !near(anchor, c.ll)) return;
          if (c.tag === "eat" && eatN >= maxEat) return; if (c.tag === "cafe" && cafeN >= maxCafe) return;
          if (load[d] + cost(c, anchor) > cap[d]) return;   // เพดานจังหวะบังคับที่ want (= เป้า − จุดที่มีอยู่ ≤ pace.max − จุดที่มีอยู่)
          cands.push(c);
        });
        /* INVARIANT: วันที่เติม ≥ 3 จุด ต้องมีมื้ออาหารอย่างน้อย 1 ถ้ามีร้านอาหารที่เข้าเงื่อนไข (ช่องสุดท้ายถูกสำรองให้ร้านอาหาร) */
        const needEat = k === want - 1 && eatN === 0 && want >= 3 && cands.some(c => c.tag === "eat");
        cands.forEach(c => {
          if (needEat && c.tag !== "eat") return;
          const s = sc(c, last, eatN); if (s > bs + 1e-9 || (Math.abs(s - bs) <= 1e-9 && best && String(c.key) < String(best.key))) { bs = s; best = c; }
        });
        if (!best) break;
        takenKey.add(best.key); taken.add(normName(best.zh)); taken.add(normName(best.name)); cnt[d]++; load[d] += cost(best, anchor); last = best.ll;
        if (best.tag === "eat") eatN++; if (best.tag === "cafe") cafeN++;
        const isTrip = best.day > 0;
        const why = styles.filter(st => STYLE_OF[st](best)).map(st => STYLE_LABEL[st]);
        const farTxt = isTrip ? `ทริปวันเที่ยวไกล: ห่างที่พักราว ${Math.ceil(km(anchor, best.ll))} กม. (ไกลกว่าจุดปกติ ใช้เวลาทั้งวัน) · ` : "";
        picks[d].push({ key: best.key, far: isTrip ? Math.ceil(km(anchor, best.ll)) : 0, why: farTxt + (why.length ? "เข้ากับสไตล์: " + why.join(", ") : "เติมให้ตามจังหวะของวัน") + (best.hr ? "" : " · เวลาเปิด-ปิด: " + NA) });
        if (isTrip) break;   // ทริปนอกเมืองใช้เวลาทั้งวัน: วันนั้นไม่เติมอย่างอื่นต่อ
      }
      if (picks[d].length < want && !(picks[d][0] && byKeyDay(picks[d][0].key))) skipped.push({ day: d, why: picks[d].length ? `เติมได้ ${picks[d].length} จากที่ตั้งใจ ${want} จุด (ข้อมูลที่มีพิกัดจริงใกล้ที่พักมีไม่พอ)` : `ไม่พบที่เที่ยวที่มีพิกัดจริงใกล้ที่พักของวันนี้ (${NA})`, partial: true });
    }
    return { picks, skipped, notes, cap, load, cnt, max: pace.max, wins, locs };
  }
  return { plan, fill, dayWindows, km, tFar, hhmm, NA, PACE, STYLE_LABEL, FILL_N, NEAR_KM, DAYTRIP_KM };
})();

/* ===== ส่วนอ่านข้อมูลทริปจริง (ใช้ตอนรันในแอปเท่านั้น) ===== */
function aiStaysOf() {
  const n = S.days.length, isos = S.days.map((_, i) => tripISO(i)), stays = S.days.map(() => null);
  const parse = s => (String(s || "").match(/(\d{2})\/(\d{2})\/(\d{4})/g) || []).map(x => { const m = x.split("/"); return m[2] + "-" + m[1] + "-" + m[0]; });
  const hotels = []; S.days.forEach(d => d.points.concat(d.start ? [d.start] : [], d.end ? [d.end] : []).forEach(p => { if (p.kind === "hotel") hotels.push(p); }));
  const llOf = name => {
    const hp = hotels.find(p => (p.name === name || p.zh === name) && Array.isArray(p.ll)); if (hp) return { ll: hp.ll, approx: "" };
    const found = []; Object.keys(SUGGEST).forEach(c => SUGGEST[c].forEach(s => { if (s.zh && s.zh.length >= 3 && name.indexOf(s.zh) >= 0 && s.w) found.push(s); }));
    found.sort((a, b) => b.zh.length - a.zh.length);
    return found[0] ? { ll: suggestLL(found[0]), approx: "ชื่อที่พัก (ใกล้ " + found[0].zh + ")" } : { ll: null, approx: "" };
  };
  S.days.forEach((d, i) => { const h = d.end; if (i < n - 1 && h && h.kind === "hotel" && h.rsv) stays[i] = { name: h.name, ll: Array.isArray(h.ll) ? h.ll : null, approx: "" }; });   // v143: ที่พักจากหน้าการจองเป็นข้อมูลล่าสุด มาก่อนรายการในกระเป๋า
  (S.bookings || []).forEach(b => {
    if (!b.hk || !/^🏨/.test(b.t || "")) return;
    const dt = parse(b.d); if (dt.length < 2) return;
    const name = String(b.t).replace(/^🏨\s*/, "").split(" · ")[0], pos = llOf(name);
    isos.forEach((iso, i) => { if (i < n - 1 && iso >= dt[0] && iso < dt[1] && !stays[i]) stays[i] = { name, ll: pos.ll, approx: pos.approx }; });
  });
  S.days.forEach((d, i) => {   // ไม่มีใบจอง: ใช้ที่พักที่ใส่ไว้ในวัน (เฉพาะที่มีชื่อจริง)
    if (i >= n - 1 || stays[i]) return;
    const h = d.end && d.end.kind === "hotel" && !/ตัวอย่าง/.test(d.end.name || "") ? d.end : null;
    if (h) stays[i] = { name: h.name, ll: Array.isArray(h.ll) ? h.ll : null, approx: "" };
  });
  return stays;
}
function aiMoveHint(ll) {
  let best = null;
  Object.keys(SUGGEST).forEach(c => SUGGEST[c].forEach(s => {
    const tm = s.dt && s.dt.d && s.dt.d.tm; if (!tm || !s.w) return;
    const k = AIPLAN.km(suggestLL(s), ll); if (k > 15 || (best && k >= best.k)) return;
    const m = String(tm[0]).match(/(\d+(?:\.\d+)?)\s*ชม/); if (m) best = { k, min: Math.round(+m[1] * 60), txt: String(tm[0]) + " (ไม่ยืนยัน)" };
  }));
  return best;
}
function aiBuildInput(ids) {
  const pf = aiPrefs(), flights = []; let skippedFlights = 0;
  (S.flights || []).forEach(f => {
    if (!f.date || !f.from || !f.to) { skippedFlights++; return; }   // ไม่มีวัน/ต้นทาง/ปลายทาง: ไม่เดา แต่แจ้งในสรุป
    const dep = toMin(f.dep), arr = toMin(f.arr), arrIso = arr != null && dep != null && arr < dep ? isoOf(new Date(parseISO(f.date).getTime() + 864e5)) : f.date;
    flights.push({ iso: f.date, dep, arr, arrIso, from: f.from, to: f.to, fromIn: apCountry(f.from) === tripCountry(), toIn: apCountry(f.to) === tripCountry(), intl: apCountry(f.from) !== apCountry(f.to) });
  });
  const days = S.days.map((d, di) => ({ iso: tripISO(di), start: toMin(d.startTime), sights: [] }));
  Object.keys(ids).forEach(id => { const x = ids[id]; days[x.di].sights.push({ id, pi: x.pi, ll: Array.isArray(x.p.ll) ? x.p.ll : null, tag: x.p.tag, stay: x.p.stay, at: toMin(x.p.at), pin: x.p.rsv ? 1 : 0 }); });
  return { days, stays: aiStaysOf(), flights, skippedFlights, pace: pf.pace, walkKm: TM_WALK, hint: aiMoveHint };
}
