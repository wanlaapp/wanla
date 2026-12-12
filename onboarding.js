/* ===== สอนใช้งานตอนเปิดแอปครั้งแรก (ปัดซ้าย-ขวา ข้ามได้ ดูอีกครั้งได้จากแท็บกระเป๋า) ===== */
const OB_KEY = "cd-onboard-v1";
const OB_SLIDES_TH = [
  { ic: '<img src="icon-512.png" alt="">', logo: true, t: "ยินดีต้อนรับสู่ Wanla", b: ["ขอวันลา ไปเที่ยวจีนหรือญี่ปุ่น 玩啦 · วางแผนเที่ยวรายวัน เห็นทุกจุดบนแผนที่", "ระยะทาง เวลาเดินทาง และเวลาถึงแต่ละจุด คำนวณให้เอง", "จีน: แผนที่ถนนและรถไฟฟ้าออฟไลน์ 9 เมือง: เฉิงตู ปักกิ่ง เซี่ยงไฮ้ ฮาร์บิน ฉงชิ่ง กว่างโจว เซินเจิ้น ซีอาน หางโจว", "ญี่ปุ่น: โตเกียว และเซนได (แผนที่ถนน ถ้าไฟล์ออฟไลน์ยังไม่พร้อมจะใช้แผนที่ออนไลน์แทน)"] },
  { ic: "🗺️", t: "เริ่มจากทริปของคุณ", b: ["กด <b>☰ ทริปทั้งหมด</b> มุมขวาบน เพื่อสร้างทริปใหม่ เลือกประเทศ (จีนหรือญี่ปุ่น) แล้วเลือกเมือง วันเริ่ม และจำนวนวัน", "แตะ <b>วันที่</b> แถบด้านบน เพื่อดูแผนของแต่ละวัน", "แผนที่และการ์ดเลื่อนบนแผนที่ บอกลำดับจุดของวันนั้น", "แท็บ <b>ปฏิทิน</b>: ดูวันหยุดของจีนหรือญี่ปุ่น หรือเทียบสองประเทศ ว่าช่วงไหนคนเยอะ"] },
  { ic: "➕", t: "เพิ่มที่เที่ยว ที่กิน", b: ["กด <b>+ เพิ่มสถานที่</b> แล้วพิมพ์ชื่อ หรือสิ่งที่อยากหา เช่น <b>หม้อไฟ</b> <b>ชานม</b> <b>วัด</b> แอปเรียงร้านใกล้ที่พักให้", "หรือเลือกจาก <b>⭐ ที่เที่ยวฮิต</b> ของแต่ละเมือง", "ลาก <b>⠿</b> เพื่อสลับลำดับ แตะ <b>🕘 เวลา</b> ที่การ์ดเพื่อตั้งเวลาอยู่หรือเวลานัด"] },
  { ic: "🚇", t: "ไปยังไง ถามยังไง", b: ["ปุ่ม <b>🧭 พาไปเลย</b> เปิดนำทางใน Amap สำหรับทริปจีน (แผนที่ที่ใช้ได้ดีที่สุดในจีน) หรือ Google Maps สำหรับทริปญี่ปุ่น", "ในการ์ดสถานที่ ปุ่ม <b>สายรถไฟฟ้าในแอป</b> (จีน) บอกขึ้นสายไหน ลงที่ไหน เดินกี่นาที · ทริปญี่ปุ่นใช้ปุ่ม <b>พาไปเลย</b> เปิดเส้นทางรถไฟใน Google Maps ได้ฟรี", "แท็บ <b>พูดจีน</b> (ญี่ปุ่น: <b>พูดญี่ปุ่น</b>): แตะประโยคเพื่อเปิดตัวใหญ่ให้คนท้องถิ่นอ่าน · ในจีนกด 🔊 ฟังเสียงได้ด้วย"] },
  { ic: "✈️", t: "ก่อนออกเดินทาง", b: ["<b>ติดตั้งแอปลงหน้าจอโฮม</b> (วิธีอยู่ในแท็บกระเป๋า) จะใช้แบบออฟไลน์ได้", "<b>ดาวน์โหลดแผนที่ออฟไลน์</b> ของเมืองที่จะไป ตอนยังมีไวไฟ", "แท็บ <b>กระเป๋า</b>: อ่านตั๋วเครื่องบิน เช็กเกต เช็กลิสต์ สำรองข้อมูล และสมัครบัญชี (ไม่บังคับ) เพื่อแยกข้อมูลแต่ละคนและซิงก์ข้ามเครื่อง"], last: true }
];
const OB_SLIDES_EN = [
  { ic: '<img src="icon-512.png" alt="">', logo: true, t: "Welcome to Wanla", b: ["Plan your China or Japan trip day by day and see every stop on the map", "Distances, travel times and arrival times are calculated for you", "China: offline street and metro maps for 9 cities: Chengdu, Beijing, Shanghai, Harbin, Chongqing, Guangzhou, Shenzhen, Xi'an, Hangzhou", "Japan: Tokyo and Sendai (street maps; if the offline file isn't ready yet, an online map is used instead)"] },
  { ic: "🗺️", t: "Start with your trip", b: ["Tap <b>☰ All trips</b> at the top right to create a trip: pick the country (China or Japan), then the city, start date and number of days", "Tap a <b>date</b> in the top bar to see that day's plan", "The map and the cards below it show the order of the day's stops", "<b>Calendar</b> tab: see public holidays for China or Japan, or compare the two, to know when it gets crowded"] },
  { ic: "➕", t: "Add places to see and eat", b: ["Tap <b>+ Add place</b> and type a name or what you're after, e.g. <b>hotpot</b> <b>milk tea</b> <b>temple</b>; the app sorts results near your hotel", "Or pick from each city's <b>⭐ Popular places</b>", "Drag <b>⠿</b> to reorder; tap the <b>🕘 time</b> on a card to set how long you stay or an appointment time"] },
  { ic: "🚇", t: "Getting there, and asking the way", b: ["The <b>🧭 Go</b> button opens navigation in Amap for China trips (the best map app in China) or Google Maps for Japan trips", "In a place card, <b>Metro lines in app</b> (China) tells you which line, where to get off and how many minutes you walk · on Japan trips use <b>Go</b> to open train routes in Google Maps for free", "<b>Chinese phrases</b> tab (Japan: <b>Japanese phrases</b>): tap a phrase to show it large to a local; in China you can also tap 🔊 to hear it"] },
  { ic: "✈️", t: "Before you travel", b: ["<b>Install the app to your home screen</b> (instructions in the Bag tab) to use it offline", "<b>Download offline maps</b> for your cities while you still have Wi-Fi", "<b>Bag</b> tab: read flight tickets, check gates, checklist, backup, and sign up (optional) to keep data separate per person and sync across devices"], last: true }
];
/* japanOn:false (config.js) = หน้าสอนใช้งานพูดถึงจีนอย่างเดียว (ไม่แก้ข้อความเดิม แค่ตัดส่วนญี่ปุ่นตอนแสดง) */
const obCn = (slides) => slides.map(s => Object.assign({}, s, { b: s.b.filter(x => !/^(ญี่ปุ่น|Japan): /.test(x)).map(x => x
  .replace("จีนหรือญี่ปุ่น", "จีน").replace("China or Japan trip", "China trip")
  .replace("เลือกประเทศ (จีนหรือญี่ปุ่น) แล้วเลือกเมือง", "เลือกเมือง").replace("pick the country (China or Japan), then the city", "pick the city")
  .replace("ดูวันหยุดของจีนหรือญี่ปุ่น หรือเทียบสองประเทศ", "ดูวันหยุดของจีน").replace("public holidays for China or Japan, or compare the two,", "public holidays for China")
  .replace(" หรือ Google Maps สำหรับทริปญี่ปุ่น", "").replace(" or Google Maps for Japan trips", "")
  .replace(/ · ทริปญี่ปุ่น[^"]*$/, "").replace(/ · on Japan trips[^"]*$/, "")
  .replace(" (ญี่ปุ่น: <b>พูดญี่ปุ่น</b>)", "").replace(" (Japan: <b>Japanese phrases</b>)", "")) }));
