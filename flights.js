/* ===== เที่ยวบิน: การ์ดไฟลต์ + อ่านข้อความจากตั๋ว (ทำงานในเครื่องทั้งหมด ไม่ส่งข้อมูลออก) =====
   S.flights = [{ no, date:"YYYY-MM-DD", from, to, dep:"HH:MM", arr, termD, termA, gate, seat, pnr }] */

/* สนามบิน: [lng, lat (WGS-84 จาก OpenStreetMap), ชื่อไทย, ชื่อจีน/ทางการ, 1 = จีนแผ่นดินใหญ่ (เก็บพิกัดเป็น GCJ-02)] */
const AIRPORTS = {
  BKK: [100.75232, 13.68167, "สุวรรณภูมิ", "Suvarnabhumi Airport"], DMK: [100.60406, 13.91264, "ดอนเมือง", "Don Mueang Airport"],
  CNX: [98.9647, 18.76651, "เชียงใหม่", "Chiang Mai Airport"], CEI: [99.88176, 19.95065, "เชียงราย", "Chiang Rai Airport"],
  HKT: [98.31775, 8.11001, "ภูเก็ต", "Phuket Airport"], KBV: [98.98569, 8.09593, "กระบี่", "Krabi Airport"],
  USM: [100.06259, 9.54881, "สมุย", "Samui Airport"], HDY: [100.39484, 6.93004, "หาดใหญ่", "Hat Yai Airport"],
  UTH: [102.78758, 17.38567, "อุดรธานี", "Udon Thani Airport"], KKC: [102.78342, 16.46622, "ขอนแก่น", "Khon Kaen Airport"],
  /* v124: สนามบินไทยเพิ่ม · พิกัด WGS-84 จาก Wikidata (P625) ของสนามบินแต่ละแห่ง ตรวจเทียบ OSM แล้ว */
  UBP: [104.87023, 15.25128, "อุบลราชธานี", "Ubon Ratchathani Airport"], URT: [99.13917, 9.13611, "สุราษฎร์ธานี", "Surat Thani Airport"],
  UTP: [101.00492, 12.67961, "อู่ตะเภา (พัทยา/ระยอง)", "U-Tapao Airport"], NST: [99.94472, 8.53944, "นครศรีธรรมราช", "Nakhon Si Thammarat Airport"],
  TST: [99.61658, 7.50874, "ตรัง", "Trang Airport"], PHS: [100.28222, 16.77306, "พิษณุโลก", "Phitsanulok Airport"],
  HHQ: [99.95333, 12.63028, "หัวหิน", "Hua Hin Airport"], KOP: [104.64306, 17.38389, "นครพนม", "Nakhon Phanom Airport"],
  CAN: [113.3017, 23.38622, "กว่างโจว ไป๋หยุน", "广州白云国际机场", 1], SZX: [113.80454, 22.63769, "เซินเจิ้น เป่าอัน", "深圳宝安国际机场", 1],
  CTU: [103.94633, 30.55468, "เฉิงตู ซวงหลิว", "成都双流国际机场", 1], TFU: [104.45778, 30.30355, "เฉิงตู เทียนฝู่", "成都天府国际机场", 1],
  PEK: [116.59383, 40.08033, "ปักกิ่ง โส่วตู", "北京首都国际机场", 1], PKX: [116.43136, 39.49727, "ปักกิ่ง ต้าซิง", "北京大兴国际机场", 1],
  PVG: [121.8148, 31.14266, "เซี่ยงไฮ้ ผู่ตง", "上海浦东国际机场", 1], SHA: [121.33422, 31.19765, "เซี่ยงไฮ้ หงเฉียว", "上海虹桥国际机场", 1],
  HRB: [126.23566, 45.60571, "ฮาร์บิน ไท่ผิง", "哈尔滨太平国际机场", 1], CKG: [106.65619, 29.72666, "ฉงชิ่ง", "重庆江北国际机场", 1],
  KMG: [102.93915, 25.10875, "คุนหมิง", "昆明长水国际机场", 1], XIY: [108.76012, 34.44234, "ซีอาน", "西安咸阳国际机场", 1],
  HGH: [120.42925, 30.23667, "หางโจว", "杭州萧山国际机场", 1], NKG: [118.86346, 31.73185, "หนานจิง", "南京禄口国际机场", 1],
  WUH: [114.21818, 30.77583, "อู่ฮั่น", "武汉天河国际机场", 1], CSX: [113.22122, 28.19004, "ฉางซา", "长沙黄花国际机场", 1],
  XMN: [118.12968, 24.54385, "เซี่ยเหมิน", "厦门高崎国际机场", 1], TAO: [120.08851, 36.36071, "ชิงเต่า", "青岛胶东国际机场", 1],
  SYX: [109.41472, 18.3048, "ซานย่า", "三亚凤凰国际机场", 1], HAK: [110.4625, 19.94427, "ไหโข่ว", "海口美兰国际机场", 1],
  TSN: [117.35418, 39.12734, "เทียนจิน", "天津滨海国际机场", 1], DLC: [121.538, 38.96412, "ต้าเหลียน", "大连周水子国际机场", 1],
  SHE: [123.48659, 41.63701, "เสิ่นหยาง", "沈阳桃仙国际机场", 1], CGO: [113.851, 34.52836, "เจิ้งโจว", "郑州新郑国际机场", 1],
  KWL: [110.04333, 25.22222, "กุ้ยหลิน", "桂林两江国际机场", 1], LJG: [100.24383, 26.67476, "ลี่เจียง", "丽江三义国际机场", 1],
  LXA: [90.90832, 29.29627, "ลาซา", "拉萨贡嘎国际机场", 1], URC: [87.47584, 43.91411, "อุรุมชี", "乌鲁木齐天山国际机场", 1],
  HKG: [113.91134, 22.31255, "ฮ่องกง", "香港国际机场"], MFM: [113.58404, 22.14988, "มาเก๊า", "澳门国际机场"],
  TPE: [121.23135, 25.07917, "ไทเป เถาหยวน", "桃园国际机场"], SIN: [103.99509, 1.35109, "สิงคโปร์ ชางงี", "Singapore Changi Airport"],
  KUL: [101.70046, 2.74317, "กัวลาลัมเปอร์", "Kuala Lumpur Airport"], ICN: [126.43938, 37.46376, "โซล อินชอน", "Incheon Airport"],
  NRT: [140.38354, 35.77589, "โตเกียว นาริตะ", "Narita Airport"], HND: [139.78986, 35.54571, "โตเกียว ฮาเนดะ", "Haneda Airport"],
  KIX: [135.23308, 34.43441, "โอซาก้า คันไซ", "Kansai Airport"], SGN: [106.65574, 10.81812, "โฮจิมินห์", "Tan Son Nhat Airport"],
  HAN: [105.80226, 21.21932, "ฮานอย", "Noi Bai Airport"],
  SDJ: [140.9169, 38.1397, "เซนได", "Sendai Airport"]
};
/* ชื่อสนามบินที่มักเขียนแทนรหัส (อังกฤษ/ไทย/จีน) */
const AP_ALIAS = [
  ["Suvarnabhumi|สุวรรณภูมิ|素万那普", "BKK"], ["Don Mue?ang|ดอนเมือง|廊曼", "DMK"], ["Baiyun|ไป[๋่]หยุน|白云", "CAN"],
  ["Shuangliu|ซวงหลิว|双流", "CTU"], ["Tianfu|เทียนฝู่|天府国际|天府機場|天府机场", "TFU"], ["Bao'?an|เป่าอัน|宝安", "SZX"],
  ["Beijing Capital|首都国际|首都机场", "PEK"], ["Daxing|ต้าซิง|大兴", "PKX"], ["Pudong|ผู่ตง|浦东", "PVG"], ["Hongqiao|หงเฉียว|虹桥", "SHA"],
  ["Taiping|太平国际|太平机场", "HRB"], ["Jiangbei|江北国际|江北机场", "CKG"], ["Changshui|长水", "KMG"], ["Xianyang|咸阳", "XIY"],
  ["Xiaoshan|萧山", "HGH"], ["Lukou|禄口", "NKG"], ["Tianhe|天河国际|天河机场", "WUH"], ["Huanghua|黄花", "CSX"], ["Gaoqi|高崎", "XMN"],
  ["Jiaodong|胶东", "TAO"], ["Sanya Phoenix|凤凰国际", "SYX"], ["Meilan|美兰", "HAK"], ["Binhai|滨海国际", "TSN"], ["Zhoushuizi|周水子", "DLC"],
  ["Taoxian|桃仙", "SHE"], ["Xinzheng|新郑", "CGO"], ["Liangjiang|两江", "KWL"], ["U-?Tapao|อู่ตะเภา", "UTP"], ["Ubon Ratchathani|อุบลราชธานี|อุบล", "UBP"], ["Surat Thani|สุราษฎร์ธานี", "URT"], ["Changi|樟宜", "SIN"], ["Incheon|仁川", "ICN"],
  ["Narita|成田", "NRT"], ["Haneda|羽田", "HND"], ["Kansai|关西", "KIX"], ["Sendai|仙台", "SDJ"], ["Tan Son Nhat|新山一", "SGN"], ["Noi Bai|内排", "HAN"]
].map(([s, c]) => [new RegExp(s, "g"), c]);
/* รหัสสายการบิน IATA -> ICAO (FlightAware ใช้รหัส ICAO จึงเปิดหน้าเที่ยวบินได้ตรง) */
const ICAO = { CZ: "CSN", MU: "CES", CA: "CCA", "3U": "CSC", HU: "CHH", ZH: "CSZ", MF: "CXA", FM: "CSH", HO: "DKH", "9C": "CQH", SC: "CDG", GS: "GCR", G5: "HXA", KN: "CUA", PN: "CHB", JD: "CBJ", "8L": "LKE", EU: "UEA", TV: "TBA", GJ: "CDC", TG: "THA", FD: "AIQ", SL: "TLM", WE: "THD", DD: "NOK", PG: "BKP", VZ: "TVJ", XJ: "TAX", CX: "CPA", HX: "CRK", UO: "HKE", NX: "AMU", JL: "JAL", NH: "ANA", KE: "KAL", OZ: "AAR", SQ: "SIA", TR: "TGW", MH: "MAS", AK: "AXM", VN: "HVN", VJ: "VJC", BR: "EVA", CI: "CAL" };
const NOT_AIRLINE = new Set(["AM", "PM", "NO", "ID", "TO", "AT", "ON", "IN", "BY", "OF", "OR", "UP", "MY", "GO", "IS", "IT", "AS", "BE", "DO", "IF", "SO", "WE", "US", "HR", "KG", "KM", "MB", "GB", "EX", "VAT", "TEL"]);

