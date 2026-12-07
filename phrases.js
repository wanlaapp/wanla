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
