# โน้ตส่งต่อถึง Claude Code (Antigravity · 24 ธ.ค. 2026)
สาขา: `exp/single-line-stop-card` (ต่อจาก `e786a62`) · **ห้าม merge เข้า `main` จนกว่าผู้ใช้อนุมัติ**
พรีวิว Cloud Run ล่าสุด: https://wanla-preview-7roqcdrxyq-as.a.run.app (revision `wanla-preview-00007-5b2`, build จาก `e786a62`)

## สิ่งที่ Antigravity ทำเพิ่มต่อจาก `0e0fb5a` (`docs/handoff-antigravity.md`)
- คอมมิต `e786a62` (`style.css`): แก้การ์ดไทม์ไลน์ตอนกดเปิด (`.ui-tl #v-days .list > .stop.is-open`) ให้รายละเอียดเต็มความกว้าง (`.stop-more` และ `.acts` span `1 / -1` ไม่โล่งด้านซ้ายใต้เวลา, ปุ่มเลขจุดไม่ขยับ, แก้คอนทราสต์ `.en` ธีมมืดด้วย `var(--en-link)` = `7.25:1`) ตรวจบน 375×812 สว่าง+มืด และ deploy พรีวิวแล้ว

## งานใหม่จากผู้ใช้ (24 ธ.ค. 2026)
> ถอดเกม 2D (`ลุยเมือง 2D`) ออก แล้วใส่ **"ไอคอนคน" บอกว่าตอนนี้อยู่ที่ไหน** ไว้บนแผนที่ของแต่ละวันเดิมแทน

---

## ส่วนที่ 1: ถอดเกม 2D (`quest2d`) — รายการไฟล์และจุดเชื่อมทั้งหมด
1. **ลบไฟล์:** `quest2d.js` (~193 KB) และ `quest2d-net.js` (~8.7 KB)
2. **`index.html` (บรรทัด 134–135):** ลบ `<script src="quest2d.js"></script>` และ `<script src="quest2d-net.js"></script>`
3. **`sw.js` (บรรทัด 2):** เอา `"quest2d.js","quest2d-net.js"` ออกจากอาเรย์ `FILES` (สำคัญ: `scripts/build-www.mjs` คัดไฟล์จาก `FILES` ใน `sw.js`)
   - **เรื่อง `CACHE`:** ยังไม่ต้องรีบ bump หรือถ้าจะ bump ตอนเตรียม merge ให้ระวังว่า `main` = `v131`, PR #1 (`feat/gemini-edge-worker`) ใช้เลขถึง `v133` และเทสต์หลายข้อตรวจสตริง `cd-trip-v131`
4. **`accounts.js` (บรรทัด 150):** ลบบรรทัด `if (!ACCT.demo && typeof q2PurgeMine === "function") await q2PurgeMine();`
5. **กับดักสำคัญมาก — `scripts/check-quest2d.mjs`:**
   - บรรทัด 1–331 (`§§1–16`) เป็นเทสต์ของเกม 2D ล้วน → ถอดออกได้
   - **บรรทัด 332–516 (`§§17–26`) เป็นเทสต์ regression ของแอปหลักที่ไม่ใช่เกม 2D** (ฟอนต์ v131, แผนที่เต็มกว้าง v132 + `.locate-btn`, `airGap` วันบิน, เมนูสนามบิน `⋯` + `timeChipHTML`, `rsv-ai.js`, `sheet-grip.js`, ปุ่มรีวิว `.rw-lk`, 小红书, Trip.com เฉพาะที่พัก, ไอคอนลาก + WeChat)
   - **ห้ามลบ `scripts/check-quest2d.mjs` ทิ้งทั้งไฟล์!** ให้ย้าย `§§17–26` (ตัดเฉพาะบรรทัด 342 ที่ตรวจ `.q2-top` ของเกม 2D) ไปเป็นสคริปต์ใหม่ เช่น `scripts/check-ui.mjs` และเพิ่มเคสเทสต์ของไอคอนคนบนแผนที่รายวันแทน
   - หมายเหตุ: `scripts/check-insurance.mjs:82` มี `fs.existsSync` อยู่แล้วไม่พัง · `scripts/smoke.mjs` ไม่มีการอ้างอิง `quest2d`