/* เมือง → สนามบิน (พิมพ์ชื่อเมืองแทนรหัส) · หลายสนามบิน = ห้ามเดา · รหัสที่ไม่มีใน AIRPORTS (GMP ITM TSA) มีไว้ถามเท่านั้น */
const AP_CITY = [["bangkok|กรุงเทพ(?:ฯ|มหานคร)?|曼谷", "BKK DMK"], ["chengdu|เฉิงตู|成都市?", "CTU TFU"], ["beijing|ปักกิ่ง|北京市?", "PEK PKX"], ["shanghai|เซี่ยงไฮ้|上海市?", "PVG SHA"], ["tokyo|โตเกียว|東京|东京", "NRT HND"], ["osaka|โอซาก้า|โอซากา|大阪", "KIX ITM"], ["seoul|โซล|首尔", "ICN GMP"], ["taipei|ไทเป|台北", "TPE TSA"],
  ["hongkong|ฮ่องกง|香港", "HKG"], ["maca[uo]|มาเก๊า|澳门|澳門", "MFM"], ["singapore|สิงคโปร์|新加坡", "SIN"], ["guangzhou|กว่างโจว|กวางโจว|广州", "CAN"], ["shenzhen|เซินเจิ้น|深圳", "SZX"], ["harbin|ฮาร์บิน|哈尔滨", "HRB"], ["chongqing|ฉงชิ่ง|重庆", "CKG"], ["kunming|คุนหมิง|昆明", "KMG"], ["xi'?an|ซีอาน|西安", "XIY"], ["hangzhou|หางโจว|杭州", "HGH"], ["nanjing|หนานจิง|นานกิง|南京", "NKG"], ["wuhan|อู่ฮั่น|武汉", "WUH"], ["changsha|ฉางซา|长沙", "CSX"], ["xiamen|เซี่ยเหมิน|厦门", "XMN"], ["qingdao|ชิงเต่า|青岛", "TAO"], ["sanya|ซานย่า|三亚", "SYX"], ["haikou|ไหโข่ว|海口", "HAK"], ["tianjin|เทียนจิน|天津", "TSN"], ["dalian|ต้าเหลียน|大连", "DLC"], ["shenyang|เสิ่นหยาง|沈阳", "SHE"], ["zhengzhou|เจิ้งโจว|郑州", "CGO"], ["guilin|กุ้ยหลิน|桂林", "KWL"], ["lijiang|ลี่เจียง|丽江", "LJG"], ["lhasa|ลาซา|拉萨", "LXA"], ["urumqi|อุรุมชี|乌鲁木齐", "URC"], ["hochiminh(?:city)?|saigon|โฮจิมินห์(?:ซิตี้)?|胡志明市?", "SGN"], ["hanoi|ฮานอย|河内", "HAN"]].map(([re, c]) => [new RegExp("^(?:" + re + ")$", "i"), c.split(" ")]);
const apCity = v => { const s = String(v || "").replace(/สนามบิน|นานาชาติ|机场|機場|国际|國際|\b(?:International|Airport|Intl)\b/gi, "").replace(/\s+/g, ""), m = AP_CITY.find(x => x[0].test(s)); return m ? m[1] : null; };
function apErr(from, to) {   // ช่องสนามบินที่ยังไม่ใช่รหัส 3 ตัว = บอกว่าต้องใส่อะไร (ไม่งั้นเที่ยวบินไม่ขึ้นแผนโดยไม่มีใครบอก)
  const v = [from, to].map(x => String(x || "").trim()).find(x => x && !/^[A-Za-z]{3}$/.test(x)); if (!v) return "";
  const c = apCity(v) || []; return "ใส่รหัสสนามบิน 3 ตัวแทน \"" + v + "\"" + (c.length ? " เช่น " + c.join(" หรือ ") : "");
}
const apFix = f => { ["from", "to"].forEach(k => { const v = String(f[k] || "").trim(); if (v && !/^[A-Za-z]{3}$/.test(v)) f[k] = aiqIataList(v)[0] || v; }); return apErr(f.from, f.to); };
const apInfo = c => AIRPORTS[c] || null;
const apName = c => apInfo(c) ? apInfo(c)[2] : c || "";
const AP_JP = ["NRT", "HND", "KIX", "SDJ"];
function apCountry(c) { const a = apInfo(c); return !a ? null : a[4] ? "cn" : AP_JP.includes(c) ? "jp" : "other"; }
function apLL(c) { const a = apInfo(c); if (!a) return null; return a[4] ? GEO.wgs2gcj([a[0], a[1]]) : [a[0], a[1]]; }
const flUrlFA = no => { const m = String(no).toUpperCase().match(/^([A-Z0-9]{2})(\d+)$/); return "https://www.flightaware.com/live/flight/" + (m && ICAO[m[1]] ? ICAO[m[1]] + m[2] : no); };
const flUrlFR = no => "https://www.flightradar24.com/data/flights/" + String(no).toLowerCase();
function tripISO(i) { const d = parseISO(activeTrip().start); d.setDate(d.getDate() + i); return isoOf(d); }
function flDateLabel(iso) { if (!iso) return "ยังไม่ใส่วันที่"; const d = parseISO(iso); return TH_DOW[d.getDay()].slice(0, 2) + ". " + d.getDate() + " " + TH_MON[d.getMonth()]; }
const flSort = (a, b) => ((a.date || "9") + (a.dep || "")).localeCompare((b.date || "9") + (b.dep || ""));

/* ---------- อ่านข้อความตั๋ว ---------- */
const MON_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/* "10:45 PM" "10h45" "10.45 น." → เวลา 24 ชม. "HH:MM" ก่อนอ่าน */
const CJK_T = "上午|早上|凌晨|中午|下午|晚上|午前|午後|午后", cjkH = (w, h) => /下午|午後|午后/.test(w) ? +h % 12 + 12 : w === "晚上" ? (+h % 12 ? +h % 12 + 12 : 0) : w === "中午" ? (+h < 11 ? +h + 12 : +h) : +h % 12;
const clock24 = s => String(s || "").replace(/[：]/g, ":").replace(new RegExp("(" + CJK_T + ")[^\\S\\n]*(\\d{1,2})[^\\S\\n]*[点點時时](?:[^\\S\\n]*(\\d{1,2})[^\\S\\n]*分?|(半))?", "g"), (_, w, h, m, x) => w + h + ":" + (x ? "30" : (m || "00").padStart(2, "0"))).replace(new RegExp("(" + CJK_T + ")[^\\S\\n]*(0?\\d|1[0-2]):([0-5]\\d)", "g"), (_, w, h, m) => String(cjkH(w, h)).padStart(2, "0") + ":" + m).replace(/\b([01]?\d|2[0-3])h([0-5]\d)\b/g, "$1:$2").replace(/\b([01]?\d|2[0-3])\.([0-5]\d)(?=\s*(?:น\.|[ap]\.?m\b))/gi, "$1:$2").replace(/(^|[^\d:.])(0?[1-9]|1[0-2])[^\S\n]*([ap])\.?m\b\.?/gi, "$1$2:00 $3m")
  .replace(/\b(0?\d|1[0-2]):([0-5]\d)(?::[0-5]\d)?[^\S\n]*([ap])\.?m\b\.?/gi, (_, h, m, p) => String(+h % 12 + (/p/i.test(p) ? 12 : 0)).padStart(2, "0") + ":" + m).replace(/(上午|早上|凌晨|下午|晚上|\b[ap]\.?m\.?)[^\S\n]*(0?\d|1[0-2]):([0-5]\d)(?![^\S\n]*[ap]\.?m\b)/gi, (_, w, h, m) => String(+h % 12 + (/下午|晚上|^p/i.test(w) ? 12 : 0)).padStart(2, "0") + ":" + m)
  .replace(/(\d{2}:\d{2})\s*[(（]\s*\1\s*[)）]/g, "$1");
const MON_TH = [["ม\\.?ค\\.?|มกราคม", 1], ["ก\\.?พ\\.?|กุมภาพันธ์", 2], ["มี\\.?ค\\.?|มีนาคม", 3], ["เม\\.?ย\\.?|เมษายน", 4], ["พ\\.?ค\\.?|พฤษภาคม", 5], ["มิ\\.?ย\\.?|มิถุนายน", 6],
  ["ก\\.?ค\\.?|กรกฎาคม", 7], ["ส\\.?ค\\.?|สิงหาคม", 8], ["ก\\.?ย\\.?|กันยายน", 9], ["ต\\.?ค\\.?|ตุลาคม", 10], ["พ\\.?ย\\.?|พฤศจิกายน", 11], ["ธ\\.?ค\\.?|ธันวาคม", 12]];
