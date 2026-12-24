/* แผนที่ถนนออฟไลน์หลายเมือง: MapLibre GL + PMTiles (ข้อมูล © OpenStreetMap contributors, ไทล์จาก Protomaps)
   - แต่ละเมืองมีไฟล์ <เมือง>.pmtiles (zoom 0-15) ดาวน์โหลดเก็บแยกเมืองได้
   - ไม่มีป้ายชื่อถนนบนแผนที่ เพราะต้องใช้ไฟล์ฟอนต์จีนขนาดใหญ่ ป้ายชื่อทั้งหมดมาจากสถานที่/สถานีของเรา */
/* ที่อยู่ไฟล์แผนที่: เว็บ = ไฟล์ข้างๆ หน้าเว็บ · แอปจริง = ในแอป (เมืองที่ติดมา) หรือดึงจากเว็บของแอป (เมืองอื่น) */
const MAP_REMOTE = "https://wanlaapp.github.io/wanla/";
/* เมืองที่มี remote (ญี่ปุ่น) ดึงจากที่เก็บใน MAPS_REMOTE (cities.js ตั้งค่าได้) ทั้งเว็บและแอป · เมืองจีนเหมือนเดิม */
const mapSrc = ci => ci.remote ? MAPS_REMOTE[ci.remote] + ci.file : (typeof isNative !== "undefined" && isNative && !ci.bundled) ? MAP_REMOTE + ci.file : ci.file;
/* เมืองที่โหลดแผนที่ถนนไม่ได้ในรอบนี้ (ยังไม่ดาวน์โหลดและไม่มีเน็ต) → หน้าแผนรายวัน/รถไฟฟ้าใช้ผังแบบย่อแทนกล่องว่าง · ลองใหม่เมื่อกลับมาออนไลน์หรือกด "ลองใหม่" */
const MAP_DEAD = new Set();
function mapRedraw() { if (view === "days") renderDays(); else if (view === "metro") renderMetro(); }
window.addEventListener("online", () => { if (MAP_DEAD.size) { MAP_DEAD.clear(); mapRedraw(); } });
const BM = (() => {
  const CACHE = "cd-map-v1";
  const webgl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
  const ok = () => webgl && !!window.maplibregl && !!window.pmtiles;
  let setupP = null, proto = null;
  const offlineAdded = new Set(), inst = {};

  async function loadOffline(file) {
    try {
      if (!("caches" in window)) return null;
      const c = await caches.open(CACHE), r = await c.match(file);
      return r ? new File([await r.blob()], file) : null;
    } catch (e) { return null; }
  }
  function setup() {
    if (!setupP) setupP = (async () => { proto = new pmtiles.Protocol(); maplibregl.addProtocol("pmtiles", proto.tilev4); })();
    return setupP;
  }
  async function ensureOffline(file) {   // ถ้าเคยดาวน์โหลดไว้ ให้ใช้ไฟล์ในเครื่องแทนเน็ต
    await setup();
    if (offlineAdded.has(file)) return true;
    let f = await loadOffline(file);
    // แอปจริง: ไฟล์แผนที่ติดมากับแอป อ่านทั้งไฟล์จากในเครื่อง (ไม่ต้องพึ่ง Range/Cache Storage)
    if (!f && typeof isNative !== "undefined" && isNative && Object.values(CITIES).some(c => c.file === file && c.bundled)) { try { const r = await fetch(file); if (r.ok) f = new File([await r.blob()], file); } catch (e) { } }
    if (f) { proto.add(new pmtiles.PMTiles(new pmtiles.FileSource(f))); offlineAdded.add(file); return true; }
    return false;
  }

  const dark = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); };
  function style(file) {
    const d = dark();
    const c = d
      ? { bg: "#1c1914", earth: "#25211a", green: "#25382a", other: "#2d2820", water: "#1d3447", bld: "#312b22", cas: "#15120e", minor: "#4a4236", med: "#5b5244", maj: "#7a6a4a", hwy: "#9a7d3a", path: "#6b6252", rail: "#6b6252" }
      : { bg: "#f3efe7", earth: "#f3efe7", green: "#cfe6c4", other: "#e8e3d8", water: "#a8d3f0", bld: "#e3dccd", cas: "#d9d2c3", minor: "#ffffff", med: "#ffffff", maj: "#fff3c4", hwy: "#f9c963", path: "#c9bfae", rail: "#b9b1a2" };
    const src = "p", W = (a, b, cc) => ["interpolate", ["exponential", 1.6], ["zoom"], 10, a, 14, b, 18, cc];
    const road = (id, kinds, w, color, extra = {}) => ({ id, type: "line", source: src, "source-layer": "roads", filter: ["in", ["get", "kind"], ["literal", kinds]], layout: { "line-cap": "round", "line-join": "round" }, paint: Object.assign({ "line-color": color, "line-width": w }, extra) });
    const L = (id, type, sl, paint, filter) => Object.assign({ id, type, source: src, "source-layer": sl, paint }, filter ? { filter } : {});
    return {
      version: 8,
      sources: { p: { type: "vector", url: "pmtiles://" + file, attribution: "© OpenStreetMap contributors · Protomaps" } },
      layers: [
        { id: "bg", type: "background", paint: { "background-color": c.bg } },
        L("earth", "fill", "earth", { "fill-color": c.earth }),
        L("landcover", "fill", "landcover", { "fill-color": c.green, "fill-opacity": .7 }, ["in", ["get", "kind"], ["literal", ["forest", "grassland", "scrub", "farmland"]]]),
        L("lu-green", "fill", "landuse", { "fill-color": c.green }, ["in", ["get", "kind"], ["literal", ["park", "garden", "nature_reserve", "forest", "golf_course", "pitch", "playground", "zoo", "cemetery", "grass", "wood", "recreation_ground", "village_green"]]]),
        L("lu-other", "fill", "landuse", { "fill-color": c.other, "fill-opacity": .7 }, ["in", ["get", "kind"], ["literal", ["hospital", "school", "university", "college", "industrial", "aerodrome", "military", "railway", "commercial", "retail"]]]),
        L("water", "fill", "water", { "fill-color": c.water }),
        L("bld", "fill", "buildings", { "fill-color": c.bld, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 15, .9] }),
        road("rd-path", ["path"], W(.3, .8, 2), c.path, { "line-dasharray": [2, 2] }),
        road("rd-rail", ["rail"], W(.3, .6, 1.2), c.rail, { "line-opacity": .5 }),
        road("rd-minor-c", ["minor_road", "other"], W(.5, 3, 9), c.cas),
        road("rd-med-c", ["medium_road"], W(.8, 4.5, 12), c.cas),
        road("rd-maj-c", ["major_road"], W(1.2, 6, 15), c.cas),
        road("rd-hwy-c", ["highway"], W(1.6, 7.5, 18), c.cas),
        road("rd-minor", ["minor_road", "other"], W(.3, 2, 7), c.minor),
        road("rd-med", ["medium_road"], W(.5, 3.2, 10), c.med),
        road("rd-maj", ["major_road"], W(.8, 4.4, 13), c.maj),
        road("rd-hwy", ["highway"], W(1.2, 5.6, 16), c.hwy)
      ]
    };
  }

  /* แผนที่ออนไลน์สำรอง (นอกเขตไฟล์ออฟไลน์): OpenFreeMap ฟรี ไม่ต้องใช้คีย์ (© OpenMapTiles · ข้อมูล OpenStreetMap)
     โหลด style เองก่อน ถ้าเน็ตไม่มี/เว็บถูกบล็อก จะแจ้ง onFail ให้หน้าเว็บกลับไปใช้ผังเส้นตรง */
  const webStyleP = {};
  /* ป้ายชื่อภาษาไทย: ถ้ามีชื่อไทย (name:th) แสดงชื่อไทย + ชื่อท้องถิ่น (จีน) อีกบรรทัด ไม่มีก็ใช้แบบเดิม (อังกฤษ + จีน) */
  function thaiLabels(st) {
    (st.layers || []).forEach(l => {
      const tf = l.layout && l.layout["text-field"];
      if (l.type !== "symbol" || !tf || !JSON.stringify(tf).includes("name")) return;
      const sep = JSON.stringify(tf).includes("\\n") ? "\n" : " ";
      const th = ["get", "name:th"], nl = ["get", "name:nonlatin"];
      l.layout["text-field"] = ["case", ["has", "name:th"],
        ["case", ["all", ["has", "name:nonlatin"], ["!=", nl, th]], ["concat", th, sep, nl], th],
        tf];
    });
    return st;
  }
  function webStyle() {
    const u = "https://tiles.openfreemap.org/styles/" + (dark() ? "dark" : "liberty");
    if (!webStyleP[u]) webStyleP[u] = Promise.race([
      fetch(u).then(r => { if (!r.ok) throw new Error("http " + r.status); return r.json(); }).then(thaiLabels),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))
    ]).catch(e => { delete webStyleP[u]; throw e; });
    return webStyleP[u];
  }
  function attachWeb(key, placeholder, opts, init) {
    let o = inst[key];
    if (o && o.city !== "_web") { try { o.markers.forEach(x => x.remove()); o.map && o.map.remove(); } catch (e) {} delete inst[key]; o = null; }
    if (!o) {
      const el = document.createElement("div");
      el.className = "bmap";
      o = inst[key] = { el, city: "_web", map: null, loaded: false, onLoad: [], markers: [] };
      webStyle().then(st => {
        if (inst[key] !== o) return;
        const m = new maplibregl.Map({ container: el, style: st, center: opts.center || [104, 30.6], zoom: 9, minZoom: 2, maxZoom: 18, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
        m.touchZoomRotate.disableRotation();
        o.map = m;
        m.on("load", () => { o.loaded = true; init && init(o); o.onLoad.forEach(f => f(o)); o.onLoad = []; });
      }).catch(() => { o.failed = true; if (inst[key] === o) delete inst[key]; opts.onFail && opts.onFail(); });
    }
    o.el.style.height = (opts.height || 420) + "px";
    placeholder.replaceWith(o.el);
    if (o.map) setTimeout(() => o.map.resize(), 0);
    return true;
  }

  /* สร้าง/ผูกแผนที่แบบถาวรต่อ key (ย้าย element กลับเข้าหน้าเมื่อ render ใหม่) ถ้าเมืองเปลี่ยนจะสร้างแผนที่ใหม่
     opts.city = "_web" ใช้แผนที่ออนไลน์สำรอง */
  function attach(key, placeholder, opts, init) {
    if (!ok() || !placeholder) return false;
    if (opts && opts.city === "_web") return attachWeb(key, placeholder, opts, init);
    const city = (opts && opts.city) || "chengdu", ci = CITIES[city];
    if (!ci) return false;
    let o = inst[key];
    if (o && o.city !== city) { try { o.markers.forEach(x => x.remove()); o.map && o.map.remove(); } catch (e) {} delete inst[key]; o = null; }
    if (!o) {
      const el = document.createElement("div");
      el.className = "bmap"; el.style.height = (opts && opts.height || 420) + "px";
      o = inst[key] = { el, city, map: null, loaded: false, onLoad: [], markers: [] };
      ensureOffline(ci.file).then(async has => {
        if (!has) {   // อ่านหัวไฟล์ก่อน: ไม่มีเน็ต/โหลดไม่ได้ = แจ้ง onFail ไม่ปล่อยกล่องว่าง
          const pm = new pmtiles.PMTiles(mapSrc(ci));
          await Promise.race([pm.getHeader(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000))]);
          proto.add(pm);
        }
        if (inst[key] !== o) return;
        const b = ci.bbox, pad = .15;
        const m = new maplibregl.Map({ container: el, style: style(has ? ci.file : mapSrc(ci)), center: ci.center, zoom: ci.zoom, minZoom: 8, maxZoom: 17.5, maxBounds: [[b[0] - pad, b[1] - pad], [b[2] + pad, b[3] + pad]], attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
        m.touchZoomRotate.disableRotation();
        o.map = m;
        m.on("load", () => { o.loaded = true; init && init(o); o.onLoad.forEach(f => f(o)); o.onLoad = []; });
      }).catch(() => { o.failed = true; if (inst[key] !== o) return; delete inst[key]; MAP_DEAD.add(city); opts && opts.onFail && opts.onFail(); });
    }
    o.el.style.height = (opts && opts.height || 420) + "px";
    placeholder.replaceWith(o.el);
    if (o.map) setTimeout(() => o.map.resize(), 0);
    return true;
  }
  const get = key => inst[key];
  const whenReady = (key, f) => { const o = inst[key]; if (!o) return; if (o.loaded) f(o); else o.onLoad.push(f); };
  function resizeAll() { Object.values(inst).forEach(o => o.map && setTimeout(() => o.map.resize(), 30)); }

  /* ดาวน์โหลดไฟล์แผนที่ของเมืองเก็บไว้ใช้ออฟไลน์ */
  async function download(city, onProgress) {
    const file = CITIES[city].file;
    const r = await fetch(mapSrc(CITIES[city]), { cache: "no-store" });
    if (!r.ok) throw new Error("http " + r.status);
    const total = +r.headers.get("content-length") || 0, rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProgress && onProgress(got, total); }
    const blob = new Blob(parts, { type: "application/octet-stream" });
    const c = await caches.open(CACHE);
    await c.put(file, new Response(blob, { status: 200, headers: { "content-type": "application/octet-stream", "content-length": String(blob.size) } }));
    await ensureOffline(file);
    return blob.size;
  }
  async function isCached(city) { try { const c = await caches.open(CACHE); return !!(await c.match(CITIES[city].file)); } catch (e) { return false; } }
  async function remove(city) { try { const c = await caches.open(CACHE); await c.delete(CITIES[city].file); } catch (e) {} }

  return { ok, attach, get, whenReady, resizeAll, download, isCached, remove, isOfflineLoaded: f => offlineAdded.has(f) };
})();

