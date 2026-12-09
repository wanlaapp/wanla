/* ข้อมูลเสริมที่เที่ยวในจีน "ก่อนไป" (v117): รูปตัวอย่าง + ช่วงเวลาแนะนำ + มุมที่แนะนำ + ลิงก์ค้นหา 小红书
   กติกา (ห้ามฝ่า):
   - 小红书 = ลิงก์ค้นหาที่ผู้ใช้กดเองเท่านั้น (xhsUrl) ไม่ฝัง ไม่ดึง ไม่เก็บ ไม่แคชเนื้อหา/รูป/รีวิวใด ๆ ของแพลตฟอร์มโซเชียล
   - รูป: เฉพาะ Wikimedia Commons ที่เป็น CC0 / สาธารณสมบัติ / CC BY / CC BY-SA ย่อเก็บไว้ในแอป (img/spots/ ไม่ใส่ใน sw.js FILES
     จะถูกแคชตอนเปิดดูครั้งแรก) ต้องมี author + license + page ครบ ไม่งั้น scripts/check-spot-extras.mjs ไม่ผ่าน
   - best/angle ต้องมีแหล่ง (src) ที่เปิดตรวจได้ ถ้าไม่แน่ใจให้ "ไม่ใส่" ช่องนั้น
   - รายการรูปในหน้าเครดิตสร้างจากข้อมูลนี้ด้วย scripts/gen-spot-credits.mjs (ไม่พิมพ์มือ)
   คีย์ = ชื่อจีน (zh) ของที่เที่ยวใน suggest.js/spots.js/data.js · alias = ชื่อจีนอื่นของที่เดียวกันในแผนตัวอย่าง
   ฟิลด์: best(ไทย ≤120) angle(ไทย ≤140) rn(คำค้น 小红书 ถ้าไม่ใช่ zh) official(https) src(https หรืออาร์เรย์)
          img{file,w,h,author,license,page,alt,why}
   ข้อมูลจริง 30 แห่งจะมาจากงานวิจัย (cn-spots-research.json) → ใช้ sxFromResearch() แปลงรูปแบบนั้น (scripts/import-spot-extras.mjs) */