function fixYear(y) { if (!y) return 0; y = +y; if (y > 2400) return y - 543; if (y < 100) return y >= 50 ? 2500 + y - 543 : 2000 + y; return y; }
function guessYear(m, d, startISO) {   // ไม่มีปี: เลือกปีที่ใกล้วันเริ่มทริปที่สุด
  const s = parseISO(startISO || isoOf(new Date())), y0 = s.getFullYear();
  let best = y0, bd = 1e12;
  for (const y of [y0 - 1, y0, y0 + 1]) { const dd = Math.abs(new Date(y, m - 1, d) - s); if (dd < bd) { bd = dd; best = y; } }
  return best;
}
function findDates(t, startISO) {
  const out = [], taken = [];
  const add = (idx, len, y, m, d) => {
    if (taken.some(([a, b]) => idx < b && idx + len > a)) return;
    m = +m; d = +d; if (m < 1 || m > 12 || d < 1 || d > 31) return;
    y = fixYear(y) || guessYear(m, d, startISO);
    taken.push([idx, idx + len]); out.push({ pos: idx, iso: y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0") });
  };
  const run = (re, fn) => { let m; re.lastIndex = 0; while ((m = re.exec(t))) fn(m); };
  run(/(\d{4})\s*[-\/.年]\s*(\d{1,2})\s*[-\/.月]\s*(\d{1,2})\s*日?/g, m => add(m.index, m[0].length, m[1], m[2], m[3]));
  run(/(\d{1,2})\s*月\s*(\d{1,2})\s*日/g, m => add(m.index, m[0].length, 0, m[1], m[2]));
  run(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})\b/g, m => add(m.index, m[0].length, m[3], m[2], m[1]));
  const mon = "(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?";
  const yr = "((?:19|20|25)\\d{2})?";   // ปี ค.ศ./พ.ศ. เท่านั้น (กัน "02JAN 1045" อ่านเวลาเป็นปี)
  /* ตัวเลขหน้าชื่อเดือนที่เป็นนาที ("14:30 Jan 5" / "14:30⏎Jan 5") ไม่ใช่วันที่ */
  const isMin = m => t[m.index - 1] === ":" || (/^\d{1,2}[^\S\n]*\n/.test(m[0]) && /^[A-Za-z]+\.?\s*\d{1,2}(?!\d|:)/.test(t.slice(m.index).replace(/^\d{1,2}\s*/, "")));
  run(new RegExp("\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*" + mon + ",?\\s*" + yr, "gi"), m => isMin(m) || add(m.index, m[0].length, m[3], MON_EN.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, m[1]));
  run(new RegExp("\\b" + mon + "\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b,?\\s*" + yr, "gi"), m => add(m.index, m[0].length, m[3], MON_EN.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, m[2]));
  MON_TH.forEach(([src, mo]) => run(new RegExp("(\\d{1,2})\\s*(?:" + src + ")\\s*(\\d{4}|\\d{2}(?!\\d|:))?", "g"), m => add(m.index, m[0].length, m[2], mo, m[1])));
  return out.sort((a, b) => a.pos - b.pos);
}
function parseTicket(raw, startISO) {
  const t = clock24(raw).replace(/[：]/g, ":").replace(/[ 　]/g, " ").replace(/[－—–]/g, "-");
  const all = (re, fn) => { const r = []; let m; re.lastIndex = 0; while ((m = re.exec(t))) { const v = fn(m); if (v) r.push(v); } return r; };
  // เลขเที่ยวบิน (ตัวพิมพ์ใหญ่เท่านั้น กันคำอังกฤษทั่วไป)
  const seenNo = new Set();
  const fls = all(/\b([A-Z][A-Z0-9]|[0-9][A-Z])\s?(\d{2,4})\b/g, m => {
    const c = m[1], no = c + m[2];
    if (/^T\d$/.test(c) || NOT_AIRLINE.has(c) || (/\d/.test(c) && !ICAO[c])) return null;
    if (!ICAO[c] && /\s/.test(m[0])) return null;   // รหัสที่ไม่รู้จัก ต้องเขียนติดกัน เช่น ZZ123
    if (seenNo.has(no)) return null; seenNo.add(no);
    return { pos: m.index, no };
  });
  // สนามบิน: รหัส 3 ตัวที่รู้จัก + ชื่อสนามบิน แล้วรวมตัวซ้ำที่อยู่ติดกัน
  let aps = all(/\b([A-Z]{3})\b/g, m => AIRPORTS[m[1]] ? { pos: m.index, c: m[1] } : null);
  AP_ALIAS.forEach(([re, c]) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) aps.push({ pos: m.index, c }); });
  aps.sort((a, b) => a.pos - b.pos);
  const apsRaw = aps.slice();
  aps = aps.filter((a, i) => !(i > 0 && aps[i - 1].c === a.c && a.pos - aps[i - 1].pos < 60));
  let times = all(/(^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g, m => ({ pos: m.index + m[1].length, v: m[2].padStart(2, "0") + ":" + m[3] }));
  if (!times.length) times = all(/\b([01]\d|2[0-3])([0-5]\d)\b/g, m => ({ pos: m.index, v: m[1] + ":" + m[2] }));   // แบบระบบสายการบิน "1045 1430"
  const dates = findDates(t, startISO);
  const terms = all(/(?:Terminal|อาคาร(?:ผู้โดยสาร)?(?:ที่)?|航站楼|航站樓)\s*(?:T\s?)?([A-Z]?\d{1,2}[A-Z]?)|\bT\s?([1-9][A-Z]?)\b/gi, m => ({ pos: m.index, v: "T" + String(m[1] || m[2]).toUpperCase().replace(/^T/, "") }));
  const gates = all(/(?:Gate|เกต|เกท|ประตูขึ้นเครื่อง|登机口|登機口)\s*(?:No\.?)?\s*:?\s*([A-Z]?\d{1,3}[A-Z]?)\b/gi, m => ({ pos: m.index, v: m[1].toUpperCase() }));
  const seats = all(/(?:Seat|ที่นั่ง|座位号?)\s*(?:No\.?)?\s*:?\s*(\d{1,2}[A-K])\b/gi, m => ({ pos: m.index, v: m[1].toUpperCase() }));
  const pnrs = all(/(?:PNR|Booking\s*(?:Ref(?:erence)?|Code|No\.?)|Reservation\s*(?:Code|No\.?)|Confirmation\s*(?:Code|No\.?|Number)?|Record\s*Locator|รหัส(?:การ)?จอง|หมายเลขการจอง|รหัสอ้างอิง|订座记录(?:编号)?|预订编号|PNR码)\s*(?:#|No\.?|number)?\s*:?\s*([A-Z0-9]{6})\b/gi, m => /[A-Z]/.test(m[1]) && m[1] === m[1].toUpperCase() ? m[1] : null);

  // จับคู่สนามบินเป็นช่วงบิน
  const n = fls.length || (aps.length >= 2 ? 1 : 0); if (!n) return [];
  const legs = [];
  for (let i = 0; i < n; i++) {
    const ia = aps.length === n + 1 ? i : aps.length >= 2 * n ? 2 * i : i;
    legs.push({ f: fls[i], a: aps[ia], b: aps[ia + 1], ia });
  }
  // อาคารเป็นของสนามบินที่ถูกพูดถึงก่อนหน้าใกล้สุด (เช่น "BKK Suvarnabhumi T1", "双流国际机场T2", "(SZX) อาคาร 3")
  const termOf = idx => {
    const m = aps[idx]; if (!m) return "";
    const end = aps[idx + 1] ? aps[idx + 1].pos : Infinity;
    const x = terms.find(t => {
      if (t.pos < m.pos || t.pos >= end) return false;
      const own = apsRaw.filter(p => p.pos <= t.pos).pop();
      return own && own.c === m.c && t.pos - own.pos < 90;
    });
    return x ? x.v : "";
  };
  /* วันที่ของแต่ละเที่ยว: ตั๋วเขียนวันไว้ก่อนหรือหลังเลขไฟลต์แบบเดียวกันทั้งใบ ดูทั้งใบก่อนแล้วค่อยจับคู่ (ไม่งั้นขากลับได้วันของขาไป) */
  const legDates = (() => {
    if (fls.length < 2 || !dates.length) return null;
    const ds = dates.slice().sort((a, b) => a.pos - b.pos), line = (a, b) => !t.slice(Math.min(a, b), Math.max(a, b)).includes("\n");
    const aft = fls.map((f, i) => ds.find(d => d.pos > f.pos && (!fls[i + 1] || d.pos < fls[i + 1].pos))), bef = fls.map((f, i) => ds.filter(d => d.pos < f.pos && (!i || d.pos > fls[i - 1].pos)).pop());
    const full = l => l.every(Boolean), same = l => l.filter((d, i) => line(d.pos, fls[i].pos)).length, dist = l => l.reduce((s, d, i) => s + Math.abs(d.pos - fls[i].pos), 0);
    if (full(aft) && full(bef)) return same(aft) !== same(bef) ? (same(aft) > same(bef) ? aft : bef) : dist(aft) <= dist(bef) ? aft : bef;
    return full(aft) ? aft : full(bef) ? bef : null;
  })();
  const near = (list, pos, max, used) => { let best = null, bd = max; list.forEach(x => { const d = Math.abs(x.pos - pos); if (d < bd && !(used && used.has(x))) { bd = d; best = x; } }); return best; };
  const usedT = new Set();
  return legs.map(({ f, a, b, ia }, i) => {
    const r = { no: f ? f.no : "", from: a ? a.c : "", to: b ? b.c : "", dep: "", arr: "", date: "", termD: "", termA: "", gate: "", seat: "", pnr: pnrs[0] || "" };
    if (times.length === 2 * n) { r.dep = times[2 * i].v; r.arr = times[2 * i + 1].v; }
    else if (times.length === n) r.dep = times[i].v;
    else {
      const d = a && near(times, a.pos, 90, usedT); if (d) { r.dep = d.v; usedT.add(d); }
      const e = b && near(times, b.pos, 90, usedT); if (e) { r.arr = e.v; usedT.add(e); }
    }
    const anchor = Math.min(...[f && f.pos, a && a.pos].filter(x => x != null));
    const before = dates.filter(d => d.pos <= anchor + 20);
    r.date = (legDates ? legDates[i] : before.length ? before[before.length - 1] : dates[0] || {}).iso || "";
    r.termD = termOf(ia); r.termA = termOf(ia + 1);
    const g = gates.length === 1 ? gates[0] : near(gates, f ? f.pos : anchor, 200); if (g) r.gate = g.v;
    const s = seats.length === n ? seats[i] : n === 1 ? seats[0] : null; if (s) r.seat = s.v;   // ที่นั่งไม่ครบทุกเที่ยว = ไม่เดา
    return r;
  });
}

/* ---------- การ์ดไฟลต์ ---------- */
/* v145: รหัสจองอยู่ในหน้า "การจอง" (เครื่องนี้เท่านั้น) ไม่เก็บใน S.flights ซึ่งซิงก์กับบัญชี · f.pnr มีได้แค่ชั่วคราวก่อนบันทึก (rpScrub ใน rsv-plan.js ย้ายให้) */
const flPnr = f => { if (!f || f.pnr) return (f && f.pnr) || ""; const id = typeof rpRsvOf === "function" ? rpRsvOf(f) : ""; return id ? (rsvLoad().find(r => r.id === id) || {}).code || "" : ""; };
const flNextDay = f => /^\d{1,2}:\d{2}$/.test(f.dep || "") && /^\d{1,2}:\d{2}$/.test(f.arr || "") && f.arr.padStart(5, "0") < f.dep.padStart(5, "0");   // ถึงก่อนเวลาออก = ถึงวันถัดไป
function flightCardHTML(f, i) {
  const ppl = typeof crewPeopleHTML === "function" ? crewPeopleHTML(f) : "";   // v151: มากกว่าหนึ่งคน = ที่นั่ง/รหัสแยกรายคนใต้การ์ด
  const meta = [["อาคาร", f.termD], ["เกต", f.gate]].concat(ppl ? [] : [["ที่นั่ง", f.seat], ["รหัสจอง", flPnr(f)]]).map(([k, v]) => `<span><i>${k}</i>${v ? esc(v) : "–"}</span>`).join("");
  return `<div class="fl">
    <div class="fl-h"><span class="fl-no">✈ ${esc(f.no || "ไม่มีเลขไฟลต์")}</span><span class="fl-d">${esc(flDateLabel(f.date))}</span></div>
    <div class="fl-r"><div class="fl-ap"><b>${esc(f.from || "?")}</b><span class="fl-t">${esc(f.dep || "--:--")}</span><span class="fl-n">${esc(apName(f.from))}</span></div>
      <div class="fl-ar" aria-hidden="true"><span>✈</span></div>
      <div class="fl-ap r"><b>${esc(f.to || "?")}</b><span class="fl-t">${esc(f.arr || "--:--")}${flNextDay(f) ? " +1" : ""}</span><span class="fl-n">${esc(apName(f.to))}${f.termA ? " · " + esc(f.termA) : ""}</span></div></div>
    <div class="fl-m${ppl ? " two" : ""}">${meta}</div>${ppl}
    <div class="acts">${f.no ? (flDaysTo(f.date) > 1
      ? `<button class="btn sm primary" style="--c:var(--sky)" data-flst="${i}">📡 สถานะไฟลต์ ${esc(flDateLabel(f.date))}</button>`
      : `<a class="btn sm primary" style="--c:var(--sky)" href="${esc(flUrlFA(f.no))}" target="_blank" rel="noopener">📡 เกต/สถานะสด${f.date ? " " + esc(flDateLabel(f.date)) : ""}</a><a class="btn sm ghost" href="${esc(flUrlFR(f.no))}" target="_blank" rel="noopener">Flightradar24</a>`) : ""}${typeof stReadOnly === "function" && stReadOnly() ? "" : `<button class="btn sm ghost" data-fledit="${i}">แก้ไข</button>${typeof crewPeopleHTML === "function" ? `<button class="btn sm ghost" data-fladdp="${i}">👤 + คนที่บินด้วย</button>` : ""}`}</div>
  </div>`;
}
const FL_NOTE = `<p class="mut" style="margin:6px 2px 0;font-size:15px">เกตมักประกาศไม่กี่ชั่วโมงก่อนบินและเปลี่ยนได้ ให้กดเช็กสถานะสดก่อนไปสนามบิน (ต้องมีเน็ต) แล้วแก้เกตในการ์ดเก็บไว้ดูตอนออฟไลน์</p>`;
function flightsForDay(i) { const iso = tripISO(i); return S.flights.map((f, k) => ({ f, k })).filter(x => x.f.date === iso).sort((a, b) => flSort(a.f, b.f)); }
/* แผนที่บินแบบย่อจากการ์ดไฟลต์ของวัน (ใช้กับวันที่แผนที่หลักเป็นแผนที่ถนน เช่น เที่ยวในเมืองแล้วบินออกตอนเย็น) */
function dayFlightMapHTML(i) {
  const fl = flightsForDay(i).map(x => x.f).filter(f => apLL(f.from) && apLL(f.to)); if (!fl.length) return "";
  const seq = [];
  fl.forEach(f => {
    const last = seq[seq.length - 1];
    if (!last || last.code !== f.from) seq.push({ kind: "air", code: f.from, name: apName(f.from), ll: apLL(f.from) });
    seq.push({ kind: "air", code: f.to, name: apName(f.to), ll: apLL(f.to), leg: "flight", legText: f.no || "" });
  });
  return `<div class="mapwrap flat fl-map">${flightMapSVG(S.days[i], seq, false)}</div>`;
}
function flLayoverMinutes(a, b) {
  if (!a || !b || !a.to || !b.from || a.to !== b.from || !a.arr || !b.dep) return null;
  const parseM = s => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const t1 = parseM(a.arr), t2 = parseM(b.dep); if (t1 == null || t2 == null) return null;
  let dayDiff = 0;
  if (a.date && b.date && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) {
    const d1 = Date.UTC(+a.date.slice(0, 4), +a.date.slice(5, 7) - 1, +a.date.slice(8));
    const d2 = Date.UTC(+b.date.slice(0, 4), +b.date.slice(5, 7) - 1, +b.date.slice(8));
    dayDiff = Math.round((d2 - d1) / 864e5);
  }
  if (dayDiff < 0 || dayDiff > 2) return null;
  let diff = dayDiff * 1440 + t2 - t1; if (dayDiff && flNextDay(a)) diff -= 1440;   // ขาแรกถึงวันถัดไป
  return diff >= 0 && diff <= 1440 ? diff : null;
}
/* v143: ขาที่ AI แยกได้แต่ในรูปไม่มีสนามบิน/เวลาช่วงต่อเครื่อง = บอกว่าขาดอะไร */
function flGapHTML(a, b) {
  if (!a || !b || (!a.no && !b.no) || !a.from || !b.to || (a.date && b.date && a.date !== b.date && b.date !== rpNext(a.date))) return "";
  const via = a.to && b.from && a.to === b.from, open = !a.to && !b.from, half = !!a.to !== !!b.from;
  if (!via && !open && !half) return "";
  const miss = [via ? "" : "สนามบินต่อเครื่อง", a.arr ? "" : "เวลาถึง", b.dep ? "" : "เวลาออกต่อ"].filter(Boolean); if (!miss.length || a.from === b.to) return "";
  return `<div class="fl-trans gap" role="note">⚠️ ช่วงต่อเครื่องยังขาด ${miss.join(" · ")} กรอกเพิ่ม หรือส่งรูปหน้ารายละเอียดเที่ยวบินที่เห็นทุกขา</div>`;
}
/* v143: รวมขาบินจากหลายรูป/หลายแหล่ง: เลขไฟลต์+วันเดียวกัน = ขาเดิม เติมช่องที่ว่าง แล้วเรียงตามวัน (ลำดับในวันเดียวกันคงตามตั๋ว) */
function flMergeLegs(list) {
  const out = [];
  list.forEach(f => { const o = f.no && out.find(x => x.no === f.no && !(x.pnr && f.pnr && x.pnr !== f.pnr) && (!x.date || !f.date || x.date === f.date)); if (!o) return void out.push(Object.assign({}, f)); if (o.seat && f.seat && !o.seat.split(",").includes(f.seat)) o.seat += "," + f.seat; if (o.note && f.note) o.note = rsvNoteJoin(o.note, f.note); Object.keys(f).forEach(k => { if (!o[k] && f[k]) o[k] = f[k]; }); });
  out.forEach((f, i) => { const n = out[i + 1]; if (!n || f.date !== n.date) return; if (f.to && !n.from && n.no) n.from = f.to; else if (!f.to && n.from && f.no) f.to = n.from; });
  return out.map((f, i) => [f, i]).sort((a, b) => (a[0].date || "9").localeCompare(b[0].date || "9") || a[1] - b[1]).map(x => x[0]);
}
/* ช่องที่ว่างของขาบิน เติมจากรายการจองที่บันทึกไว้แล้ว (ไฟลต์+วันเดียวกัน) */
function flFillFromRsv(list) {
  const rs = typeof rsvLoad === "function" ? rsvLoad().filter(r => r.type === "flight") : [], up = s => String(s || "").toUpperCase().replace(/\s+/g, "");
  return list.map(f => { const r = f.no && rs.find(x => up(x.no) === f.no && x.date === f.date); if (!r) return f; const o = Object.assign({}, f); [["from", up(r.from)], ["to", up(r.to)], ["dep", r.time], ["arr", r.endTime], ["pnr", r.code]].forEach(([k, v]) => { if (!o[k] && v) o[k] = v; }); return o; });
}
function flLayoverHTML(a, b) {
  const gap = flGapHTML(a, b);
  if (gap) return gap;
  if (!a || !b || !a.to || !b.from || a.to !== b.from) return "";
  const mins = flLayoverMinutes(a, b);
  if (a.date && b.date && a.date !== b.date && mins == null) return "";
  const dur = mins != null ? (mins >= 60 ? Math.floor(mins / 60) + " ชม." + (mins % 60 ? " " + (mins % 60) + " นาที" : "") : mins + " นาที") : "";
  const short = mins != null && mins < 90;
  return `<div class="fl-trans${short ? " warn" : ""}">🔄 ต่อเครื่องที่ ${esc(apName(a.to))} (${esc(a.to)})${dur ? " · รอ " + dur : ""}${short ? " · ⚠️ เวลาต่อเครื่องสั้น" : ""}</div>`;
}
function flListWithLayoverHTML(list) {
  return list.map((x, i) => (i > 0 ? flLayoverHTML(list[i - 1].f, x.f) : "") + flightCardHTML(x.f, x.k)).join("");
}
function flSyncToRsv(flights, opt) {
  if (!Array.isArray(flights) || !flights.length || typeof rsvLoad !== "function" || typeof rsvClean !== "function" || typeof rsvSave !== "function") return 0;
  const curList = rsvLoad(), next = curList.slice(); let added = 0;
  const up = s => String(s || "").toUpperCase().replace(/\s+/g, ""), clash = (r, f) => f.pnr && r.code && up(r.code) !== up(f.pnr);
  flights.forEach(f => {
    if (!f || (!f.no && !f.from && !f.to)) return;
    const own = f.id && (S.flights.find(x => x.id === f.id) || {}).rsv, o = own && next.find(r => r.id === own) || next.find(r => r.type === "flight" && r.date === (f.date || "") && (f.no ? up(r.no) === up(f.no) : !r.no && up(r.from) === up(f.from) && up(r.to) === up(f.to) && !(r.time && f.dep && r.time !== f.dep)) && !clash(r, f));
    if (o) {   // เที่ยวเดิม: แก้ตามที่กรอก · ช่องว่างไม่ทับ เว้นแต่แก้จากเที่ยวเดิมโดยตรง
      const was = JSON.stringify(o); [["no", f.no], ["date", f.date], ["from", f.from], ["to", f.to], ["time", f.dep], ["endTime", f.arr]].forEach(([k, v]) => { if (v || own) o[k] = v || ""; }); if (f.pnr) o.code = f.pnr;
      if (f.seat && !own) { const has = String(o.note || ""), tok = has.toUpperCase().split(/[^A-Z0-9]+/), add = f.seat.split(",").filter(x => !tok.includes(x)); if (add.length) rsvSetSeat(o, [rsvSeatOf(o), ...add].filter(Boolean).join(",")); }   // คนที่สองในรหัสเดียวกัน
      if (o.status === "cancel") o.status = "ok";   // เอาตั๋วใบนี้กลับมาใส่ใหม่ = ไม่ยกเลิกแล้ว
      if (JSON.stringify(o) !== was) added++; return;
    }
    const item = { id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: "flight", status: "ok", airline: f.airline || "", no: f.no || "", from: f.from || "", to: f.to || "", date: f.date || "", time: f.dep || "", endTime: f.arr || "", code: f.pnr || "", bag: f.bag || "", note: [f.termD ? "อาคารออก " + f.termD : "", f.termA ? "อาคารถึง " + f.termA : "", f.gate ? "เกต " + f.gate : ""].filter(Boolean).join(" · ") }; rsvSetSeat(item, f.seat);
    next.push(...rsvClean([item])); added++;
  });
  if (added && !rsvSave(next, opt)) return -1;
  return added;
}
function dayFlightsHTML(i, withMap) {
  const list = flightsForDay(i), pals = typeof crewFlightsHTML === "function" ? crewFlightsHTML(tripISO(i)) : ""; if (!list.length) return pals;
  return `<div class="section-title">เที่ยวบินวันนี้</div>${withMap ? dayFlightMapHTML(i) : ""}${flListWithLayoverHTML(list)}${FL_NOTE}${pals}`;
}
function flightsSectionHTML() {
  const list = S.flights.map((f, k) => ({ f, k })).sort((a, b) => flSort(a.f, b.f)), ro = typeof stReadOnly === "function" && stReadOnly();
  return `<div class="section-title">เที่ยวบิน</div>
    ${list.length ? flListWithLayoverHTML(list) + FL_NOTE : `<div class="card"><div class="panel"><p class="mut" style="margin:0">ยังไม่มีเที่ยวบิน${ro ? "" : " ส่งรูปตั๋ว (เลือกหลายขาต่อเครื่องได้) วางข้อความ หรือเพิ่มเองได้เลย"}</p></div></div>`}${typeof crewFlightsHTML === "function" ? crewFlightsHTML() : ""}
    ${ro ? "" : `<div class="acts" style="margin:10px 2px 0;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านจากรูปตั๋ว<input type="file" accept="image/*" multiple hidden data-flphoto="1"></label><button class="btn" data-flimp="1">📋 วางข้อความตั๋ว</button><button class="btn" data-fladd="1">+ เพิ่มเที่ยวบินเอง</button></div>
    <p class="mut" style="font-size:var(--f15,15px);margin:6px 2px 0;line-height:1.5">Google Gemini AI Free Tier (อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ระบบพยายามลบรูปหลังอ่านเสร็จ · ควรปิดบังข้อมูลสำคัญก่อนส่ง (<a href="privacy.html">นโยบายความเป็นส่วนตัว</a>)</p>`}`;
}

/* ---------- ฟอร์ม ---------- */
const FL_FIELDS = [["no", "เลขไฟลต์", "เช่น TG614", "text"], ["date", "วันที่", "", "date"], ["from", "ต้นทาง (รหัส 3 ตัว)", "BKK", "text"], ["to", "ปลายทาง", "CAN", "text"],
  ["dep", "ออก", "", "time"], ["arr", "ถึง", "", "time"], ["termD", "อาคารขาออก", "เช่น T1", "text"], ["gate", "เกต", "", "text"], ["seat", "ที่นั่ง", "", "text"], ["pnr", "รหัสจอง", "", "text"]];
function flFieldsHTML(f, p, skip) {
  return `<div class="fl-grid">${FL_FIELDS.filter(([k]) => !(skip || []).includes(k)).map(([k, l, ph, ty]) => `<label><span>${l}</span><input class="fld" data-k="${k}" id="${p}-${k}" type="${ty}" value="${esc(f[k] || "")}" placeholder="${esc(ph)}" ${ty === "text" ? 'autocapitalize="characters" autocomplete="off"' : ""}></label>`).join("")}</div>`;
}
function flRead(box) {
  const f = {}; box.querySelectorAll("input[data-k]").forEach(x => { f[x.dataset.k] = x.value.trim(); });
  ["from", "to"].forEach(k => { if (f[k] && !/^[A-Za-z]{3}$/.test(f[k]) && typeof aiqIataList === "function") f[k] = aiqIataList(f[k])[0] || f[k]; });   // พิมพ์ชื่อเมือง/สนามบิน = แปลงเป็นรหัส
  ["no", "from", "to", "termD", "gate", "seat", "pnr"].forEach(k => { f[k] = (f[k] || "").toUpperCase().replace(/\s+/g, ""); });
  return f;
}
const ADDDAY_HTML = `<label class="chk" style="margin-top:10px"><input type="checkbox" id="fl-day" checked><span>ใส่สนามบินลงแผนของวันบินด้วย (ขึ้นแผนที่วันบิน)</span></label>`;
function flPhotoErrMsg(code) {
  if (code === "gated") return "การให้ AI อ่านรูปตั๋วเป็นฟีเจอร์สมาชิก ดูสิทธิ์ได้ที่หน้า AI หรือกรอกเองได้";
  if (code === "offline") return "ตอนนี้ไม่มีเน็ต AI อ่านรูปไม่ได้ ลองวางข้อความตั๋วหรือเพิ่มเอง";
  if (code === "sign_in") return "ต้องเข้าสู่ระบบบัญชีก่อนส่งรูปให้ AI อ่าน";
  if (typeof AIQ_ERR !== "undefined" && AIQ_ERR[code]) return AIQ_ERR[code];
  if (typeof JOB_ERR === "function" && code === "not_a_ticket") return JOB_ERR(code);
  return "AI อ่านรูปตั๋วไม่สำเร็จ ลองรูปที่ชัดขึ้นหรือวางข้อความตั๋วแทน";
}
async function flReadPhotosDialog(files, existingLegs, existingJids) {
  if (typeof aiqReadTicketPhotos !== "function") return toast("ระบบ AI ยังไม่พร้อม");
  if (typeof gated === "function" && gated("ai")) { dlg(`<h3 style="margin-top:0">🔒 ฟีเจอร์สำหรับสมาชิก</h3><div class="warn" role="alert">${esc(flPhotoErrMsg("gated"))}</div><div class="acts" style="margin-top:12px"><button class="btn primary" id="flp-ai" style="--c:var(--accent)">ดูสิทธิ์สมาชิก</button><button class="btn" id="flp-man">วางข้อความ / กรอกเอง</button></div>`); $("#flp-ai").onclick = () => { $("#dlg").close(); show("ai"); }; $("#flp-man").onclick = () => flightImport(existingLegs, existingJids); return; }
  let stopped = false;
  dlg(`<h3 style="margin-top:0">📷 Gemini กำลังอ่านรูปตั๋ว</h3><div class="ai-wait" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="flp-sub">กำลังย่อรูปและส่ง…</span></div><p class="mut" style="font-size:15px;margin:10px 0 0;line-height:1.55">ปกติราว 5–30 วินาที (Google Gemini AI Free Tier — อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ส่งหลายรูปได้ · ระบบพยายามลบรูปหลังอ่านเสร็จ · <a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p><div class="acts" style="margin-top:12px"><button class="btn" id="flp-x">ยกเลิก</button></div>`);
  $("#flp-x").onclick = () => { stopped = true; $("#dlg").close(); };
  try {
    const res = await aiqReadTicketPhotos(files, { onStatus: t => { const el = document.getElementById("flp-sub"); if (el) el.textContent = t; }, shouldStop: () => stopped || !document.getElementById("flp-sub") });
    if (res.stopped) return;
    const newLegs = res.items.filter(x => x.type === "flight");
    const merged = flFillFromRsv(flMergeLegs((existingLegs || []).concat(newLegs)));
    const jids = (existingJids || []).concat(res.jids || []);
    if (!newLegs.length) {
      const other = res.items.find(x => x.type !== "flight");
      if (other && typeof bookReadDialog === "function") {
        toast("รูปนี้ไม่ใช่ตั๋วเครื่องบิน เปิดในหน้าอ่านใบจองให้แล้ว");
        return bookReadDialog({ items: res.items, jids });
      }
      dlg(`<h3 style="margin-top:0">ไม่พบข้อมูลเที่ยวบินในรูป</h3><div class="warn" role="alert">${esc(aiqPhotoSummary(res) || "ลองถ่ายให้ชัดเห็นเลขไฟลต์ สนามบิน และเวลา หรือเพิ่มเอง")}</div><div class="acts" style="margin-top:12px"><button class="btn primary" id="flp-man" style="--c:var(--accent)">วางข้อความ / กรอกเอง</button><button class="btn" id="flp-x">ปิด</button></div>`);
      $("#flp-man").onclick = () => flightImport(existingLegs, jids);
      $("#flp-x").onclick = () => $("#dlg").close();
      return;
    }
    flightImport(merged, jids, aiqPhotoSummary(res));
  } catch (e) {
    if (stopped) return;
    const code = (e && e.code) || "failed";
    dlg(`<h3 style="margin-top:0">อ่านรูปตั๋วไม่ได้</h3><div class="warn" role="alert">${esc(flPhotoErrMsg(code))}</div><div class="acts" style="margin-top:12px">${code === "sign_in" ? `<button class="btn primary" id="flp-acct" style="--c:var(--accent)">ไปหน้าบัญชี</button>` : ""}<button class="btn" id="flp-man">วางข้อความ / กรอกเอง</button><button class="btn" id="flp-x">ปิด</button></div>`);
    const ga = $("#flp-acct"); if (ga) ga.onclick = () => { $("#dlg").close(); show("acct"); };
    $("#flp-man").onclick = () => flightImport(existingLegs, existingJids);
    $("#flp-x").onclick = () => $("#dlg").close();
  }
}
document.addEventListener("change", e => {
  const inp = e.target; if (!inp || !inp.matches || !inp.matches("input[data-flphoto]")) return;
  const files = inp.files ? Array.from(inp.files) : []; inp.value = "";
  if (files.length) flReadPhotosDialog(files);
});
function flightForm(i) {
  const editing = i != null, f = editing ? Object.assign({}, S.flights[i], { pnr: flPnr(S.flights[i]) }) : {};
  const many = editing && typeof crewMine === "function" && crewMine(S.flights[i]).length > 1;   // หลายคน: ที่นั่ง/รหัสเป็นของแต่ละคน แก้ที่การจองของคนนั้น
  let extra = editing ? [] : [];
  const draw = () => {
    dlg(`<h3 style="margin-top:0">${editing ? "แก้ไขเที่ยวบิน" : "เพิ่มเที่ยวบิน"}</h3>${many ? `<p class="mut" style="margin:0 0 10px;font-size:15px">วัน เวลา และเลขไฟลต์ที่แก้ตรงนี้ ใช้กับทุกคนในเที่ยวนี้ · ที่นั่ง รหัสจอง หรือเปลี่ยนแค่คนเดียว ให้แตะชื่อคนนั้นในการ์ดเที่ยวบิน</p>` : ""}<div id="fl-one">${flFieldsHTML(f, "fo", many ? ["seat", "pnr"] : [])}</div><div id="fl-extra">${extra.map((x, k) => `<div class="fl-pick" data-ex="${k}" style="margin-top:10px"><div class="wz-fl-h"><b>🔄 ขาต่อเครื่อง ${k + 2}</b><button type="button" class="btn sm ghost" data-exrm="${k}" aria-label="ลบขาต่อเครื่อง">✕</button></div>${flFieldsHTML(x, "fx" + k)}</div>`).join("")}</div>${editing ? "" : `<div class="acts" style="margin-top:8px"><button type="button" class="btn sm" id="fl-addleg">🔄 + เพิ่มขาต่อเครื่อง</button></div>${ADDDAY_HTML}`}
      <div class="acts" style="margin-top:12px"><button class="btn primary" id="fl-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="fl-x">ยกเลิก</button>${editing ? `<button class="btn ghost" id="fl-del" style="color:var(--danger)">ลบ</button>` : ""}</div>`);
    $("#fl-x").onclick = () => $("#dlg").close();
    if (editing) $("#fl-del").onclick = () => flightRemoveAsk(i);
    const addL = $("#fl-addleg");
    if (addL) addL.onclick = () => {
      Object.assign(f, flRead($("#fl-one")));
      extra = [...document.querySelectorAll("#fl-extra [data-ex]")].map(flRead);
      const last = extra.length ? extra[extra.length - 1] : f;
      extra.push({ no: "", date: last.date || "", from: last.to || "", to: "", dep: "", arr: "", termD: "", gate: "", seat: "", pnr: last.pnr || "" });
      draw();
    };
    document.querySelectorAll("#fl-extra [data-exrm]").forEach(b => b.onclick = () => {
      Object.assign(f, flRead($("#fl-one")));
      extra = [...document.querySelectorAll("#fl-extra [data-ex]")].map(flRead);
      extra.splice(+b.dataset.exrm, 1); draw();
    });
    $("#fl-ok").onclick = () => {
      const n = flRead($("#fl-one")); if (many) { n.seat = S.flights[i].seat || ""; delete n.pnr; } if (!n.no && !n.from) return toast("ใส่เลขไฟลต์หรือต้นทาง");
      const rid = editing && typeof rpRsvOf === "function" ? rpRsvOf(S.flights[i]) : "", editF = editing ? S.flights[i] : null;
      const keep = k => editing && n[k] === String(editF[k] || "").toUpperCase().replace(/\s+/g, ""), ae = apErr(keep("from") ? "" : n.from, keep("to") ? "" : n.to); if (ae) return toast(ae);
      const k0 = editing ? { no: editF.no, date: editF.date, from: editF.from, to: editF.to, dep: editF.dep } : null;
      if (editing) flApply(S.flights[i], n);
      if (rid) rpFlightBack([[rid, editF, k0]], !many);
      if (editing && typeof rpMergeSame === "function") rpMergeSame();
      if (editing && typeof rpResort === "function") rpResort();   // แก้ที่นี่ = รายการจองของเที่ยวนี้แก้ตาม
      const allLegs = editing ? [n] : [n].concat([...document.querySelectorAll("#fl-extra [data-ex]")].map(flRead).filter(x => x.no || x.from));
      const ax = editing ? "" : allLegs.map(x => apErr(x.from, x.to)).find(Boolean); if (ax) return toast(ax);
      const added = editing ? 0 : flSaveBoth(allLegs, $("#fl-day").checked, true); if (added < 0) return;
      save(); $("#dlg").close(); renderAll(); toast(allLegs.length > 1 ? `บันทึก ${allLegs.length} ขา` + (added ? " และใส่ลงวันบินแล้ว" : "") : added ? "บันทึกแล้ว และใส่สนามบินลงวันบิน" : "บันทึกแล้ว");
    };
  };
  draw();
}
function flightImport(preloadedLegs, jids, notice) {
  let legs = Array.isArray(preloadedLegs) ? preloadedLegs.slice() : [], usedJids = Array.isArray(jids) ? jids.slice() : [];
  dlg(`<h3 style="margin-top:0">อ่านจากตั๋ว</h3>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านจากรูปตั๋ว (เลือกได้หลายรูป)<input type="file" accept="image/*" multiple id="fl-img" hidden></label><button class="btn" id="fl-x">ปิด</button></div>
    <p class="mut" style="margin:0 0 8px;font-size:15px;line-height:1.5">รองรับตั๋วที่มีต่อเครื่อง: ส่งรูปตั๋วให้ Google Gemini AI Free Tier อ่าน (ราว 5–30 วินาที · ระบบพยายามลบรูปหลังอ่านเสร็จ · อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้ ควรปิดบังข้อมูลสำคัญก่อนส่ง · <a href="privacy.html">นโยบายความเป็นส่วนตัว</a>) หรือวางข้อความตั๋วด้านล่าง (อ่านในเครื่อง ไม่ส่งออก)</p>
    <details${legs.length ? "" : ""} style="margin-bottom:8px"><summary class="mut" style="cursor:pointer;font-size:15px;min-height:44px;display:flex;align-items:center">วิธีคัดลอกข้อความจากรูปตั๋ว (ถ้าไม่ใช้รูป)</summary><ol class="fl-how" style="margin-top:6px">${TICKET_HOW}</ol></details>
    <textarea class="note-box" id="fl-txt" placeholder="วางข้อความจากตั๋วที่นี่"></textarea>
    <div class="acts" style="margin-top:10px"><button class="btn" id="fl-go">อ่านข้อความ (ในเครื่อง)</button></div>
    <div id="fl-res"></div>`);
  $("#fl-x").onclick = () => $("#dlg").close();
  const readCurrent = () => [...document.querySelectorAll("#fl-res .fl-pick")].map(el => ({ f: flRead(el), use: el.querySelector(".fl-use").checked }));
  const drawLegs = (msg) => {
    const box = $("#fl-res"); if (!box) return;
    if (!legs.length) { box.innerHTML = msg ? `<div class="warn" style="margin-top:12px">${esc(msg)}</div>` : ""; return; }
    box.innerHTML = `${msg ? `<div class="warn" style="margin-top:10px">${esc(msg)}</div>` : ""}<p style="margin:14px 0 6px;font-weight:500">พบ ${legs.length} เที่ยวบิน ตรวจและแก้ให้ถูกก่อนบันทึก</p>
      ${legs.map((f, k) => `${k > 0 ? flLayoverHTML(legs[k - 1], f) : ""}<div class="fl-pick" data-r="${k}"><div class="wz-fl-h"><label class="chk" style="margin:0"><input type="checkbox" class="fl-use" checked><span><b>${esc(f.no || "เที่ยวบิน " + (k + 1))}</b> ${esc(f.from || "?")} → ${esc(f.to || "?")}</span></label>${legs.length > 1 ? `<button type="button" class="btn sm ghost" data-flx="${k}" aria-label="ลบขานี้">✕</button>` : ""}</div>${flFieldsHTML(f, "fr" + k)}</div>`).join("")}
      <div class="acts" style="margin-top:8px;flex-wrap:wrap"><button type="button" class="btn sm" id="fl-addtrans">🔄 + เพิ่มขาต่อเครื่อง</button><label class="btn sm" style="cursor:pointer">📷 เพิ่มรูปอีกขา<input type="file" accept="image/*" multiple id="fl-img-more" hidden></label></div>
      ${ADDDAY_HTML}
      <label class="chk" style="margin-top:6px"><input type="checkbox" id="fl-rsv" checked><span>เก็บในแท็บ "การจอง" ด้วย (ซิงก์บัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ · ไม่ติ๊ก = ไม่เก็บรหัสจอง)</span></label>
      <div class="acts" style="margin-top:12px"><button class="btn primary" id="fl-save" style="--c:var(--accent)">บันทึกทั้งหมด (${legs.length} ขา)</button></div>`;
    box.querySelectorAll("[data-flx]").forEach(b => b.onclick = () => {
      const curL = readCurrent().map(x => x.f); curL.splice(+b.dataset.flx, 1); legs = curL; drawLegs();
    });
    $("#fl-addtrans").onclick = () => {
      const curL = readCurrent().map(x => x.f), last = curL[curL.length - 1] || {};
      curL.push({ no: "", date: last.date || "", from: last.to || "", to: "", dep: "", arr: "", termD: "", gate: "", seat: "", pnr: last.pnr || "" });
      legs = curL; drawLegs();
    };
    const moreImg = $("#fl-img-more");
    if (moreImg) moreImg.onchange = e => {
      const fs = e.target.files ? Array.from(e.target.files) : []; e.target.value = "";
      if (fs.length) flReadPhotosDialog(fs, readCurrent().map(x => x.f), usedJids);
    };
    $("#fl-save").onclick = () => {
      const picked = readCurrent().filter(x => x.use).map(x => x.f).filter(f => f.no || f.from);
      if (!picked.length) return toast("ยังไม่ได้เลือกเที่ยวบิน");
      const ax = picked.map(x => apErr(x.from, x.to)).find(Boolean); if (ax) return toast(ax);
      const added = flSaveBoth(picked, $("#fl-day").checked, !!($("#fl-rsv") && $("#fl-rsv").checked)); if (added < 0) return;
      if (usedJids.length && typeof rvaiCleanup === "function") usedJids.forEach(rvaiCleanup);
      save(); $("#dlg").close(); renderAll(); toast("บันทึก " + picked.length + " เที่ยวบิน" + (added ? " และใส่สนามบินลงวันบินแล้ว" : ""));
    };
  };
  $("#fl-img").onchange = e => {
    const fs = e.target.files ? Array.from(e.target.files) : []; e.target.value = "";
    if (fs.length) flReadPhotosDialog(fs, legs, usedJids);
  };
  $("#fl-go").onclick = () => {
    const res = parseTicket($("#fl-txt").value, activeTrip().start);
    if (!res.length) { $("#fl-res").innerHTML = `<div class="warn" style="margin-top:12px">ไม่พบเลขไฟลต์หรือรหัสสนามบินในข้อความ ลองคัดลอกให้ครบทั้งหน้า หรือใช้ปุ่ม "อ่านจากรูปตั๋ว"</div>`; return; }
    legs = res; drawLegs();
  };
  if (legs.length) drawLegs(notice || "");
}

/* จุดสนามบินในวันบินเป็น "สำเนา" ของ S.flights (แผนที่/ป้ายนับ/เส้นบิน/การ์ดล่างแผนที่อ่านจากจุดในวัน) ดังนั้นทุกครั้งที่ลบ/แก้เที่ยวบินต้องซิงก์จุดพวกนี้ตามด้วยทางนี้ทางเดียว */
const flLegText = f => (f.no ? f.no + " · " : "") + f.from + " → " + f.to;
const flDayOf = f => (S.days || []).find((_, i) => tripISO(i) === f.date);
/* เครื่องหมายที่มา: จุดสนามบินที่ซิงก์จากเที่ยวบินมี syn = [id เที่ยวบินที่อ้างถึง] ส่วนจุดที่ผู้ใช้ปักเองไม่มี syn จึงไม่มีวันถูกลบจากการลบ/แก้เที่ยวบิน
   (ทริปเก่าที่ซิงก์ไว้ก่อนมีเครื่องหมายไม่ถูกเดาลบ ผู้ใช้ลบเองได้) · สองเที่ยวใช้จุดเดียวกัน (ต่อเครื่อง) = จุดเดียวมีหลาย id ลบเมื่อไม่มีเที่ยวใดอ้างอิงแล้วเท่านั้น */
const flId = f => f.id || (f.id = "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
const flMine = (p, f) => !!(p && p.kind === "air" && f && f.id && Array.isArray(p.syn) && p.syn.includes(f.id));
const flMark = (p, f) => { flId(f); if (!Array.isArray(p.syn)) p.syn = []; if (!p.syn.includes(f.id)) p.syn.push(f.id); };
function flFindLeg(f, ot) {   // จุดปลายทางของเที่ยวนี้ที่ซิงก์ไว้ (มีเครื่องหมายของเที่ยวนี้ + ข้อความตรงเป๊ะ หรือขึ้นต้นด้วยเลขไฟลต์เหมือนที่ addFlightsToDays ใช้ตรวจ)
  if (!f || !f.id || !f.to) return null; ot = ot || flLegText(f);
  for (const d of S.days || []) { const p = (d.points || []).find(p => flMine(p, f) && p.leg === "flight" && p.code === f.to && (p.legText === ot || (f.no && String(p.legText || "").startsWith(f.no)))); if (p) return p; }
  for (const d of S.days || []) { const p = (d.points || []).find(p => flMine(p, f) && p.leg === "flight" && p.code === f.to); if (p) return p; }   // ใช้จุดร่วมกับอีกไฟลต์เส้นทางเดียวกัน ป้ายเป็นของไฟลต์นั้น
  return null;
}
function flUnplace(f, ot) {   // เอาเครื่องหมายของเที่ยวนี้ออกจากจุดที่ซิงก์ไว้ จุดที่ไม่มีเที่ยวใดอ้างอิงแล้วถึงลบ · จุดไม่มีเครื่องหมาย (ผู้ใช้ปักเอง/ทริปเก่า) ไม่แตะ
  const leg = flFindLeg(f, ot); let hit = false;
  (S.days || []).forEach(d => (d.points || []).slice().forEach(p => {
    if (!flMine(p, f)) return; hit = true;
    p.syn = p.syn.filter(x => x !== f.id);
    if (p.syn.length) { if (p === leg) { const g = S.flights.find(g => g.to === p.code && p.syn.includes(g.id)); if (g) p.legText = flLegText(g); else { delete p.leg; delete p.legText; } } }   // ยังเป็นต้นทางต่อเครื่องของอีกเที่ยว: เหลือเป็นสนามบินเฉยๆ
    else d.points.splice(d.points.indexOf(p), 1);
  }));
  if (hit && typeof apName === "function") { (S.days || []).forEach(d => {
    const w = c => apName(c).split(" ")[0], m = /^✈ (.+) → (.+)$/.exec(d.title || ""); if (!m) return;
    const nm = new Set(Object.keys(AIRPORTS).map(w)); if (!nm.has(m[1]) || !nm.has(m[2])) return;   // ผู้ใช้ตั้งชื่อเอง
    const g = d.points.filter(p => p.kind === "air" && p.leg === "flight").map(p => (S.flights || []).find(x => x !== f && x.to === p.code && flMine(p, x))).find(Boolean);
    if (g) { if (m[1] === w(f.from) && m[2] === w(f.to)) d.title = "✈ " + w(g.from) + " → " + w(g.to); } else if (!d.points.some(p => p.kind === "air")) d.title = "วันที่ " + d.no;
  }); }   // ชื่อวันที่แอปตั้งจากเที่ยวนี้
  return hit;
}
function flApply(f, n) {   // แก้เที่ยวบิน f ให้เป็นค่า n แล้วซิงก์จุดในวัน: เส้นทางเดิม = เปลี่ยนป้ายเลขไฟลต์ · เส้นทาง/วันเปลี่ยน = เอาจุดเก่าออกแล้วลงใหม่ (เฉพาะถ้าเดิมเคยลงในวัน)
  const fk = x => [x.no, x.date, x.from, x.to].join("|"), same = fk(f) === fk(n), sameRoute = f.date === n.date && f.from === n.from && f.to === n.to;
  const ot = flLegText(f), p = same ? null : flFindLeg(f, ot);
  if (p && sameRoute) { const own = p.legText === ot || (f.no && String(p.legText || "").startsWith(f.no)); Object.assign(f, n); if (own) p.legText = flLegText(f); return; }
  if (p) flUnplace(f, ot);
  Object.assign(f, n);
  if (p) addFlightsToDays([f]);
}
function flRemove(i) { const f = S.flights[i]; if (!f) return; flUnplace(f, flLegText(f)); S.flights.splice(i, 1); }
/* นำเข้าเที่ยวบินจากตั๋ว: ไฟลต์+วันเดียวกันที่มีอยู่แล้ว = อัปเดตเฉพาะช่องที่มีค่า (ผ่าน flApply) · ลงวันด้วย "เที่ยวบินตัวจริงใน S.flights" (old หรือ n ที่ push แล้ว) ไม่ใช่สำเนา ไม่งั้น syn ผูกกับ id ที่ไม่มีใน S.flights แล้วลบเที่ยวบินไม่ออก */
function flImportPicked(picked, withDay) {
  const placed = [], back = [];
  picked.forEach(n => {
    const mine = n.id && S.flights.find(f => f.id === n.id);   // แก้จากของเดิม (ตัวช่วยสร้างทริป): เลข/วันเปลี่ยนได้ ไม่สร้างใหม่
    const old = mine || S.flights.find(f => (n.no ? f.no === n.no : !f.no && n.from && f.from === n.from && f.to === n.to && !(f.dep && n.dep && f.dep !== n.dep)) && f.date === n.date);
    if (old) {
      const rid = typeof rpRsvOf === "function" ? rpRsvOf(old) : "", m = Object.assign({}, old); Object.keys(n).forEach(k => { if (n[k] || (mine && ["no", "date", "from", "to", "dep", "arr"].includes(k))) m[k] = n[k]; });
      if (!mine && placed.includes(old) && old.seat && n.seat) m.seat = old.seat.split(",").includes(n.seat) ? old.seat : old.seat + "," + n.seat;
      const k0 = { no: old.no, date: old.date, from: old.from, to: old.to, dep: old.dep }; flApply(old, m); placed.push(old); if (rid) back.push([rid, old, k0]);
    } else { S.flights.push(n); placed.push(n); }
  });
  if (back.length) { rpFlightBack(back); }
  const n = withDay ? addFlightsToDays(placed) : 0; if (typeof rpMergeSame === "function") rpMergeSame(); if (typeof rpResort === "function") rpResort(); return n;
}
/* บันทึกตั๋วที่ตรวจแล้ว: ลงการจองก่อน (เขียนไม่ได้ = หยุด คืน -1) แล้วค่อยลงทริป · ไม่เก็บในการจอง = ไม่เก็บรหัสจองที่ไหนเลย */
function flSaveBoth(picked, withDay, toRsv) {
  if (!toRsv) picked.forEach(f => { delete f.pnr; });
  const a = toRsv ? flSyncToRsv(picked, { noPlan: !withDay }) : 0; if (a < 0) return -1;
  const p = a && withDay && typeof RP_LAST !== "undefined" ? RP_LAST : 0;
  return Math.max(p, flImportPicked(picked, withDay));
}
/* ใส่สนามบินลงวันที่ตรงกับวันบิน (ข้ามถ้าวันนั้นมีสนามบินนี้อยู่แล้ว) คืนจำนวนวันที่เปลี่ยน */
function addFlightsToDays(list) {
  let changed = 0;
  list.filter(f => f.date && f.from && f.to).sort(flSort).forEach(f => {
    const di = S.days.findIndex((_, i) => tripISO(i) === f.date); if (di < 0) return;
    const day = S.days[di], air = day.points.filter(p => p.kind === "air");
    const legText = (f.no ? f.no + " · " : "") + f.from + " → " + f.to;
    const bare = f.from + " → " + f.to;   // จุดที่ได้จากทริปร่วมมีแต่เส้นทาง ไม่มีเลขไฟลต์/เครื่องหมาย
    if (air.some(p => p.leg === "flight" && (flMine(p, f) || (p.legText === bare && !(Array.isArray(p.syn) && p.syn.length)) || (p.legText && f.no && p.legText.startsWith(f.no))))) return;   // เพิ่มไปแล้ว
    const mk = (c, extra) => { const a = apInfo(c), ll = apLL(c); const p = Object.assign({ kind: "air", code: c, name: a ? a[2] : c, zh: a ? a[3] : c }, extra); if (ll) p.ll = ll; return p; };
    /* ต่อเครื่อง: ต้นทาง = จุดสุดท้ายของวันที่รหัสตรง (เดิม) หรือจุดที่ซิงก์ไว้แล้ว (มี syn) รหัสตรงที่ไหนก็ได้ในวัน (เพิ่มไม่เรียงลำดับ/มีจุดคั่น) · ปลายทาง = จุดที่ซิงก์ไว้แล้วรหัสตรงที่ยังไม่มีขาบิน (เป็นต้นทางของอีกเที่ยว)
       ใช้จุดเดิมซ้ำ ไม่สร้างซ้ำ · จุดที่ไม่มี syn (ผู้ใช้ปักเอง/ทริปเก่า) ไม่ถูกแตะและไม่รับ syn เด็ดขาด ยกเว้นเป็นจุดสุดท้ายที่ต่อเครื่อง (พฤติกรรมเดิม ไม่ติดเครื่องหมาย) */
    const isSyn = p => p.kind === "air" && Array.isArray(p.syn) && p.syn.length > 0;
    /* อีกไฟลต์เส้นทางเดียวกันวันเดียวกัน (ครอบครัวไปคนละเที่ยว) = ใช้สนามบินคู่เดิมร่วมกัน ไม่ต่อเป็นสาย */
    const twin = day.points.find(p => isSyn(p) && p.leg === "flight" && p.code === f.to && S.flights.some(g => g !== f && g.id && p.syn.includes(g.id) && g.from === f.from && g.to === f.to && g.date === f.date));
    if (twin) { const o = day.points.slice(0, day.points.indexOf(twin)).reverse().find(p => isSyn(p) && p.code === f.from); flMark(twin, f); if (o) flMark(o, f); changed++; return; }
    const last = air[air.length - 1], chainLast = last && last.code === f.from && day.points[day.points.length - 1] === last;
    const so = day.points.filter(p => isSyn(p) && p.code === f.from).pop(), gapStop = !chainLast && so && so.leg === "flight" && so.ll && apLL(f.to) && day.points.slice(day.points.indexOf(so) + 1).some(p => p.kind !== "air" && p.ll && km(p.ll, so.ll) < km(p.ll, apLL(f.to))),   // เที่ยวเมืองนี้ก่อนแล้วค่อยบินต่อ: สนามบินขาออกอยู่หลังที่เที่ยว ไม่ใช่จุดที่เพิ่งลง
      org = chainLast ? last : gapStop ? null : so, chain = !!org;
    flId(f);
    /* ปลายทางที่ผูกซ้ำได้ = จุดซิงก์รหัสตรง ไม่มีขาบิน อยู่หลังต้นทาง และ "เป็นต้นทางของเที่ยวอื่นที่บินต่อจริง" เท่านั้น (เที่ยว g คนละ id วันเดียวกัน ออกจาก f.to หลังเวลาที่ f ถึง มีเครื่องหมาย g.id บนจุดนี้ และมีขาบินของ g อยู่หลังจุดนี้)
       ขากลับ/เที่ยวซ้ำ/จุดซิงก์รหัสเดียวกันของเที่ยวอื่นที่ไม่ใช่ต่อเครื่อง = ไม่ยึด สร้างจุดใหม่ */
    const oi = org ? day.points.indexOf(org) : -1;
    const ownsOut = (p, i) => (S.flights || []).some(g => g && g.id && g.id !== f.id && g.date === f.date && g.from === f.to && (!g.dep || !f.arr || g.dep >= f.arr) && p.syn.includes(g.id) && day.points.some((q, j) => j > i && q.leg === "flight" && flMine(q, g)));
    const dd = day.points.find((p, i) => isSyn(p) && p.code === f.to && !p.leg && !p.syn.includes(f.id) && i > oi && ownsOut(p, i));
    const pts = [];
    if (chain) { if (f.dep) org.desc = (org.desc ? org.desc + " · " : "") + "ต่อเครื่อง " + f.dep; if (isSyn(org)) flMark(org, f); }   // ต่อกับจุดที่ซิงก์ไว้ = อ้างอิงร่วม · ต่อกับจุดที่ผู้ใช้ปักเอง = ไม่ติดเครื่องหมาย
    else pts.push(mk(f.from, { desc: f.dep ? "ออก " + f.dep : "", syn: [f.id] }));
    if (dd) {   // ปลายทางมีอยู่แล้ว (ซิงก์จากเที่ยว B→C ที่เพิ่มก่อน): ผูกเที่ยวนี้เข้าจุดเดิม ใส่ต้นทางไว้หน้า ไม่สร้างซ้ำ
      flMark(dd, f); dd.leg = "flight"; dd.legText = legText; if (f.arr) dd.desc = (dd.desc ? dd.desc + " · " : "") + "ถึง " + f.arr;
      if (pts.length) day.points.splice(day.points.indexOf(dd), 0, ...pts);
      if (/^วันที่ \d+$/.test(day.title || "")) day.title = "✈ " + apName(f.from).split(" ")[0] + " → " + apName(f.to).split(" ")[0];
      changed++; return;
    }
    pts.push(mk(f.to, { desc: f.arr ? "ถึง " + f.arr : "", leg: "flight", legText, syn: [f.id] }));
    const tc = tripCountry(), inbound = apCountry(f.from) !== tc && apCountry(f.to) === tc, outbound = apCountry(f.from) === tc && apCountry(f.to) !== tc;
    if (gapStop) { let k = day.points.indexOf(so) + 1; while (k < day.points.length && day.points[k].kind !== "air") k++; day.points.splice(k, 0, ...pts); changed++; return; }
    let lead = 0; while (lead < day.points.length && day.points[lead].kind === "air") lead++;
    if (chain) {
      day.points.splice(day.points.indexOf(org) + 1, 0, ...pts);
    } else if (inbound) {   // v115: ขาเข้าจากนอกประเทศของทริป = ต้นวันเสมอ (ไม่ต่อท้ายที่เที่ยว ไม่งั้นระบบคิดว่าต้องขับกลับต้นทาง)
      if (lead && day.points[lead - 1].code === f.from) { if (Array.isArray(day.points[lead - 1].syn)) flMark(day.points[lead - 1], f); if (f.dep) day.points[lead - 1].desc = (day.points[lead - 1].desc ? day.points[lead - 1].desc + " · " : "") + "ต่อเครื่อง " + f.dep; day.points.splice(lead, 0, pts[pts.length - 1]); }
      else { const ds = day.points.slice(0, lead).filter(p => p.leg === "flight").map(p => (S.flights.find(g => g !== f && flMine(p, g) && g.to === p.code) || {}).dep); day.points.splice(ds.length && f.dep && ds.every(x => x && x <= f.dep) ? lead : 0, 0, ...pts); }   // หลายไฟลต์ขาเข้าคนละสนามบิน เรียงตามเวลาออก
    }
    else if (outbound || !(f.dep && f.dep < "12:00") || !day.points.length) day.points.push(...pts); else day.points.unshift(...pts);   // ขาออกนอกประเทศ = ท้ายวัน · อื่นๆ บินเช้า = ต้นวัน บินบ่าย/เย็น = ท้ายวัน
    if (/^วันที่ \d+$/.test(day.title || "")) day.title = "✈ " + apName(f.from).split(" ")[0] + " → " + apName(f.to).split(" ")[0];
    changed++;
  });
  return changed;
}

/* สถานะไฟลต์ตามวันที่จอง: เว็บติดตามเที่ยวบินมีข้อมูลเกต/ดีเลย์ของรอบนั้นแค่ราว 1–2 วันก่อนบิน
   ถ้ายังเหลือหลายวัน ไม่เปิดหน้าสถานะของ "วันนี้" ให้สับสน แต่บอกว่ารอได้เมื่อไหร่ และมีลิงก์ดูตารางบินล่วงหน้า */
function flDaysTo(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return null;
  const t = new Date(), today = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()), [y, m, d] = iso.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - today) / 864e5);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-flst]"); if (!b) return;
  const f = S.flights[+b.dataset.flst]; if (!f) return;
  const n = flDaysTo(f.date), [y, m, d] = f.date.split("-").map(Number);
  const en = d + " " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1] + " " + y;
  const g = "https://www.google.com/search?q=" + encodeURIComponent(f.no + " flight status " + en);
  dlg(`<h3 style="margin-top:0">📡 สถานะไฟลต์ ${esc(f.no)} · ${esc(flDateLabel(f.date))}</h3>
    <p style="margin:0 0 8px;line-height:1.6">อีก <b>${n} วัน</b> ถึงวันบิน เว็บติดตามเที่ยวบินจะมีเกต เวลาจริง และดีเลย์ของเที่ยวบินวันที่คุณจองประมาณ <b>1–2 วันก่อนบิน</b> ตอนนี้ถ้ากดดูสถานะสด จะเห็นเที่ยวบินของวันนี้ซึ่งไม่ใช่รอบของคุณ</p>
    <p class="mut" style="font-size:15px;margin:0 0 10px">ปุ่มนี้จะเปลี่ยนเป็น "เกต/สถานะสด" ให้อัตโนมัติเมื่อใกล้วันบิน แอปติดตั้งจะเตือนก่อนเครื่องออก 3 ชั่วโมงถ้าเปิดแจ้งเตือนไว้</p>
    <div class="acts"><a class="btn" href="${esc(flUrlFA(f.no))}" target="_blank" rel="noopener">ดูตารางบินล่วงหน้า (FlightAware)</a><a class="btn" href="${esc(g)}" target="_blank" rel="noopener">ค้นพร้อมวันที่ใน Google</a></div>
    <p class="mut" style="font-size:15px;margin:8px 0 0">Google ใช้ในจีนต้องมี eSIM/VPN · ใน FlightAware ให้เลือกแถวที่ตรงวันที่ ${esc(flDateLabel(f.date))}</p>`);
});

