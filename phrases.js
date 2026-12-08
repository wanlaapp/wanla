/* คำที่ใช้บ่อย: th = ความหมายไทย, zh = จีนกลาง (ตัวย่อ), py = พินอิน
   {P} = ที่ใส่ชื่อสถานที่ภาษาจีนของสถานที่ที่เลือก */
const PHRASES = [
  { id: "ask", title: "ถามทาง", items: [
    { th: "ขอโทษครับ/ค่ะ ไป [สถานที่นี้] ไปทางไหน", zh: "请问，去{P}怎么走？", py: "Qǐngwèn, qù {P} zěnme zǒu?", place: true },
    { th: "ขอโทษครับ/ค่ะ [สถานที่นี้] อยู่ที่ไหน", zh: "请问，{P}在哪里？", py: "Qǐngwèn, {P} zài nǎlǐ?", place: true },
    { th: "สถานีรถไฟฟ้าที่ใกล้ที่สุดอยู่ที่ไหน", zh: "请问，最近的地铁站在哪里？", py: "Qǐngwèn, zuìjìn de dìtiězhàn zài nǎlǐ?" },
    { th: "ต้องออกทางออกไหน", zh: "请问，应该从哪个出口出去？", py: "Qǐngwèn, yīnggāi cóng nǎge chūkǒu chūqù?" },
    { th: "เดินไปไกลไหม", zh: "走路过去远吗？", py: "Zǒulù guòqù yuǎn ma?" },
    { th: "ห้องน้ำอยู่ที่ไหน", zh: "请问，洗手间在哪里？", py: "Qǐngwèn, xǐshǒujiān zài nǎlǐ?" }
  ] },
  { id: "taxi", title: "แท็กซี่ / รถ", items: [
    { th: "คุณคนขับ ช่วยพาไป [สถานที่นี้] หน่อย", zh: "师傅，请带我去{P}。", py: "Shīfu, qǐng dài wǒ qù {P}.", place: true },
    { th: "ช่วยเปิดมิเตอร์ด้วย", zh: "请打表。", py: "Qǐng dǎbiǎo." },
    { th: "จอดตรงนี้ได้เลย", zh: "请在这里停车。", py: "Qǐng zài zhèlǐ tíngchē." },
    { th: "ยังต้องใช้เวลาอีกนานไหม", zh: "还要多久？", py: "Hái yào duōjiǔ?" },
    { th: "ขอใบเสร็จ", zh: "请给我发票。", py: "Qǐng gěi wǒ fāpiào." }
  ] },
  { id: "food", title: "ร้านอาหาร", items: [
    { th: "ขอเมนูหน่อย", zh: "请给我菜单。", py: "Qǐng gěi wǒ càidān." },
    { th: "ไม่เผ็ด", zh: "不要辣。", py: "Bú yào là." },
    { th: "เผ็ดนิดเดียว", zh: "微辣。", py: "Wēi là." },
    { th: "ไม่ใส่ผักชี", zh: "不要香菜。", py: "Bú yào xiāngcài." },
    { th: "ฉันแพ้ถั่วลิสง", zh: "我对花生过敏。", py: "Wǒ duì huāshēng guòmǐn." },
    { th: "ขอน้ำร้อนหนึ่งแก้ว", zh: "请给我一杯热水。", py: "Qǐng gěi wǒ yì bēi rè shuǐ." },
    { th: "เก็บเงินด้วย", zh: "买单。", py: "Mǎidān." }
  ] },
  { id: "shop", title: "ช้อปปิ้ง / จ่ายเงิน", items: [
    { th: "อันนี้เท่าไหร่", zh: "这个多少钱？", py: "Zhège duōshao qián?" },
    { th: "ลดหน่อยได้ไหม", zh: "可以便宜一点吗？", py: "Kěyǐ piányi yìdiǎn ma?" },
    { th: "จ่ายด้วย Alipay ได้ไหม", zh: "可以用支付宝吗？", py: "Kěyǐ yòng Zhīfùbǎo ma?" },
    { th: "รับบัตรเครดิตต่างประเทศไหม", zh: "可以用外国信用卡吗？", py: "Kěyǐ yòng wàiguó xìnyòngkǎ ma?" },
    { th: "ขอลองได้ไหม", zh: "可以试一下吗？", py: "Kěyǐ shì yíxià ma?" }
  ] },
  { id: "basic", title: "ทั่วไป", items: [
    { th: "สวัสดี", zh: "你好。", py: "Nǐ hǎo." },
    { th: "ขอบคุณ", zh: "谢谢。", py: "Xièxie." },
    { th: "ขอโทษ / ขอทาง", zh: "不好意思。", py: "Bù hǎoyìsi." },
    { th: "ไม่เป็นไร", zh: "没关系。", py: "Méi guānxi." },
    { th: "พูดช้าๆ หน่อยได้ไหม", zh: "请说慢一点。", py: "Qǐng shuō màn yìdiǎn." },
    { th: "คุณพูดภาษาอังกฤษได้ไหม", zh: "你会说英语吗？", py: "Nǐ huì shuō Yīngyǔ ma?" },
    { th: "ฉันพูดจีนไม่ได้ ฟังไม่เข้าใจ", zh: "我不会说中文，我听不懂。", py: "Wǒ bú huì shuō Zhōngwén, wǒ tīng bù dǒng." }
  ] },
  { id: "help", title: "ฉุกเฉิน", items: [
    { th: "ช่วยฉันด้วย", zh: "请帮帮我！", py: "Qǐng bāngbang wǒ!" },
    { th: "ช่วยเรียกรถพยาบาลด้วย", zh: "请帮我叫救护车！", py: "Qǐng bāng wǒ jiào jiùhùchē!" },
    { th: "ช่วยแจ้งตำรวจด้วย", zh: "请帮我报警。", py: "Qǐng bāng wǒ bàojǐng." },
    { th: "พาสปอร์ตของฉันหาย", zh: "我的护照丢了。", py: "Wǒ de hùzhào diū le." },
    { th: "โรงพยาบาลอยู่ที่ไหน", zh: "请问，医院在哪里？", py: "Qǐngwèn, yīyuàn zài nǎlǐ?" }
  ] }
];
const fillPhrase = (ph, place) => ph.place ? { th: ph.th, zh: ph.zh.replace("{P}", place), py: ph.py.replace("{P}", "···") } : ph;

