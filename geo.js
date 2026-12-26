/* GCJ-02 (Amap) <-> WGS-84 + ลิงก์แผนที่ */
const GEO = (() => {
  const A = 6378245.0, EE = 0.00669342162296594323, PI = Math.PI;
  // กรอบหยาบของจีน + ตัดญี่ปุ่นฝั่งตะวันออก (lng >= 131.9, lat < 45: ฮอนชู/ชิโกกุ/คิวชูตะวันออก) ออกจากจีน · ตัวตัดสินจริงคือ "ประเทศของเมือง" (ดู toWgs/fromWgs)
  const outOfChina = (lng, lat) => lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271 || (lng >= 131.9 && lat < 45) || lat < 17.9 || (lat < 21 && lng < 108);   // ใต้ 17.9°N ไม่มีแผ่นดินจีน · ตะวันตกของ 108°E แผ่นดินจีนใต้สุดคือเหมิงล่า ~21.1°N (ไทยเหนือสุด 20.5°N) ไหหลำอยู่ตะวันออกของ 108.6°E
  const tLat = (x, y) => {
    let r = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
    r += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
    r += (20 * Math.sin(y * PI) + 40 * Math.sin(y / 3 * PI)) * 2 / 3;
    r += (160 * Math.sin(y / 12 * PI) + 320 * Math.sin(y * PI / 30)) * 2 / 3;
    return r;
  };
  const tLng = (x, y) => {
    let r = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
    r += (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
    r += (20 * Math.sin(x * PI) + 40 * Math.sin(x / 3 * PI)) * 2 / 3;
    r += (150 * Math.sin(x / 12 * PI) + 300 * Math.sin(x / 30 * PI)) * 2 / 3;
    return r;
  };
  // ll = [lng, lat] แบบ GCJ-02 -> [lng, lat] แบบ WGS-84
  function gcj2wgs(ll, country) {
    const [lng, lat] = ll;
    if ((country && country !== "cn") || outOfChina(lng, lat)) return [lng, lat];
    let dLat = tLat(lng - 105, lat - 35), dLng = tLng(lng - 105, lat - 35);
    const rad = lat / 180 * PI;
    let magic = Math.sin(rad); magic = 1 - EE * magic * magic;
    const sq = Math.sqrt(magic);
    dLat = (dLat * 180) / ((A * (1 - EE)) / (magic * sq) * PI);
    dLng = (dLng * 180) / (A / sq * Math.cos(rad) * PI);
    return [lng - dLng, lat - dLat];
  }
  // WGS-84 -> GCJ-02 (ใช้ตอนปักหมุดบนแผนที่ OSM แล้วต้องเก็บเป็นพิกัดแบบ Amap)
  function wgs2gcj(ll, country) {
    const [lng, lat] = ll;
    if ((country && country !== "cn") || outOfChina(lng, lat)) return [lng, lat];
    let dLat = tLat(lng - 105, lat - 35), dLng = tLng(lng - 105, lat - 35);
    const rad = lat / 180 * PI;
    let magic = Math.sin(rad); magic = 1 - EE * magic * magic;
    const sq = Math.sqrt(magic);
    dLat = (dLat * 180) / ((A * (1 - EE)) / (magic * sq) * PI);
    dLng = (dLng * 180) / (A / sq * Math.cos(rad) * PI);
    return [lng + dLng, lat + dLat];
  }
  // ตัวเลือก: "gcj" ส่งพิกัด Amap ตรงๆ | "wgs" แปลงเป็น WGS-84 ก่อน
  // ทดสอบจริงเมื่อ 4 ธ.ค. 2026: 天府广场 กับ 大慈寺 ปักตรงเมื่อส่ง GCJ-02 ตรงๆ
  // ส่วนพิกัดแปลงเป็น WGS-84 เลื่อนไปราว 360 ม. (ไปอยู่ที่หอสมุดซื่อชวน) จึงใช้ "gcj"
  const GOOGLE_MODE = "gcj";
  const f = n => n.toFixed(6);
  function googleUrl(ll) {
    const p = GOOGLE_MODE === "wgs" ? gcj2wgs(ll) : ll;
    return `https://www.google.com/maps/search/?api=1&query=${f(p[1])},${f(p[0])}`;
  }
  // ตามประเทศ: จีน = GCJ-02 (แปลง) · ประเทศอื่น = WGS-84 (คืนค่าเดิม) · ไม่ระบุประเทศ = กรอบหยาบแบบเดิม
  const toWgs = (ll, country) => gcj2wgs(ll, country), fromWgs = (ll, country) => wgs2gcj(ll, country);
  return { gcj2wgs, wgs2gcj, toWgs, fromWgs, googleUrl, outOfChina, GOOGLE_MODE };
})();