const OB_SLIDES = (LANG === "en" ? OB_SLIDES_EN : OB_SLIDES_TH);
const OB_SLIDES_SHOWN = japanOn() ? OB_SLIDES : obCn(OB_SLIDES);   // หน้าสอนใช้งานภาษาอังกฤษเขียนแยกไว้ (ประโยคมี <b> แทรก แปลทีละชิ้นแล้วอ่านไม่เป็นธรรมชาติ)

function showOnboarding() {
  if (document.getElementById("ob")) return;
  const el = document.createElement("div");
  el.id = "ob"; el.className = "ob"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "วิธีใช้แอป");
  el.innerHTML = `<button class="ob-skip" data-ob="skip">ข้าม</button>
    <div class="ob-track" id="ob-track">${OB_SLIDES_SHOWN.map((s, i) => `<section class="ob-slide">
      <div class="ob-ic${s.logo ? " logo" : ""}" aria-hidden="true">${s.ic}</div><div class="ob-step">${i + 1} / ${OB_SLIDES_SHOWN.length}</div>
      <h2>${s.t}</h2><ul>${s.b.map(x => `<li>${x}</li>`).join("")}</ul>
      ${s.last && typeof isStandalone === "function" && !isStandalone() ? `<p class="ob-note">${OS === "ios" ? "iPhone: เปิดใน Safari → แตะแชร์ ⬆︎ → \"เพิ่มไปยังหน้าจอโฮม\"" : OS === "android" ? "Android: เมนู ⋮ ของ Chrome → \"ติดตั้งแอป\"" : "เปิดลิงก์นี้บนมือถือแล้วติดตั้งลงหน้าจอโฮม"}</p>` : ""}
    </section>`).join("")}</div>
    <div class="ob-foot"><div class="ob-dots">${OB_SLIDES_SHOWN.map((_, i) => `<i data-ob-dot="${i}"></i>`).join("")}</div>
      <div class="ob-btns"><button class="btn" data-ob="prev">ย้อน</button><button class="btn primary" data-ob="next" style="--c:var(--accent)">ถัดไป</button></div></div>`;
  document.body.appendChild(el); document.body.classList.add("ob-open");
  try { if (!(history.state && history.state.ob)) history.pushState({ ob: 1 }, ""); } catch (e) { }   // ปุ่มย้อนกลับของ Android = ปิดหน้าสอน
  const track = el.querySelector("#ob-track"), N = OB_SLIDES_SHOWN.length;
  const idx = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const go = i => track.scrollTo({ left: Math.max(0, Math.min(N - 1, i)) * track.clientWidth, behavior: "smooth" });
  const sync = () => {
    const i = idx();
    el.querySelectorAll("[data-ob-dot]").forEach((d, k) => d.classList.toggle("on", k === i));
    el.querySelector('[data-ob="prev"]').style.visibility = i === 0 ? "hidden" : "visible";
    el.querySelector('[data-ob="next"]').textContent = i === N - 1 ? "เริ่มใช้งาน" : "ถัดไป";
    el.querySelector(".ob-skip").style.visibility = i === N - 1 ? "hidden" : "visible";
  };
  track.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  const done = () => { try { localStorage.setItem(OB_KEY, "1"); } catch (e) { } el.remove(); document.body.classList.remove("ob-open"); try { if (!localStorage.getItem("cd-start-v1") && typeof startScreen === "function") setTimeout(startScreen, 150); } catch (e) { } };
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-ob], [data-ob-dot]"); if (!b) return;
    if (b.dataset.obDot !== undefined) return go(+b.dataset.obDot);
    const a = b.dataset.ob;
    if (a === "skip") return done();
    if (a === "prev") return go(idx() - 1);
    if (a === "next") return idx() >= N - 1 ? done() : go(idx() + 1);
  });
  document.addEventListener("keydown", function k(e) { if (!document.getElementById("ob")) return document.removeEventListener("keydown", k); if (e.key === "ArrowRight") go(idx() + 1); if (e.key === "ArrowLeft") go(idx() - 1); if (e.key === "Escape") done(); });
  sync();
}
/* เปิดอัตโนมัติครั้งแรก */
(function () {
  let seen = false; try { seen = !!localStorage.getItem(OB_KEY); } catch (e) { seen = true; }
  if (!seen) setTimeout(() => (typeof langFirstRun === "function" ? langFirstRun(showOnboarding) : showOnboarding()), 400);   // ถามภาษาก่อน แล้วค่อยขึ้นหน้าสอนใช้งาน
})();
document.addEventListener("click", e => { if (e.target.closest("[data-howto]")) showOnboarding(); });