/* v113 ข้อมูลเข้า-ออกสนามบิน (ใช้ในการ์ดสนามบิน) */
const AP_INFO = {
  CTU: { how: "รถไฟฟ้าสาย 10 (ถึงเทอร์มินัล 1 และ 2) · แท็กซี่", time: "เข้าเมืองโดยรถไฟฟ้า ประมาณ 35-45 นาที (ไม่ยืนยัน แหล่งให้เวลาต่างกัน)", src: "Trip.com, TravelChinaGuide" },
  TFU: { how: "รถไฟฟ้าสาย 18 · แท็กซี่", time: "ไปสถานีเฉิงตูใต้ด้วยรถไฟฟ้าสาย 18 ด่วน ประมาณ 35 นาที (ไม่ยืนยัน)", src: "Trip.com" },
  NRT: { how: "Keisei Skyliner · รถไฟ Keisei · รถบัสสนามบิน", time: "Skyliner ไปสถานี Keisei-Ueno ประมาณ 41 นาที", src: "Keisei Electric Railway, Trip.com" },
  HND: { how: "รถไฟ Keikyu · Tokyo Monorail · รถบัสสนามบิน", time: "Keikyu เข้าใจกลางเมือง ประมาณ 13-20 นาที (ไม่ยืนยัน แหล่งทางการไม่ระบุตัวเลข)", src: "tokyo-haneda.com, Wego" },
  SDJ: { how: "รถไฟ Sendai Airport Access Line (ตรงถึงสถานีเซนได) · แท็กซี่", time: "รถไฟตรงถึงสถานีเซนได ประมาณ 25 นาที (บัตร IC ¥672 · ตั๋วกระดาษ ¥680)", src: "Sendai Airport Transit (senat.co.jp)" },
};