const SX_LICENSES = ["CC0", "Public domain", "CC BY 2.0", "CC BY 3.0", "CC BY 4.0", "CC BY-SA 2.0", "CC BY-SA 3.0", "CC BY-SA 4.0"];
const SX_DATA = {
  "故宫博物院": {
    best: "เปิดอังคาร–อาทิตย์ (ปิดจันทร์) 08:30–17:00 เม.ย.–ต.ค. / 08:30–16:30 พ.ย.–มี.ค. จองตั๋วล่วงหน้า 7 วัน",
    angle: "ขึ้นเขาจิ่งซาน (景山 ตั๋ว ¥2) ที่ประตูเหนือ มองลงมาเห็นพระราชวังทั้งหมด วิวชัดเมื่ออากาศโปร่ง",
    official: "https://www.dpm.org.cn/",
    src: "https://en.wikivoyage.org/wiki/Beijing/Forbidden_City",
    img: {
      file: "forbidden-city.webp", w: 640, h: 425,
      author: "Güldem Üstün", license: "CC BY 2.0",
      page: "https://commons.wikimedia.org/wiki/File:China_(Beijing,_Forbidden_City)_Outer_court_and_the_Hall_of_Supreme_Harmony1_(38940482985).jpg",
      alt: "ลานด้านนอกและท้องพระโรงไท่เหอ พระราชวังต้องห้าม ปักกิ่ง",
      why: "เห็นอาคารหลักและขนาดลานชัด"
    }
  },
  "外滩": {
    best: "ตอนเย็นอาคารริมแม่น้ำและฝั่งผู่ตงเปิดไฟส่องสว่างทุกคืน ส่วนกลางวันนักท่องเที่ยวแน่นมาก",
    angle: "ยืนริมแม่น้ำฝั่งตะวันตก (ฝั่งเดอะบันด์) มองข้ามไปเห็นตึกระฟ้าผู่ตงทั้งแนว",
    src: ["https://en.wikipedia.org/wiki/The_Bund", "https://en.wikivoyage.org/wiki/Shanghai/Huangpu"],
    img: {
      file: "bund.webp", w: 640, h: 427,
      author: "Gary Todd", license: "CC0",
      page: "https://commons.wikimedia.org/wiki/File:Shanghai_The_Bund_(22219109059).jpg",
      alt: "แถวอาคารสไตล์ยุโรปริมถนนเดอะบันด์ เซี่ยงไฮ้",
      why: "เห็นลักษณะอาคารเก่าเรียงริมแม่น้ำ"
    }
  },
  "宽窄巷子": {
    alias: ["宽窄巷子景区"],
    img: {
      file: "kuanzhai.webp", w: 560, h: 373,
      author: "Daderot", license: "CC0",
      page: "https://commons.wikimedia.org/wiki/File:Street_scene_-_Kuanzhai_Alleys_-_Chengdu,_China_-_DSC05311.jpg",
      alt: "ทางเดินปูหินในตรอกกว้างแคบ เฉิงตู มีบ้านไม้ทรงเก่าสองข้างทาง",
      why: "เห็นบรรยากาศตรอกและบ้านทรงเก่า"
    }
  },
  /* v118: ข้อมูลจริงจากงานวิจัย 30 แห่ง (cn-spots-research.json) */
  "武康大楼": {
    best: "ฤดูใบไม้ร่วง (พ.ย.) ใบไม้สีทองคลุมถนนอู่คัง ควรถ่ายช่วงเช้าคนน้อย แสงนุ่ม",
    angle: "ยืนฝั่งตรงข้ามสี่แยกถนนอู่คัง-หวยไห่กลาง ถ่ายให้เห็นหัวตึกทรงเรือสามเหลี่ยมเต็มหลัง",
    src: ["https://en.wikivoyage.org/wiki/Shanghai/French_Concession", "https://commons.wikimedia.org/wiki/File:Wukang_Mansion,_Shanghai,_May_2016_01.JPG", "https://zh.wikipedia.org/wiki/%E6%AD%A6%E5%BA%B7%E5%A4%A7%E6%A5%BC"],
    img: { file: "shanghai-01.webp", w: 640, h: 480, author: "SSYoung", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Wukang_Mansion,_Shanghai,_May_2016_01.JPG", alt: "ตึกอู่คัง (ตึกทรงสามเหลี่ยม ถ่ายรูปฮิต)", why: "มุมเฉียงจากฝั่งตรงข้ามถนน เห็นหัวมุมตึกทรงเรือสามเหลี่ยมและแนวระเบียงชัดเจน" }
  },
  "上海邮政博物馆": {
    best: "เปิดฟรีเฉพาะ พุธ พฤหัส เสาร์ อาทิตย์ 09:00-17:00 (เข้าถึง 16:00) ปิด จ./อ.",
    angle: "ถ่ายจากฝั่งตรงข้ามริมคลองซูโจว เห็นอาคารไปรษณีย์เก่ายุคคลาสสิกและหอนาฬิกาเต็มหลัง",
    src: ["https://zh.wikipedia.org/wiki/%E4%B8%8A%E6%B5%B7%E9%82%AE%E6%94%BF%E5%8D%9A%E7%89%A9%E9%A6%86", "https://commons.wikimedia.org/wiki/File:Shanghai_Postal_Museum_in_May_2016.jpg"],
    img: { file: "shanghai-02.webp", w: 640, h: 427, author: "Windmemories", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Shanghai_Postal_Museum_in_May_2016.jpg", alt: "พิพิธภัณฑ์ไปรษณีย์เซี่ยงไฮ้ (ดาดฟ้าวิวเดอะบันด์)", why: "ภาพเต็มด้านหน้าอาคารไปรษณีย์เก่าเซี่ยงไฮ้และหอนาฬิกาหัวมุมถนนริมคลองซูโจว" }
  },
  "和平饭店": {
    angle: "ถ่ายจากฝั่งตรงข้ามถนนหนานจิงตะวันออก ให้เห็นยอดพีระมิดสีเขียวและอาคารอาร์ตเดโค",
    official: "https://www.fairmont.com/zh/hotels/shanghai/fairmont-peace-hotel.html",
    src: ["https://commons.wikimedia.org/wiki/File:Shanghai_Fairmont_Peace_Hotel-20150516-RM-125411.jpg", "https://en.wikipedia.org/wiki/Peace_Hotel", "https://zh.wikipedia.org/wiki/%E5%92%8C%E5%B9%B3%E9%A5%AD%E5%BA%97"],
    img: { file: "shanghai-03.webp", w: 423, h: 640, author: "Ermell", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Shanghai_Fairmont_Peace_Hotel-20150516-RM-125411.jpg", alt: "โรงแรมเฟรมอนต์พีซ (Peace Hotel)", why: "มุมจากถนนฝั่งตรงข้าม เห็นสถาปัตยกรรมอาร์ตเดโคและหลังคาพีระมิดสีเขียวอันเป็นเอกลักษณ์" }
  },
  "上海环球金融中心": {
    best: "ช่วงเย็นก่อนพระอาทิตย์ตกถึงพลบค่ำ (บลูอาวร์) ได้วิวแม่น้ำหวงผู่ทั้งแสงเย็นและไฟค่ำ",
    angle: "ถ่ายจากจุดชมวิวตึกเซี่ยงไฮ้ทาวเวอร์ใกล้เคียง เห็นตึกเปิดขวดคู่กับหอจินเม่าและโค้งแม่น้ำ",
    official: "https://www.swfc-shanghai.com/",
    src: ["https://commons.wikimedia.org/wiki/File:Blue_hour_view_of_the_Bund_from_the_Shanghai_World_Financial_Center_dllu.jpg", "https://en.wikipedia.org/wiki/Shanghai_World_Financial_Center", "https://commons.wikimedia.org/wiki/File:Shanghai_World_Financial_Center_from_Shanghai_Tower.png", "https://zh.wikipedia.org/wiki/%E4%B8%8A%E6%B5%B7%E7%8E%AF%E7%90%83%E9%87%91%E8%9E%8D%E4%B8%AD%E5%BF%83"],
    img: { file: "shanghai-04.webp", w: 640, h: 360, author: "Sebastiandoe5", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Shanghai_World_Financial_Center_from_Shanghai_Tower.png", alt: "ตึกเปิดขวด (Shanghai World Financial Center)", why: "มุมมองจากจุดชมวิว Shanghai Tower เห็นยอดตึกเปิดขวด หอจินเม่า และแม่น้ำหวงผู่ชัดเจน" }
  },
  "徐家汇天主堂": {
    best: "มิสซาวัน จ.-ส. 07:00, 19:00 / อาทิตย์มีรอบภาษาอังกฤษ 12:00; เข้าชมทั่วไปต้องจองล่วงหน้า",
    angle: "ถ่ายจากลานด้านหน้าโบสถ์ เก็บยอดหอระฆังคู่แบบโกธิกและหน้าจั่วอิฐแดงเต็มองค์",
    src: ["https://zh.wikipedia.org/wiki/%E5%BE%90%E5%AE%B6%E6%B1%87%E5%9C%A3%E4%BE%9D%E7%BA%B3%E7%88%B5%E4%B8%BB%E6%95%99%E5%BA%A7%E5%A0%82", "https://en.wikipedia.org/wiki/St._Ignatius_Cathedral", "https://commons.wikimedia.org/wiki/File:Xujiahui_Cathedral,_2019-10-19_04.jpg"],
    img: { file: "shanghai-05.webp", w: 640, h: 427, author: "Siyuwj", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Xujiahui_Cathedral,_2019-10-19_04.jpg", alt: "โบสถ์ซวีเจียฮุ่ย (เซนต์อิกเนเชียส)", why: "ภาพด้านหน้ามหาวิหารอิฐแดงสไตล์โกธิกจากลานกว้าง เห็นหอระฆังยอดแหลมคู่สมมาตร" }
  },
  "故宫角楼": {
    best: "ช่วงพระอาทิตย์ตกถึงพลบค่ำ แสงสีทองกระทบหลังคาและเงาสะท้อนในคูน้ำรอบวัง",
    angle: "ยืนริมคูน้ำมุมตะวันตกเฉียงเหนือของกำแพงวัง เก็บตัวหอเก๋งพร้อมเงาสะท้อนเต็มผิวน้ำ",
    official: "https://www.dpm.org.cn/",
    src: ["https://commons.wikimedia.org/wiki/File:Sunset_of_the_Forbidden_City_2006.JPG", "https://www.dpm.org.cn/"],
    img: { file: "beijing-06.webp", w: 640, h: 480, author: "User:kallgan", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Sunset_of_the_Forbidden_City_2006.JPG", alt: "หอเก๋งมุมพระราชวังต้องห้าม (จุดถ่ายรูปริมคูน้ำ)", why: "หอเก๋งมุมตะวันตกเฉียงเหนือยามพระอาทิตย์ตก พร้อมเงาสะท้อนบนผิวน้ำในคูเมือง" }
  },
  "钟鼓楼": {
    best: "ช่วงเย็นถึงค่ำ ย่านหูท่งรอบหอคึกคักและอาคารเปิดไฟประดับ",
    angle: "มองจากเนินเขาจิ่งซานไปทางทิศเหนือ จะเห็นหอกลองและหอระฆังเรียงบนแกนกลางเมือง",
    src: ["https://en.wikivoyage.org/wiki/Beijing/Gulou", "https://commons.wikimedia.org/wiki/File:Jingshan_View_to_north_Beijing_Drum_Tower_-_Flickr.jpg", "https://zh.wikipedia.org/wiki/%E9%92%9F%E9%BC%93%E6%A5%BC"],
    img: { file: "beijing-07.webp", w: 600, h: 400, author: "Gary Todd from Xinzheng, China", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Jingshan_View_to_north_Beijing_Drum_Tower_-_Flickr.jpg", alt: "หอระฆังและหอกลอง", why: "มุมสูงจากสวนจิ่งซานมองตรงไปทางทิศเหนือ เห็นหอกลองตั้งเด่นเหนือหลังคาบ้านหูท่ง" }
  },
  "三里屯太古里": {
    best: "เปิดทุกวัน 10:00-22:00 ช่วงเย็นถึงค่ำบรรยากาศคึกคักและไฟร้านสวย",
    angle: "เดินถ่ายโซนกลางแจ้งฝั่งใต้และฝั่งตะวันตก เห็นงานสถาปัตยกรรมกระจกและทางเดินเปิดโล่ง",
    official: "https://www.taikoolisanlitun.com/",
    src: ["https://en.wikivoyage.org/wiki/Beijing/Chaoyang", "https://www.taikoolisanlitun.com/", "https://commons.wikimedia.org/wiki/File:West_Zone_of_Taikoo_Li_Sanlitun_Beijing.jpg"],
    img: { file: "beijing-08.webp", w: 480, h: 640, author: "Charlie fong", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:West_Zone_of_Taikoo_Li_Sanlitun_Beijing.jpg", alt: "ซานลี่ถุน ไท่กู่หลี่", why: "บรรยากาศอาคารและทางเดินสไตล์โมเดิร์นในโซนตะวันตกของย่านซานลี่ถุน ไท่กู่หลี่" }
  },
  "国家大剧院": {
    best: "เปิดเข้าชมภายใน อ.-อา. 09:00-17:00 (ปิดจันทร์, เข้าถึง 16:30, ตั๋ว ¥40)",
    angle: "ถ่ายจากลานริมสระน้ำด้านนอก เห็นโดมไทเทเนียมทรงไข่ครึ่งซีกสะท้อนผิวน้ำเต็มใบ",
    official: "https://www.chncpa.org/",
    src: ["https://www.chncpa.org/cgylx/", "https://www.chncpa.org/", "https://commons.wikimedia.org/wiki/File:National_Centre_for_the_Performing_Arts,_Beijing,_Jan_1_2024.jpg", "https://en.wikipedia.org/wiki/National_Centre_for_the_Performing_Arts_(China)"],
    img: { file: "beijing-09.webp", w: 640, h: 480, author: "P. K. Koo", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:National_Centre_for_the_Performing_Arts,_Beijing,_Jan_1_2024.jpg", alt: "โรงละครแห่งชาติ (ไข่ยักษ์)", why: "มุมระดับสายตาจากขอบสระน้ำด้านนอก เห็นโดมกระจกและไทเทเนียมสะท้อนบนผิวน้ำชัดเจน" }
  },
  "香山公园": {
    best: "ใบไม้แดงเด่นช่วงฤดูใบไม้ร่วง (ต.ค.-พ.ย.); เปิด 06:00-19:30 (เม.ย.-15 พ.ย.) / ถึง 19:00 (16 พ.ย.-มี.ค.)",
    angle: "มองจากเนินเขาหรือจุดชมวิวตามเส้นทางเดินขึ้นยอด เห็นแนวป่าใบไม้แดงคลุมหุบเขา",
    official: "https://www.xiangshan-park.cn/cn/",
    src: ["https://www.xiangshan-park.cn/cn/", "https://zh.wikipedia.org/wiki/%E9%A6%99%E5%B1%B1%E5%85%AC%E5%9B%AD", "https://commons.wikimedia.org/wiki/File:Xiangshan_(Fragrant_Hills)_Park_(30622034487).jpg"],
    img: { file: "beijing-10.webp", w: 480, h: 321, author: "Ludger Heide", license: "CC BY-SA 2.0", page: "https://commons.wikimedia.org/wiki/File:Xiangshan_(Fragrant_Hills)_Park_(30622034487).jpg", alt: "สวนเซียงซาน (ใบไม้เปลี่ยนสี)", why: "ภาพมุมสูงของสวนเซียงซาน ท่ามกลางแมกไม้และสถาปัตยกรรมจีนบนเนินเขา" }
  },
  "成都国际金融中心": {
    angle: "เงยหน้าถ่ายจากถนนหงซิงให้เห็นแพนด้าปีนตึก หรือขึ้นสวนดาดฟ้าชั้น 7 ถ่ายใกล้ด้านหน้า",
    src: ["https://commons.wikimedia.org/wiki/File:The_panda_at_IFS_Chengdu_from_Hongxing_Road.jpg", "https://zh.wikipedia.org/wiki/%E6%88%90%E9%83%BD%E5%9B%BD%E9%99%85%E9%87%91%E8%9E%8D%E4%B8%AD%E5%BF%83"],
    img: { file: "chengdu-11.webp", w: 474, h: 640, author: "David Xuang", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:The_panda_at_IFS_Chengdu_from_Hongxing_Road.jpg", alt: "ไอเอฟเอส เฉิงตู (แพนด้าปีนตึก)", why: "มุมเงยจากฝั่งถนนหงซิง เห็นประติมากรรมแพนด้ายักษ์ 'I am Here' กำลังปีนผนังกระจกอาคาร" }
  },
  "望江楼公园": {
    best: "โซนป่าไผ่เปิดฟรีทุกวัน 06:00-21:00; โซนหอโบราณสถานเปิด 08:00-18:00 (ตั๋ว ¥20)",
    angle: "ถ่ายจากสวนริมแม่น้ำจิ่นเจียง เห็นหอฉงลี่เก๋อ (หวางเจียงโหลว) 4 ชั้นหลังแนวป่าไผ่",
    src: ["https://www.travelchinaguide.com/attraction/sichuan/chengdu/wangjiang_tower.htm", "https://commons.wikimedia.org/wiki/File:Wangjiang_Tower_-_Wangjianglou_Park_-_Chengdu,_China_-_DSC06036.jpg", "https://zh.wikipedia.org/wiki/%E6%9C%9B%E6%B1%9F%E6%A5%BC"],
    img: { file: "chengdu-12.webp", w: 640, h: 427, author: "Daderot", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Wangjiang_Tower_-_Wangjianglou_Park_-_Chengdu,_China_-_DSC06036.jpg", alt: "สวนหวางเจียงโหลว (หอริมแม่น้ำ ป่าไผ่)", why: "หอฉงลี่เก๋อ 4 ชั้นซ้อนยอดแปดเหลี่ยมท่ามกลางสวนและต้นไผ่ในสวนหวางเจียงโหลว" }
  },
  "都江堰景区": {
    best: "เปิด 08:00-18:00 (มี.ค.-พ.ย.) / ถึง 17:30 (ธ.ค.-ก.พ.); เนินเขาอวี้เหล่ยวิวเย็นสวย",
    angle: "ถ่ายจากสะพานแขวนอานหลานหรือจุดชมวิวบนเนินเขา เห็นแนวกั้นแม่น้ำหมิ่นและปากขวดน้ำ",
    src: ["https://www.travelchinaguide.com/attraction/sichuan/chengdu/dujiangyan.htm", "https://en.wikivoyage.org/wiki/Dujiangyan", "https://commons.wikimedia.org/wiki/File:Dujiang_Weir.jpg"],
    img: { file: "chengdu-13.webp", w: 640, h: 270, author: "星星", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Dujiang_Weir.jpg", alt: "ระบบชลประทานตูเจียงเยี่ยน", why: "มุมกว้างเห็นแนวฝายโบราณตูเจียงเยี่ยนและแม่น้ำหมิ่นที่แยกสายไหลผ่านกลางหุบเขา" }
  },
  "乐山大佛": {
    best: "ฤดูใบไม้ผลิ-ร่วงฝนน้อยสุด (ก.ค.-ส.ค. ฝนชุก); เปิด 07:30-18:30 (เม.ย.-7 ต.ค.) / 08:00-17:30",
    angle: "นั่งเรือล่องแม่น้ำหน้าผาหรือมองจากฝั่งตรงข้ามแม่น้ำหมิ่น เห็นพระพุทธรูปแกะสลักสูง 71 ม. เต็มองค์",
    src: ["https://en.wikivoyage.org/wiki/Leshan", "https://www.travelchinaguide.com/attraction/sichuan/leshan/buddha_statue.htm", "https://commons.wikimedia.org/wiki/File:Leshan_Giant_Buddha,_March_2000_02.jpg", "https://en.wikipedia.org/wiki/Leshan_Giant_Buddha"],
    img: { file: "chengdu-14.webp", w: 640, h: 415, author: "Calistemon", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Leshan_Giant_Buddha,_March_2000_02.jpg", alt: "พระใหญ่เล่อซาน", why: "ภาพเต็มองค์พระใหญ่เล่อซานแกะสลักบนหน้าผาริมจุดบรรจบแม่น้ำหมิ่น-ชิงอี-ต้าตู้" }
  },
  "千厮门大桥": {
    best: "ช่วงค่ำหลังเปิดไฟริมแม่น้ำ มองวิวหงหยาตงสว่างไสวจากทางเดินบนสะพาน",
    angle: "เดินบนทางเท้าสะพานเชียนซือเหมินหรือถ่ายจากฝั่งแม่น้ำเจียหลิง เก็บสะพานขึงคู่หงหยาตง",
    src: ["https://en.wikivoyage.org/wiki/Chongqing/Yuzhong", "https://commons.wikimedia.org/wiki/File:Qiansimen_Bridge_(18084953558).jpg", "https://zh.wikipedia.org/wiki/%E5%8D%83%E5%8E%AE%E9%97%A8%E5%98%89%E9%99%B5%E6%B1%9F%E5%A4%A7%E6%A1%A5"],
    img: { file: "chongqing-15.webp", w: 640, h: 480, author: "Bill Thompson from Cambridge, United Kingdom", license: "CC BY-SA 2.0", page: "https://commons.wikimedia.org/wiki/File:Qiansimen_Bridge_(18084953558).jpg", alt: "สะพานเชียนซือเหมิน (วิวหงหยาตงยามค่ำ)", why: "สะพานขึงเชียนซือเหมินทอดข้ามแม่น้ำเจียหลิง เชื่อมฝั่งย่านหงหยาตงและเจียงเป่ย" }
  },
  "大足石刻": {
    best: "โซนเป่าติ่งซานเปิด 09:00-18:00 (หยุดขายตั๋ว 16:00-16:30); ควรไปเช้าเพื่อต่อรถชัตเทิล",
    angle: "เดินตามทางชมหน้าผาที่เขาเป่าติ่งซาน ถ่ายภาพนูนต่ำพระพุทธรูปและวงล้อแห่งชีวิต",
    official: "https://www.dzshike.com/",
    src: ["https://en.wikivoyage.org/wiki/Dazu", "https://www.travelchinaguide.com/attraction/chongqing/dazu.htm", "https://commons.wikimedia.org/wiki/File:Dazu_rock_carvings_1.JPG"],
    img: { file: "chongqing-16.webp", w: 640, h: 427, author: "Truthven", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Dazu_rock_carvings_1.JPG", alt: "ถ้ำแกะสลักต้าจู๋", why: "ภาพรวมงานแกะสลักหินนูนต่ำบนหน้าผาเขาเป่าติ่งซาน เห็นสเกลและรายละเอียดสีสันชัดเจน" }
  },
  "武隆天生三桥": {
    best: "เปิด 08:30-16:30; ไฮซีซัน เม.ย.-ต.ค. ¥155 / โลว์ซีซัน พ.ย.-มี.ค. ¥95 (รวมรถและลิฟต์)",
    angle: "ลงลิฟต์สู่ก้นหุบเขาแล้วเงยหน้าถ่ายลอดใต้สะพานหินธรรมชาติคู่หน้าผาหินปูนสูงชัน",
    official: "https://www.wlkst.com/",
    src: ["https://en.wikivoyage.org/wiki/Wulong", "https://www.wlkst.com/tssq/index.jhtml", "https://commons.wikimedia.org/wiki/File:Wulongtianshengsanqiao.JPG"],
    img: { file: "chongqing-17.webp", w: 640, h: 425, author: "Brookqi", license: "Public domain", page: "https://commons.wikimedia.org/wiki/File:Wulongtianshengsanqiao.JPG", alt: "อุทยานเทียนเชิงซานเฉียวอู่หลง", why: "มุมเงยจากก้นหุบเขาเทียนเชิงซานเฉียว เห็นซุ้มสะพานหินปูนธรรมชาติและหน้าผาสูงตระหง่าน" }
  },
  "永宁门": {
    best: "ช่วงเย็น-ค่ำอากาศไม่ร้อนและไฟกำแพงเมืองเปิด; กำแพงเมืองเปิด 08:00-23:00 (ตั๋ว ¥54)",
    angle: "ถ่ายจากลานด้านนอกประตูใต้ เห็นหอประตูหย่งหนิงและแนวป้อมกำแพงเมืองซีอานเต็มแนว",
    src: ["https://en.wikivoyage.org/wiki/Xi'an", "https://commons.wikimedia.org/wiki/File:20230925_Yongning_Gate_in_Xi'an_01.jpg", "https://zh.wikipedia.org/wiki/%E6%B0%B8%E5%AE%81%E9%97%A8"],
    img: { file: "xian-18.webp", w: 640, h: 427, author: "Windmemories", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:20230925_Yongning_Gate_in_Xi'an_01.jpg", alt: "ประตูหย่งหนิง (ประตูใต้กำแพงเมือง)", why: "ด้านหน้าประตูเมืองหย่งหนิงและหอคอยประตูใต้ของกำแพงเมืองซีอาน" }
  },
  "大明宫国家遗址公园": {
    best: "เปิดตลอดทั้งปี พื้นที่สวนด้านนอก 2 ใน 3 เข้าฟรี โซนซากโบราณสถานใจกลางต้องซื้อตั๋ว",
    angle: "ยืนที่ลานด้านหน้าประตูตานเฟิ่ง (ประตูหลัก) เก็บโครงสร้างประตูวังจำลองและลานกว้าง",
    src: ["https://zh.wikipedia.org/wiki/%E5%A4%A7%E6%98%8E%E5%AE%AB%E5%9B%BD%E5%AE%B6%E9%81%97%E5%9D%80%E5%85%AC%E5%9B%AD", "https://commons.wikimedia.org/wiki/File:Daming_Palace_National_Heritage_Park_-_Danfeng_Gate_01.jpg"],
    img: { file: "xian-19.webp", w: 640, h: 425, author: "xiquinhosilva", license: "CC BY 2.0", page: "https://commons.wikimedia.org/wiki/File:Daming_Palace_National_Heritage_Park_-_Danfeng_Gate_01.jpg", alt: "อุทยานซากวังต้าหมิง", why: "ประตูตานเฟิ่ง ประตูหลักด้านหน้าอุทยานซากวังต้าหมิง พร้อมลานกว้างด้านหน้า" }
  },
  "广仁寺": {
    best: "เปิดทุกวัน 08:00-18:00 เข้าฟรี; ฤดูใบไม้ผลิและใบไม้ร่วงอากาศดีสุด",
    angle: "ถ่ายจากลานด้านหน้าพระอุโบสถ เห็นกำแพงแดง หลังคาทองแบบทิเบต และกงล้ออธิษฐาน",
    src: ["https://en.wikivoyage.org/wiki/Xi'an", "https://commons.wikimedia.org/wiki/File:Guangren_Temple_20240807_15.jpg"],
    img: { file: "xian-20.webp", w: 560, h: 420, author: "沈澄心", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Guangren_Temple_20240807_15.jpg", alt: "วัดกว่างเหริน (วัดทิเบตกำแพงแดงซีอาน)", why: "สถาปัตยกรรมวัดพุทธแบบทิเบตในซีอาน เห็นหลังคาประดับทองและรายละเอียดลวดลายหน้าวิหาร" }
  },
  "西湖": {
    best: "ฤดูใบไม้ผลิ (มี.ค.-พ.ค.) หลิวและดอกท้อผลิบาน; ฤดูใบไม้ร่วงอากาศเย็นชมจันทร์สวย",
    angle: "ถ่ายจากริมทะเลสาบหรือทางเดินสะพานช่วงก่อนพระอาทิตย์ตก เห็นเรือไม้และทิวเขาไกลๆ",
    src: ["https://en.wikivoyage.org/wiki/Hangzhou", "https://zh.wikipedia.org/wiki/%E8%A5%BF%E6%B9%96", "https://commons.wikimedia.org/wiki/File:20090524_Hangzhou_West_Lake_7531.jpg"],
    img: { file: "hangzhou-21.webp", w: 640, h: 425, author: "Jakub Hałun", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:20090524_Hangzhou_West_Lake_7531.jpg", alt: "ทะเลสาบซีหู (ตัวทะเลสาบ)", why: "เรือพายบนผืนน้ำทะเลสาบซีหูยามใกล้พระอาทิตย์ตก มีฉากหลังเป็นทิวเขาและแสงสีทอง" }
  },
  "三潭印月": {
    best: "เด่นช่วงค่ำคืนจันทร์เต็มดวง โดยเฉพาะเทศกาลไหว้พระจันทร์ (ก.ย.-ต.ค.)",
    angle: "ถ่ายจากริมเกาะหรือบนเรือหันออกสู่ผิวน้ำ เห็นเจดีย์หินทรงน้ำเต้า 3 องค์เรียงกลางน้ำ",
    src: ["https://zh.wikipedia.org/wiki/%E4%B8%89%E6%BD%AD%E5%8D%B0%E6%9C%88", "https://commons.wikimedia.org/wiki/File:2014.11.21.110937_Three_Pools_Mirroring_the_Moon_Xihu_Hangzhou.jpg"],
    img: { file: "hangzhou-22.webp", w: 640, h: 427, author: "Hermann Luyken", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:2014.11.21.110937_Three_Pools_Mirroring_the_Moon_Xihu_Hangzhou.jpg", alt: "สามสระฉายจันทร์", why: "เจดีย์หินสามสระฉายจันทร์กลางทะเลสาบซีหู มุมเดียวกับลายบนธนบัตร 1 หยวน" }
  },
  "良渚古城遗址公园": {
    best: "เปิด 09:00-17:00 (เข้าถึง 16:00, ตั๋ว ¥55) ต้องจองชื่อจริงล่วงหน้า 1-7 วัน (จำกัด 5,000 คน/วัน)",
    angle: "เดินชมแนวคันดินกำแพงเมืองโบราณและทุ่งหญ้าเปิดโล่งในโซนซากนครเหลียงจู่",
    official: "https://www.lzsite.cn/",
    src: ["https://www.travelchinaguide.com/attraction/zhejiang/hangzhou/archaeological-ruins-of-liangzhu-city.htm", "https://en.wikivoyage.org/wiki/Hangzhou", "https://commons.wikimedia.org/wiki/File:Liangzhu_Ancient_City_Site,_2016-06-18_09.jpg", "https://zh.wikipedia.org/wiki/%E8%89%AF%E6%B8%9A%E9%81%97%E5%9D%80"],
    img: { file: "hangzhou-23.webp", w: 640, h: 427, author: "Siyuwj", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Liangzhu_Ancient_City_Site,_2016-06-18_09.jpg", alt: "ซากนครเหลียงจู่ (มรดกโลก)", why: "แนวจัดแสดงกำแพงเมืองด้านเหนือและคันดินโบราณยุคก่อนประวัติศาสตร์เหลียงจู่" }
  },
  "广州圆大厦": {
    angle: "ถ่ายจากฝั่งตรงข้ามหรือริมแม่น้ำจูเจียง เก็บอาคารทรงวงแหวนสีทองเต็มวงพร้อมเงาสะท้อนน้ำ",
    src: ["https://commons.wikimedia.org/wiki/File:Guangzhou_Circle_Building.jpg", "https://en.wikipedia.org/wiki/Guangzhou_Circle", "https://zh.wikipedia.org/wiki/%E5%B9%BF%E5%B7%9E%E5%9C%86%E5%A4%A7%E5%8E%A6"],
    img: { file: "guangzhou-24.webp", w: 640, h: 360, author: "CRCHF", license: "CC BY-SA 3.0", page: "https://commons.wikimedia.org/wiki/File:Guangzhou_Circle_Building.jpg", alt: "ตึกกวางโจวเซอร์เคิล (ตึกเหรียญ)", why: "มุมด้านหน้าริมฝั่งน้ำ เห็นตัวอาคารทรงโดนัทสีทองสูง 33 ชั้นที่มีรูตรงกลางชัดเจน" }
  },
  "广州大剧院": {
    best: "เดินชมภายนอกได้ตลอด; รอบการแสดงมักเริ่มราว 20:00 (ควรมาถึงก่อน 30 นาที)",
    angle: "ถ่ายจากลานจูเจียงนิวทาวน์ เห็นอาคารทรงก้อนกรวดคู่ของซาฮา ฮาดิด คู่กับแคนตันทาวเวอร์",
    official: "https://www.gzdjy.org/",
    src: ["https://zh.wikivoyage.org/wiki/%E5%B9%BF%E5%B7%9E", "https://www.gzdjy.org/", "https://commons.wikimedia.org/wiki/File:Guangzhou_Opera_House_and_Canton_Tower.JPG", "https://en.wikipedia.org/wiki/Guangzhou_Opera_House"],
    img: { file: "guangzhou-25.webp", w: 640, h: 480, author: "Ecow", license: "CC0", page: "https://commons.wikimedia.org/wiki/File:Guangzhou_Opera_House_and_Canton_Tower.JPG", alt: "โรงละครกวางโจว (ซาฮา ฮาดิด)", why: "อาคารโรงละครกวางโจวดีไซน์หินกรวดเฉียงมุมโมเดิร์น โดยมีแคนตันทาวเวอร์เป็นฉากหลัง" }
  },
  "猎德大桥": {
    angle: "ถ่ายจากทางเดินริมแม่น้ำจูเจียงหรือทางเท้าบนสะพาน เห็นเสาสะพานทรงเปลือกหอยคู่แคนตันทาวเวอร์",
    src: ["https://commons.wikimedia.org/wiki/File:Liede_Bridge_%26_Canton_Tower.jpg", "https://zh.wikipedia.org/wiki/%E7%8C%8E%E5%BE%B7%E5%A4%A7%E6%A1%A5"],
    img: { file: "guangzhou-26.webp", w: 640, h: 480, author: "钉钉", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Liede_Bridge_%26_Canton_Tower.jpg", alt: "สะพานเลี่ยเต๋อ (วิวหอคอยกวางโจว)", why: "สะพานแขวนเสาเดี่ยวเลี่ยเต๋อข้ามแม่น้ำจูเจียง เคียงคู่หอคอยแคนตันทาวเวอร์" }
  },
  "深圳市民中心": {
    angle: "เดินขึ้นจุดชมวิวยอดเขาเหลียนฮวาซาน มองลงมาเห็นหลังคาปีกนกและแนวตึกระฟ้าฝูเถียนเต็มตา",
    src: ["https://commons.wikimedia.org/wiki/File:Night_of_Civic_Center_Shenzhen_from_Lianhua_Mountain.jpg", "https://zh.wikipedia.org/wiki/%E5%B8%82%E6%B0%91%E4%B8%AD%E5%BF%83_%28%E6%B7%B1%E5%9C%B3%29", "https://en.wikipedia.org/wiki/Civic_Center_(Shenzhen)"],
    img: { file: "shenzhen-27.webp", w: 560, h: 373, author: "Sparktour", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Night_of_Civic_Center_Shenzhen_from_Lianhua_Mountain.jpg", alt: "ศูนย์ประชาชนเซินเจิ้น (หลังคาปีกนก)", why: "มุมสูงยามค่ำจากยอดเขาเหลียนฮวาซาน เห็นหลังคาปีกนกเปิดไฟสว่างกลางย่านฝูเถียน" }
  },
  "大鹏所城": {
    best: "เข้าชมฟรี โซนพิพิธภัณฑ์และบ้านโบราณเปิด จ.-ศ. 09:30-18:00 (ตรอกซอยชมภายนอกได้ทั่วไป)",
    angle: "เดินถ่ายจากซุ้มประตูเมืองเก่าและตรอกบ้านหินสมัยราชวงศ์หมิง-ชิง",
    src: ["https://en.wikivoyage.org/wiki/Shenzhen/East", "https://commons.wikimedia.org/wiki/File:Dapeng_Fortress,_Shenzhen_(3).jpg", "https://en.wikipedia.org/wiki/Dapeng_Fortress"],
    img: { file: "shenzhen-28.webp", w: 480, h: 320, author: "Dinkun Chen", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Dapeng_Fortress,_Shenzhen_(3).jpg", alt: "เมืองป้อมต้าเผิง", why: "บรรยากาศซอยเมืองเก่าและบ้านเรือนอนุรักษ์สมัยราชวงศ์หมิง-ชิงภายในเมืองป้อมต้าเผิง" }
  },
  "伏尔加庄园": {
    best: "เที่ยวได้ตลอดทั้งปี; ฤดูหิมะและสไลเดอร์น้ำแข็งเปิด 1 ธ.ค.-28 ก.พ. (บัตรปกติ ¥120)",
    angle: "ถ่ายจากลานด้านหน้าโบสถ์ไม้เซนต์นิโคลัสจำลอง ให้เห็นยอดโดมหัวหอมและสวนสไตล์รัสเซีย",
    src: ["https://en.wikipedia.org/wiki/Volga_Manor", "https://zh.wikivoyage.org/wiki/%E5%93%88%E5%B0%94%E6%BB%A8", "https://commons.wikimedia.org/wiki/File:%E5%93%88%E5%B0%94%E6%BB%A8%E5%9C%A3%E5%B0%BC%E5%8F%A4%E6%8B%89%E6%95%99%E5%A0%82_%E4%BC%8F%E5%B0%94%E5%8A%A0%E5%BA%84%E5%9B%AD_20240519.jpg"],
    img: { file: "harbin-29.webp", w: 480, h: 640, author: "Hehua", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:%E5%93%88%E5%B0%94%E6%BB%A8%E5%9C%A3%E5%B0%BC%E5%8F%A4%E6%8B%89%E6%95%99%E5%A0%82_%E4%BC%8F%E5%B0%94%E5%8A%A0%E5%BA%84%E5%9B%AD_20240519.jpg", alt: "ฟอลกาแมเนอร์ (หมู่บ้านรัสเซีย)", why: "โบสถ์ไม้เซนต์นิโคลัสจำลอง จุดเด่นหลักภายในสวนสถาปัตยกรรมรัสเซียฟอลกาแมเนอร์" }
  },
  "哈尔滨文庙": {
    best: "เปิด 08:30-16:30 เข้าฟรี (ปิดทุกวันพุธ)",
    angle: "ถ่ายจากลานหินหน้าวิหารต้าเฉิงเตี้ยน เห็นบันไดหินแกะสลักและหลังคากระเบื้องเคลือบสีเหลือง",
    src: ["https://en.wikivoyage.org/wiki/Harbin", "https://commons.wikimedia.org/wiki/File:Harbin_Confucian_Temple_1.jpg", "https://zh.wikipedia.org/wiki/%E5%93%88%E5%B0%94%E6%BB%A8%E6%96%87%E5%BA%99"],
    img: { file: "harbin-30.webp", w: 560, h: 420, author: "EditQ", license: "CC BY-SA 4.0", page: "https://commons.wikimedia.org/wiki/File:Harbin_Confucian_Temple_1.jpg", alt: "วิหารขงจื๊อฮาร์บิน", why: "ด้านหน้าวิหารหลักในวิหารขงจื๊อฮาร์บิน เห็นแนวหลังคาจีนและซุ้มลานด้านหน้า" }
  }
};

/* แปลงรูปแบบไฟล์งานวิจัย (cn-spots-research.json: รายการ {zh,best_time,best_time_src,angle,angle_src,official_url,image{...}})
   best_time_src/angle_src เป็นสตริง URL หรืออาร์เรย์ของ URL หรืออาร์เรย์ของ {url,title,accessed_at} ก็ได้
   ไม่ใส่ img ให้ (ต้องมีไฟล์ที่ย่อแล้วใน img/spots/ ก่อน) · ข้ามช่องที่ค่าว่าง/ไม่มีแหล่งอ้างอิง · รับเฉพาะ URL https */
function sxFromResearch(rows) {
  const urls = v => [].concat(v || []).map(x => typeof x === "string" ? x : x && x.url).filter(u => /^https:\/\//.test(u || ""));
  const out = {};
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || !r.zh) continue;
    const e = {}, srcs = [];
    const b = urls(r.best_time_src), a = urls(r.angle_src);
    if (r.best_time && b.length) { e.best = String(r.best_time); srcs.push(...b); }
    if (r.angle && a.length) { e.angle = String(r.angle); srcs.push(...a); }
    if (/^https:\/\//.test(r.official_url || "")) e.official = r.official_url;
    const u = [...new Set(srcs)];
    if (u.length) e.src = u.length === 1 ? u[0] : u;
    if (Object.keys(e).length) out[r.zh] = e;
  }
  return out;
}

const sxFind = zh => {
  if (!zh) return null;
  if (SX_DATA[zh]) return SX_DATA[zh];
  for (const k of Object.keys(SX_DATA)) if ((SX_DATA[k].alias || []).includes(zh)) return SX_DATA[k];
  return null;
};
const sxKey = zh => { const e = sxFind(zh); return e ? Object.keys(SX_DATA).find(k => SX_DATA[k] === e) : ""; };
const sxHas = zh => !!sxFind(zh);
/* รูปที่ย่อเก็บในแอป (ใช้เป็นรูปย่อในรายการแนะนำด้วย: ใช้ได้ในจีนที่ Wikimedia เข้าไม่ถึง) */
const sxImg = zh => { const e = sxFind(zh); return e && e.img ? e.img : null; };
/* ลิงก์ค้นหา 小红书 ต่อหัวข้อ: ผู้ใช้กดเองเท่านั้น (ไม่ดึงเนื้อหามาเก็บ) */
const sxRn = (zh, kind) => {
  const e = sxFind(zh) || {}, base = e.rn || zh;
  return xhsUrl(kind === "angle" ? base + " 机位" : kind === "time" ? base + " 最佳时间" : base);
};
/* บล็อก "ก่อนไป" (HTML) — คืนค่าว่างถ้าไม่ใช่จีนหรือไม่มีข้อมูล */
function sxHTML(zh, cn, noHead) {
  const e = sxFind(zh);
  if (!e || cn === false) return "";
  const A = (cls, ic, t, href) => `<a class="sx-chip ${cls}" href="${esc(href)}" target="_blank" rel="noopener"><i>${ic}</i><span>${t}</span></a>`;
  const im = e.img;
  const fig = im ? `<figure class="sx-fig"><img class="sx-img" src="img/spots/${esc(im.file)}" width="${im.w}" height="${im.h}" loading="lazy" alt="${esc(im.alt)}"><figcaption><span>ภาพ</span>: ${esc(im.author)} · ${esc(im.license)} · <a href="${esc(im.page)}" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>` : "";
  const row = (ic, t, v) => v ? `<div class="sx-r"><b>${ic} ${t}</b><span>${esc(v)}</span></div>` : "";
  const srcs = e.src ? [].concat(e.src) : [];
  const chips = [
    A("xhs", "📕", "รีวิว", sxRn(zh, "review")),
    A("xhs", "📕", "มุมถ่ายรูป", sxRn(zh, "angle")),
    A("xhs", "📕", "ช่วงเวลา", sxRn(zh, "time")),
    e.official ? A("off", "🏛️", "เว็บทางการ", e.official) : "",
    srcs.length === 1 ? A("src", "🔎", "แหล่งข้อมูล", srcs[0]) : ""
  ].join("");
  const srcList = srcs.length > 1 ? `<details class="sx-src"><summary>🔎 แหล่งข้อมูล</summary>${srcs.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>`).join("")}</details>` : "";
  return `<div class="sx">${noHead ? "" : `<div class="sh-gh">🧳 ก่อนไป</div>`}${fig}${row("🕒", "ช่วงเวลาแนะนำ", e.best)}${row("📸", "มุมที่แนะนำ", e.angle)}<div class="sx-chips">${chips}</div>${srcList}<p class="sx-w">รีวิวบน 小红书 เป็นของผู้ใช้ภายนอก แอปนี้ไม่ได้ดึงหรือรับรอง</p>${e.best || e.angle ? `<p class="sx-w">ช่วงเวลา/มุมเป็นคำแนะนำทั่วไป ตรวจเวลาเปิดจริงก่อนไป</p>` : ""}</div>`;
}
/* รูปเสีย/ออฟไลน์ที่ยังไม่เคยแคช: ซ่อนรูป+เครดิต เหลือแต่ข้อความ */
document.addEventListener("error", ev => { const t = ev.target; if (t && t.classList && t.classList.contains("sx-img")) { const f = t.closest(".sx-fig"); if (f) f.hidden = true; } }, true);
