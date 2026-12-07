/* เมืองที่รองรับแผนที่ถนนออฟไลน์ + รถไฟฟ้า (bbox = [ตะวันตก, ใต้, ตะวันออก, เหนือ] แบบ WGS-84)
   bundled = ไฟล์แผนที่ติดมากับแอปจริง (เมืองอื่นโหลดผ่านเน็ต/กดดาวน์โหลดเก็บไว้ได้ ไม่ให้แอปใหญ่เกิน) */
const CITIES = {
  chengdu:   { th: "เฉิงตู",    zh: "成都",   center: [104.06, 30.66],  zoom: 11.6, bbox: [103.80, 30.50, 104.30, 30.85], file: "chengdu.pmtiles",   mb: 17, bundled: true },
  beijing:   { th: "ปักกิ่ง",   zh: "北京",   center: [116.397, 39.909], zoom: 11,   bbox: [116.10, 39.75, 116.70, 40.10], file: "beijing.pmtiles",   mb: 25, bundled: true },
  shanghai:  { th: "เซี่ยงไฮ้", zh: "上海",   center: [121.473, 31.232], zoom: 11,   bbox: [121.20, 30.95, 121.85, 31.42], file: "shanghai.pmtiles",  mb: 28, bundled: true },
  harbin:    { th: "ฮาร์บิน",   zh: "哈尔滨", center: [126.63, 45.76],  zoom: 11.6, bbox: [126.20, 45.58, 126.85, 45.90], file: "harbin.pmtiles",    mb: 9,  bundled: true },
  chongqing: { th: "ฉงชิ่ง",    zh: "重庆",   center: [106.55, 29.56],  zoom: 11.5, bbox: [106.35, 29.35, 106.75, 29.75], file: "chongqing.pmtiles", mb: 12 },
  guangzhou: { th: "กว่างโจว",  zh: "广州",   center: [113.30, 23.12],  zoom: 11.3, bbox: [113.15, 22.95, 113.50, 23.25], file: "guangzhou.pmtiles", mb: 16 },
  shenzhen:  { th: "เซินเจิ้น", zh: "深圳",   center: [114.03, 22.54],  zoom: 11.2, bbox: [113.78, 22.47, 114.25, 22.65], file: "shenzhen.pmtiles",  mb: 19 },
  xian:      { th: "ซีอาน",     zh: "西安",   center: [108.95, 34.26],  zoom: 11.3, bbox: [108.80, 34.15, 109.30, 34.42], file: "xian.pmtiles",      mb: 18 },
  hangzhou:  { th: "หางโจว",    zh: "杭州",   center: [120.16, 30.25],  zoom: 11.6, bbox: [120.03, 30.13, 120.30, 30.35], file: "hangzhou.pmtiles",  mb: 12 }
};
const inBBox = (ll, b) => !!ll && ll[0] > b[0] && ll[0] < b[2] && ll[1] > b[1] && ll[1] < b[3];
const cityNames = () => Object.values(CITIES).map(c => c.th).join(" ");