6. **ไฟล์ที่ควรเว้นไว้เพื่อเลี่ยง conflict กับ PR #1 (`feat/gemini-edge-worker`):**
   - PR #1 แตะ: `lang-en-1.js`, `lang-en-6.js`, `lang-en-extra.js`, `members.js`, `privacy*.html`, `rsv-ai.js`, `supabase/README.md`, `supabase/functions/ai-worker/*`, `sw.js`
   - `lang-en-extra.js`: ยังไม่ต้องลบคีย์แปลเกม 2D เดิมช่วงบรรทัด 1676–1800 (ไม่กระทบ runtime และกัน merge conflict กับ PR #1) หากเพิ่มคำไทยใหม่ให้ต่อท้ายไฟล์เท่านั้น
   - `supabase/quest-checkins.sql`: เก็บไฟล์ไว้ก่อน (ไม่แตะ schema production เว้นแต่ผู้ใช้อนุมัติ)

---

## ส่วนที่ 2: ใส่ "ไอคอนคน (ตอนนี้อยู่ที่ไหน)" บนแผนที่แต่ละวันเดิม (`app.js`, `native.js`, `style.css`)
แนะนำรองรับ **2 ชั้นร่วมกันอย่างกลมกลืน** บนแผนที่รายวันเดิม (ทั้ง MapLibre GL `dayMapUpdate()` และผัง SVG สำรอง `drawMap()`):

### 1) ตำแหน่งตามแผนวันนี้ (Itinerary Progress — ใช้ `S.done` ที่มีอยู่แล้ว, ทำงานออฟไลน์และเห็นทันทีแม้ยังไม่ถึงจีน)
- วางมาร์กเกอร์ **ไอคอนคน** (inline SVG สไตล์ Wanla ในป้ายวงกลม/หมุด ขอบขาว + เงา อ่านชัดทั้งสว่าง+มืด) บนแผนที่รายวัน
- กฎตำแหน่ง:
  - ถ้าติ๊ก "ไปแล้ว" (`S.done[day.id + "|" + p.zh]`) อย่างน้อย 1 จุด → ไอคอนคนอยู่ที่ **จุดล่าสุดที่ติ๊กไปแล้ว** (และทำหมุดจุดที่ติ๊กแล้วให้เห็นชัดว่าเป็น `is-done` เช่น จางลง/มี ✓)
  - ถ้ายังไม่ติ๊กจุดไหนเลย → อยู่ที่จุดเริ่มต้นของวัน (`day.start` ถ้ามีพิกัด, ไม่งั้นจุดที่ 1 ของวันที่มีพิกัด)
  - วาง `anchor: "bottom"` / offset ขึ้นเล็กน้อยเพื่อไม่บังตัวเลขหมุด `1, 2, 3`, `z-index` สูงกว่า `.nmk` แต่ต่ำกว่า `.locate-btn` / `.map-stats`
  - เวลาติ๊ก/ยกเลิกติ๊กในรายการด้านล่าง (`app.js:656` เรียก `renderDays()` → `dayMapUpdate()`) ไอคอนคนขยับตามทันที; แตะไอคอนคนให้เลื่อนไปการ์ดจุดปัจจุบัน (หรือโชว์สถานะสั้นๆ เช่น `อยู่ที่นี่ · จุดที่ X`)
- ทำทั้งบน **MapLibre GL (`app.js:402` `dayMapUpdate`)** และ **ผัง SVG สำรอง (`app.js:53` `drawMap`)**

### 2) ตำแหน่ง GPS จริง (Live Location — อัปเกรด `.me-dot` ของปุ่ม `📍` เดิมใน `native.js:30` `addLocateButton`)
- เปลี่ยน `.me-dot` (`style.css:138`, เดิมเป็นจุดสีฟ้ากลม) ให้เป็น **ไอคอนคน** (SVG คนเดินชัด + วง pulse เบาๆ ที่รองรับ `prefers-reduced-motion` และใช้ตัวแปรธีม/คอนทราสต์ชัดทั้งสว่าง+มืด)
- คงการกดปุ่ม `📍` เพื่อขอ GPS (ไม่ขอ permission อัตโนมัติตอนเปิดหน้า เพื่อไม่กวนผู้ใช้บน iOS/Android)
- ถ้า GPS อยู่นอกระยะทริป/เมือง (เช่น เปิดทดสอบตอนอยู่ไทย > 50–100 กม. จากจุดในวันนั้น): แจ้ง toast สั้นๆ หรือไม่ดึงแผนที่หลุดเมืองจนหายไปจากแผนวันนั้น (ให้ไอคอนคนตามแผน `S.done` ยังอยู่ชัด)

### กับดักสำคัญที่ตรวจพบในโค้ดปัจจุบัน
1. **พิกัด GCJ-02 vs WGS-84 (`geo.js`):**
   - บน **MapLibre GL (`basemap.js`)**: ไทล์ OSM/Protomaps เป็น WGS-84 → จุดสถานที่จาก `p.ll` แปลงด้วย `GEO.gcj2wgs(p.ll)` เหมือนเดิม; ส่วน `getMyPos()` (`native.js:16`) คืน WGS-84 ตรงๆ วางลง MapLibre ได้เลย **ห้ามแปลงซ้ำ**
   - บน **ผัง SVG สำรอง (`drawMap` ใน `app.js:53`)**: หมุดวางด้วย `p.ll` (GCJ-02 สำหรับจีน / WGS-84 สำหรับญี่ปุ่น) → ไอคอนคนตามแผนใช้ `n.xy` ของหมุดนั้นได้เลย; ถ้าจะวาด GPS จริงลง SVG ต้องแปลงด้วย `GEO.fromWgs([lng, lat], tripCountry())` และแสดงเฉพาะเมื่ออยู่ในกรอบของวันนั้น
2. **บั๊ก `fitBounds` padding ในโหมดไทม์ไลน์ (`.ui-tl` สูง `190px`):**
   - `app.js:439` ใช้ `padding: { top: 64, bottom: 132, left: 32, right: 32 }` ซึ่ง `64 + 132 = 196px` มากกว่าความสูงแผนที่ `.ui-tl` (`190px` ใน `style.css:1496` ที่ซ่อน `.steps` ล่างออกไปแล้ว)! ควรปรับ `fitBounds` padding เมื่อ `document.documentElement.classList.contains("ui-tl")` (และจอ ≤640px) เป็นเช่น `{ top: 44, bottom: 24, left: 28, right: 28 }` เพื่อให้หมุดและไอคอนคนไม่โดนบีบ/หลุดกรอบ
3. **กติกา `CLAUDE.md`:** จอ `375×812` สว่าง+มืด, ใช้สีผ่านตัวแปรใน `style.css`, ปุ่มที่กดได้พื้นที่แตะ ≥44×44 px, ห้ามตั้งชื่อตัวแปร/ฟังก์ชัน global ซ้ำข้ามไฟล์ (`check-dups.mjs`), และต้องบอกตรงๆ ถ้ายังไม่ได้ลองบน iPhone จริง

---

## เช็กลิสต์ตรวจก่อน push กลับให้ Antigravity deploy พรีวิว
- [ ] `for f in *.js scripts/*.mjs; do node --check "$f" || exit 1; done`
- [ ] `node scripts/check-dups.mjs`
- [ ] รัน `node scripts/check-*.mjs` ทุกไฟล์ (รวมไฟล์ใหม่ที่ย้าย §§17–26 มาจาก `check-quest2d.mjs`)
- [ ] `node scripts/build-www.mjs` (ตรวจว่าไม่มี `quest2d*.js` ใน `www/`)
- [ ] `node scripts/smoke.mjs` (375×812 สว่าง+มืด) + แคปหน้าแผนที่รายวันเช็กทั้ง `?ui=tl` และ `?ui=card` + ทดสอบติ๊ก `S.done` แล้วไอคอนคนย้ายตำแหน่ง
- [ ] `git push origin exp/single-line-stop-card` แล้วแจ้งกลับมาเพื่อให้ deploy พรีวิว Cloud Run ใหม่