/* วลีญี่ปุ่นพื้นฐาน (ข้อความอย่างเดียว ยังไม่มีเสียงสังเคราะห์: รอตรวจสัญญาอนุญาตของโมเดลเสียงก่อน)
   zh = ประโยคญี่ปุ่น (ใช้ชื่อฟิลด์เดิมเพื่อใช้หน้าจอร่วมกัน), py = โรมาจิ · {P} = ชื่อสถานที่ภาษาญี่ปุ่น
   เขียนโดยทีมพัฒนา ยังไม่ได้ให้เจ้าของภาษาตรวจ */
const PHRASES_JA = [
  { id: "ask", title: "ถามทาง", items: [
    { th: "ขอโทษครับ/ค่ะ [สถานที่นี้] อยู่ที่ไหน", zh: "すみません、{P}はどこですか？", py: "Sumimasen, {P} wa doko desu ka?", place: true },
    { th: "ไป [สถานที่นี้] ไปยังไง", zh: "{P}への行き方を教えてください。", py: "{P} e no ikikata o oshiete kudasai.", place: true },
    { th: "สถานีที่ใกล้ที่สุดอยู่ที่ไหน", zh: "最寄りの駅はどこですか？", py: "Moyori no eki wa doko desu ka?" },
    { th: "ต้องออกทางออกหมายเลขอะไร", zh: "何番出口ですか？", py: "Nan-ban deguchi desu ka?" },
    { th: "เดินไปได้ไหม", zh: "歩いて行けますか？", py: "Aruite ikemasu ka?" },
    { th: "ห้องน้ำอยู่ที่ไหน", zh: "トイレはどこですか？", py: "Toire wa doko desu ka?" }
  ] },
  { id: "taxi", title: "แท็กซี่", items: [
    { th: "ช่วยพาไป [สถานที่นี้] หน่อย", zh: "{P}までお願いします。", py: "{P} made onegai shimasu.", place: true },
    { th: "จอดตรงนี้ได้เลย", zh: "ここで止めてください。", py: "Koko de tomete kudasai." },
    { th: "ยังต้องใช้เวลาอีกนานไหม", zh: "あとどのくらいかかりますか？", py: "Ato dono kurai kakarimasu ka?" },
    { th: "ขอใบเสร็จ", zh: "領収書をください。", py: "Ryōshūsho o kudasai." }
  ] },
  { id: "food", title: "ร้านอาหาร", items: [
    { th: "สองคนครับ/ค่ะ", zh: "二人です。", py: "Futari desu." },
    { th: "ขอเมนูหน่อย", zh: "メニューをお願いします。", py: "Menyū o onegai shimasu." },
    { th: "ขอที่นั่งปลอดบุหรี่", zh: "禁煙席をお願いします。", py: "Kin'en-seki o onegai shimasu." },
    { th: "ขอตัวนี้", zh: "これをください。", py: "Kore o kudasai." },
    { th: "ไม่เผ็ด", zh: "辛くしないでください。", py: "Karaku shinaide kudasai." },
    { th: "ฉันแพ้ถั่วลิสง", zh: "ピーナッツアレルギーがあります。", py: "Pīnattsu arerugī ga arimasu." },
    { th: "ขอน้ำเปล่า", zh: "お水をください。", py: "Omizu o kudasai." },
    { th: "เก็บเงินด้วย", zh: "お会計をお願いします。", py: "Okaikei o onegai shimasu." }
  ] },
  { id: "shop", title: "ช้อปปิ้ง / จ่ายเงิน", items: [
    { th: "อันนี้เท่าไหร่", zh: "これはいくらですか？", py: "Kore wa ikura desu ka?" },
    { th: "รับบัตรเครดิตไหม", zh: "クレジットカードは使えますか？", py: "Kurejitto kādo wa tsukaemasu ka?" },
    { th: "ขอคืนภาษี (Tax Free) ได้ไหม", zh: "免税できますか？", py: "Menzei dekimasu ka?" },
    { th: "ขอลองได้ไหม", zh: "試着してもいいですか？", py: "Shichaku shite mo ii desu ka?" }
  ] },
  { id: "basic", title: "ทั่วไป", items: [
    { th: "สวัสดี", zh: "こんにちは。", py: "Konnichiwa." },
    { th: "ขอบคุณ", zh: "ありがとうございます。", py: "Arigatō gozaimasu." },
    { th: "ขอโทษ / ขอทาง", zh: "すみません。", py: "Sumimasen." },
    { th: "ไม่เป็นไร / ไม่ต้องครับ", zh: "大丈夫です。", py: "Daijōbu desu." },
    { th: "พูดช้าๆ หน่อยได้ไหม", zh: "ゆっくり話してください。", py: "Yukkuri hanashite kudasai." },
    { th: "คุณพูดภาษาอังกฤษได้ไหม", zh: "英語は話せますか？", py: "Eigo wa hanasemasu ka?" },
    { th: "ฉันพูดญี่ปุ่นไม่ได้", zh: "日本語は話せません。", py: "Nihongo wa hanasemasen." },
    { th: "ไม่เข้าใจ", zh: "わかりません。", py: "Wakarimasen." }
  ] },
  { id: "help", title: "ฉุกเฉิน", items: [
    { th: "ช่วยฉันด้วย", zh: "助けてください！", py: "Tasukete kudasai!" },
    { th: "ช่วยเรียกรถพยาบาลด้วย", zh: "救急車を呼んでください。", py: "Kyūkyūsha o yonde kudasai." },
    { th: "ช่วยแจ้งตำรวจด้วย", zh: "警察を呼んでください。", py: "Keisatsu o yonde kudasai." },
    { th: "พาสปอร์ตของฉันหาย", zh: "パスポートをなくしました。", py: "Pasupōto o nakushimashita." },
    { th: "โรงพยาบาลอยู่ที่ไหน", zh: "病院はどこですか？", py: "Byōin wa doko desu ka?" }
  ] }
];
/* ชุดวลีตามประเทศของทริป (จีน = ชุดเดิม) */
const phrasesNow = () => tripCountry() === "jp" ? PHRASES_JA : PHRASES;
