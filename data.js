const enc = encodeURIComponent;
const place = id => "https://www.amap.com/place/" + id;
const markerUrl = (ll, name) => `https://uri.amap.com/marker?position=${ll[0]},${ll[1]}&name=${enc(name)}&coordinate=gaode&callnative=1`;
const navUrl = (a, b, mode) => `https://uri.amap.com/navigation?from=${a.ll[0]},${a.ll[1]},${enc(a.zh)}&to=${b.ll[0]},${b.ll[1]},${enc(b.zh)}&mode=${mode}&policy=1&coordinate=gaode&callnative=1`;
const allUrl = pts => "https://uri.amap.com/marker?markers=" + pts.map(p => `${p.ll[0]},${p.ll[1]},${enc(p.zh)}`).join("|") + "&coordinate=gaode&callnative=1";

/* ===== ทริปตัวอย่าง (สร้างเมื่อผู้ใช้กด "ดูทริปตัวอย่าง") =====
   ข้อมูลกลางๆ: ที่เที่ยวสาธารณะในเฉิงตู พิกัด Amap (GCJ-02) ไม่มีเที่ยวบิน การจอง หรือที่พักจริงของใคร
   วันที่ (short/date) และ id ของแต่ละวันใส่ให้ตอนสร้างทริป (sampleData ใน trips.js) */
const SAMPLE_HOTEL = { kind: "hotel", name: "ที่พัก (ตัวอย่าง) · ย่านชุนซีลู่", zh: "春熙路", ll: [104.078073, 30.655195], desc: "เปลี่ยนเป็นที่พักของคุณได้ · เดินถึงรถไฟฟ้าชุนซีลู่" };
const SAMPLE_DAYS = [
  { c: "#3F5FA8", label: "DAY", title: "ใจกลางเฉิงตู จิบชา เดินตรอกเก่า",
    sum: "จัตุรัสเทียนฝู่ สวนประชาชน ร้านน้ำชาในสวน ตรอกกว้างตรอกแคบ แล้วปิดวันที่ถนนโบราณจิ่นหลี่",
    start: SAMPLE_HOTEL, end: SAMPLE_HOTEL,
    points: [
      { tag: "see", name: "จัตุรัสเทียนฝู่", zh: "天府广场", ll: [104.065225, 30.656818], desc: "จัตุรัสใจกลางเมือง", link: place("B001C7WEYU") },
      { tag: "see", name: "พิพิธภัณฑ์เฉิงตู", zh: "成都博物馆", ll: [104.064462, 30.656641], desc: "พิพิธภัณฑ์เมือง ฝั่งตะวันตกของจัตุรัส", link: place("B001C8SBG2") },
      { tag: "see", name: "สวนประชาชน", zh: "人民公园", ll: [104.057319, 30.657915], desc: "สวนสาธารณะกลางเมือง", link: place("B001C7X8QA") },
      { tag: "eat", name: "ร้านน้ำชาเหอหมิง", zh: "鹤鸣茶社", ll: [104.057735, 30.657372], desc: "โรงน้ำชาเก่าในสวน เปิด 10:00–22:00", link: place("B0FFH4YYGC") },
      { tag: "see", name: "ตรอกกว้างตรอกแคบ", zh: "宽窄巷子景区", ll: [104.053614, 30.664581], desc: "ย่านบ้านเก่า ของกินริมทาง", link: place("B001C7YCM4") },
      { tag: "see", name: "ถนนโบราณจิ่นหลี่", zh: "锦里古街", ll: [104.050368, 30.646934], desc: "ถนนโบราณข้างศาลเจ้าอู่โหว เปิดตลอดวัน", link: place("B0FFFD3P2C") },
      { tag: "eat", name: "เกี๊ยวน้ำจง", zh: "钟水饺(武侯旗舰分店)", ll: [104.057564, 30.645576], desc: "เกี๊ยวน้ำเสฉวน ร้านดั้งเดิม", link: place("B001C7WR7S") },
    ],
    extra: [] },
  { c: "#D63A2F", label: "DAY", title: "วัดต้าฉือ ไท่กู่หลี่ ชุนซีลู่",
    sum: "เช้าเดินวัด ช้อปไท่กู่หลี่ เบเกอรี่ สกินแคร์ หม้อดินมื้อกลางวัน แล้วจบด้วยหม้อไฟเสฉวน",
    start: SAMPLE_HOTEL, end: SAMPLE_HOTEL,
    points: [
      { tag: "see", name: "วัดต้าฉือ", zh: "大慈寺", ll: [104.084422, 30.653867], desc: "วัดพุทธเก่าแก่กลางเมือง", link: place("B001C00869") },
      { tag: "shop", name: "ไท่กู่หลี่", zh: "成都太古里", ll: [104.083262, 30.652514], desc: "ย่านช้อปปิ้งติดวัด", link: place("B0FFF6X49V") },
      { tag: "cafe", name: "TRUFFE BOULANGERIE", zh: "TRUFFE BOULANGERIE by B&C松露与面包(四川旗舰店)", ll: [104.084041, 30.651839], desc: "เบเกอรี่ฝรั่งเศส ครัวซองต์ทรัฟเฟิล", link: place("B0IKFRFNZ5") },
      { tag: "shop", name: "HARMAY 話梅", zh: "HARMAY 話梅(晶融汇店)", ll: [104.080759, 30.651637], desc: "สกินแคร์และเครื่องสำอาง มีไซส์ทดลอง", link: place("B0K375RYWE") },
      { tag: "eat", name: "หม้อดินเทาเต๋อ", zh: "陶德砂锅(春熙路店)", ll: [104.080078, 30.65699], desc: "อาหารเสฉวนหม้อดิน", link: place("B0ID4ANUW0") },
      { tag: "see", name: "ถนนคนเดินชุนซีลู่", zh: "春熙路步行街", ll: [104.078073, 30.655195], desc: "ถนนคนเดิน ร้านกินเปิดดึก", link: place("B0FFH6JD44") },
      { tag: "eat", name: "หม้อไฟเสี่ยวหลงข่าน", zh: "小龙坎火锅(春熙太古里店)", ll: [104.079811, 30.651694], desc: "หม้อไฟเสฉวนเชนดัง เปิด 10:00–22:00", link: place("B0FFJNEEZV") },
    ],
    extra: [] },
  { c: "#C98A1B", label: "DAY", title: "ของฝาก แล้วไปสนามบิน",
    sum: "ซื้อของฝากใกล้ที่พัก เดินตงต้าเจีย แล้วนั่งรถไปสนามบินซวงหลิว",
    start: SAMPLE_HOTEL,
    end: { kind: "air", code: "CTU", name: "สนามบินเฉิงตู ซวงหลิว", zh: "成都双流国际机场", ll: [103.94628, 30.56103], desc: "ควรถึงสนามบินก่อนเครื่องออก 2 ชม.", leg: "drive" },
    points: [
      { tag: "shop", name: "ไทม์สพลาซ่า A · ตึกของฝาก", zh: "时代广场A座", ll: [104.080743, 30.65539], desc: "ของฝากราคาส่ง ตุ๊กตาแพนด้า ขนม", link: place("B001C8UADS") },
      { tag: "see", name: "ถนนตงต้าเจีย", zh: "东大街(锦江区)", ll: [104.081008, 30.651258], desc: "ช่วงใต้ไท่กู่หลี่ เดินจากชุนซีลู่ได้", link: place("B0HGTS9NIH") },
    ],
    extra: [] },
];