/* แถบดาวน์โหลดแผนที่ออฟไลน์ของเมืองในทริปที่เปิดอยู่ (ใช้ซ้ำในหลายแท็บ) */
function offlineBarHTML() { return `<div class="offbar" data-offbar><span class="off-t">กำลังตรวจสถานะแผนที่ออฟไลน์…</span></div>`; }
async function refreshOfflineBars() {
  const city = tripCity(), ci = CITIES[city]; if (!ci) return;
  if (typeof isNative !== "undefined" && isNative && ci.bundled) {   // แอปจริง: แผนที่ติดมากับแอปแล้ว
    document.querySelectorAll("[data-offbar]").forEach(b => { b.innerHTML = `<span class="off-t">✓ แผนที่ถนน${ci.th}ติดมากับแอป ใช้ออฟไลน์ได้เลย</span>`; });
    return;
  }
  if (MAP_DEAD.has(city)) {
    document.querySelectorAll("[data-offbar]").forEach(b => { b.innerHTML = `<span class="off-t">โหลดแผนที่ถนน${ci.th}ไม่ได้ (ไม่มีเน็ตหรือเน็ตช้า) แสดงผังแบบย่อแทน</span><button class="btn sm" data-off="retry">ลองใหม่</button>`; });
    return;
  }
  const cached = await BM.isCached(city);
  document.querySelectorAll("[data-offbar]").forEach(b => {
    b.innerHTML = cached
      ? `<span class="off-t">✓ แผนที่ถนน${ci.th}พร้อมใช้ออฟไลน์</span><button class="btn sm ghost" data-off="rm">ลบ</button>`
      : `<span class="off-t">แผนที่ถนน${ci.th}ต้องใช้เน็ตจนกว่าจะดาวน์โหลดเก็บไว้ (~${ci.mb} MB)</span><button class="btn sm" data-off="dl">ดาวน์โหลดออฟไลน์</button>`;
  });
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-off]"); if (!b) return;
  const city = tripCity(); if (!CITIES[city]) return;
  if (b.dataset.off === "retry") { MAP_DEAD.delete(city); mapRedraw(); return; }
  if (b.dataset.off === "rm") { await BM.remove(city); toast("ลบแผนที่ออฟไลน์แล้ว (รีโหลดแอปหนึ่งครั้ง)"); refreshOfflineBars(); return; }
  document.querySelectorAll("[data-offbar]").forEach(x => x.innerHTML = `<span class="off-t" data-offprog>กำลังดาวน์โหลด 0%</span>`);
  try {
    await BM.download(city, (g, t) => { const p = t ? Math.round(g / t * 100) + "%" : (g / 1048576).toFixed(1) + " MB"; document.querySelectorAll("[data-offprog]").forEach(x => x.textContent = "กำลังดาวน์โหลด " + p); });
    toast("ดาวน์โหลดแล้ว แผนที่" + CITIES[city].th + "ใช้ออฟไลน์ได้");
  } catch (err) { toast("ดาวน์โหลดไม่สำเร็จ ลองใหม่ตอนมีเน็ต"); }
  refreshOfflineBars();
});