/* v124: เพิ่มสนามบินลงวันแรก/วันสุดท้ายเอง (ไม่ต้องมีไฟลต์) · วันแรก = ขึ้นต้นวัน · วันสุดท้าย = ท้ายวัน */
const AP_THAI = ["BKK", "DMK", "CNX", "HKT", "HDY", "CEI", "KKC", "UTH", "UBP", "KBV", "USM", "URT", "UTP", "NST", "TST", "PHS", "HHQ", "KOP"];
/* เมนู ⋯ ของการ์ดสนามบินในหน้าวัน: แก้ไขเที่ยวบิน · เปลี่ยน/เอาสนามบินออก · ลบเที่ยวบิน (เที่ยวบินที่ซิงก์ไว้ลบแล้วสนามบินที่ซิงก์หายตามเอง) */
function airFlights(p) {
  const iso = tripISO(cur), ids = Array.isArray(p.syn) ? p.syn : [];
  return (S.flights || []).map((f, k) => ({ f, k })).filter(x => (x.f.id && ids.includes(x.f.id)) || (x.f.date === iso && (x.f.from === p.code || x.f.to === p.code)));
}
function airMenuHTML(p) {
  const row = (ic, txt, attr) => `<button class="sh-item" type="button" ${attr}><i>${ic}</i>${txt}</button>`;
  const fl = airFlights(p), nm = x => esc(x.f.no || (x.f.from + " → " + x.f.to)), r = [];
  fl.forEach(x => r.push(row("✏️", "แก้ไขเที่ยวบิน " + nm(x), `data-apedit="${x.k}"`)));
  if (p._pi != null && !(Array.isArray(p.syn) && p.syn.length)) r.push(row("🔁", "เปลี่ยนสนามบิน", `data-apchg="${p._pi}"`));
  if (p._pi != null) r.push(row("🗑", "เอาสนามบิน " + esc(p.code) + " ออกจากวันนี้", `data-aprm="${p._pi}"`));
  fl.forEach(x => r.push(row("🗑", "ลบเที่ยวบิน " + nm(x), `data-flrm="${x.k}"`)));
  return r.length ? `<div class="sh-g"><div class="sh-gh">✈️ สนามบิน & เที่ยวบิน</div><div class="sh-rows">${r.join("")}</div></div>` : "";
}
/* การจองทุกใบของเที่ยวนี้ (จองแยกคน = หลายใบ) */
function flRsvIds(f) { const up = s => String(s || "").toUpperCase().replace(/\s+/g, ""); return typeof rsvLoad !== "function" ? [] : rsvLoad().filter(r => r.type === "flight" && (r.id === f.rsv || (typeof rpSameFl === "function" ? rpSameFl(f, r) : f.no && up(r.no) === f.no && r.date === (f.date || "")))).map(r => r.id); }
function flightRemoveAsk(k) {
  const f = S.flights[k]; if (!f) return;
  const hit = flRsvIds(f);
  confirmDlg("ลบเที่ยวบิน " + (f.no || "") + "?" + (hit.length ? (hit.length > 1 ? " การจอง " + hit.length + " รายการของเที่ยวนี้จะถูกลบทั้งหมด (รวมรหัสจอง)" : " รายการของเที่ยวนี้ในหน้าการจองจะถูกลบด้วย (รวมรหัสจอง)") : ""), () => {
    if (hit.length && !rsvSave(rsvLoad().filter(r => !hit.includes(r.id)), { noPlan: true })) return;
    const i = S.flights.indexOf(f); if (i >= 0) flRemove(i); save(); renderAll(); toast("ลบเที่ยวบินแล้ว");
  });
}
/* ผู้ใช้ตั้งใจเอาสนามบินออกจากแผน: จำไว้ที่เที่ยวบิน แก้ที่นั่ง/เวลาแล้วไม่ใส่กลับเอง (เปลี่ยนวัน/เส้นทาง หรือกดอัปเดตลงแผน = ใส่ใหม่) */
function flAirOff(p) { (S.flights || []).forEach(f => { if (flMine(p, f)) f.noAir = 1; }); }
function airRemove(pi) {
  const day = S.days[cur], p = day && day.points[pi]; if (!p || p.kind !== "air") return;
  confirmDlg("เอาสนามบิน " + p.code + " ออกจากแผนวันนี้?", () => {
    const i = day.points.indexOf(p); if (i < 0) return;
    const nx = day.points[i + 1];
    flAirOff(p); day.points.splice(i, 1);
    if (nx && nx.leg === "flight") { delete nx.leg; delete nx.legText; }   // ต้นทางของขาบินนี้ถูกเอาออก = ไม่ใช่ขาเที่ยวบินอีก
    save(); renderAll(); toast("เอาสนามบินออกแล้ว");
  }, "เอาออก");
}
function airChange(pi) {
  const day = S.days[cur], p = day && day.points[pi]; if (!p || p.kind !== "air") return;
  const opt = c => `<option value="${c}" ${c === p.code ? "selected" : ""}>${esc(AIRPORTS[c][2])} (${c})</option>`;
  const others = Object.keys(AIRPORTS).filter(c => !AP_THAI.includes(c));
  dlg(`<h3 style="margin-top:0">เปลี่ยนสนามบิน</h3>
    <label class="chk" style="display:block"><span>เลือกสนามบิน</span>
    <select class="fld" id="ap-sel" style="width:100%;min-height:44px"><optgroup label="สนามบินในไทย">${AP_THAI.map(opt).join("")}</optgroup><optgroup label="ที่อื่น">${others.map(opt).join("")}</optgroup></select></label>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="ap-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="ap-x">ยกเลิก</button></div>`);
  $("#ap-x").onclick = () => $("#dlg").close();
  $("#ap-ok").onclick = () => {
    const c = $("#ap-sel").value, a = apInfo(c), ll = apLL(c);
    if (!a) return;
    if (c !== p.code && day.points.some(q => q !== p && q.kind === "air" && q.code === c)) { $("#dlg").close(); return toast("มีสนามบินนี้ในวันนี้แล้ว"); }
    p.code = c; p.name = a[2]; p.zh = a[3]; if (ll) p.ll = ll; else delete p.ll;
    save(); $("#dlg").close(); renderAll(); toast("เปลี่ยนสนามบินแล้ว");
  };
}
function addAirportDlg(di) {
  const first = di === 0, opt = c => `<option value="${c}">${esc(AIRPORTS[c][2])} (${c})</option>`;
  const others = Object.keys(AIRPORTS).filter(c => !AP_THAI.includes(c));
  dlg(`<h3 style="margin-top:0">${first ? "เพิ่มสนามบินวันแรก" : "เพิ่มสนามบินวันสุดท้าย"}</h3>
    <label class="chk" style="display:block"><span>เลือกสนามบิน</span>
    <select class="fld" id="ap-sel" style="width:100%;min-height:44px"><optgroup label="สนามบินในไทย">${AP_THAI.map(opt).join("")}</optgroup><optgroup label="ที่อื่น">${others.map(opt).join("")}</optgroup></select></label>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="ap-ok" style="--c:var(--accent)">เพิ่มลงแผน</button><button class="btn" id="ap-x">ยกเลิก</button></div>`);
  $("#ap-x").onclick = () => $("#dlg").close();
  $("#ap-ok").onclick = () => {
    const c = $("#ap-sel").value, a = apInfo(c), day = S.days[di], ll = apLL(c);
    if (!a || !day) return;
    if (day.points.some(p => p.kind === "air" && p.code === c)) { $("#dlg").close(); return toast("มีสนามบินนี้ในวันนี้แล้ว"); }
    const p = { kind: "air", code: c, name: a[2], zh: a[3], desc: first ? "ขามา" : "ขากลับ" }; if (ll) p.ll = ll;
    if (first) day.points.unshift(p); else day.points.push(p);
    save(); $("#dlg").close(); renderAll(); toast("เพิ่มสนามบินแล้ว");
  };
}
