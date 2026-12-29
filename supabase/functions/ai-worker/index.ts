// Wanla AI Worker — Supabase Edge Function (Deno)
// Processes queued clip_jobs (text, clip, menu, ticket, sign) via Google Gemini API.
// Env secrets: GEMINI_API_KEY (required), GEMINI_MODEL (optional), GEMINI_FALLBACK_MODEL (optional),
// plus built-in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY.

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve: (handler: (req: Request) => Response | Promise<Response>) => unknown;
};

declare const EdgeRuntime: {
  waitUntil?: (promise: Promise<unknown>) => void;
} | undefined;

export interface WorkerEnv {
  supabaseUrl: string;
  serviceRoleKey: string;
  anonKey?: string;
  geminiApiKey: string;
  geminiModel: string;
  geminiFallbackModel: string;
  allowedExtraOrigins?: string;
}

export interface ClipJob {
  id: string;
  user_id: string;
  kind: "text" | "clip" | "menu" | "ticket" | "sign";
  path: string | null;
  body: string | null;
  status: string;
  started_at?: string | null;
}

const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const DEFAULT_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const GEMINI_BASE = "https://generativelanguage.googleapis.com";
const MAX_CLIP_BYTES = 52_428_800; // 50 MB
const MAX_CLIP_SECONDS = 180; // 3 minutes
const STALE_PROCESSING_MS = 7 * 60 * 1000; // 7 minutes (> 400s paid-plan max wall-clock)
const TOTAL_DEADLINE_MS = 130_000; // 130s total budget (leaves 20s headroom before 150s Free wall-clock for finally cleanup)
const CLEANUP_TIMEOUT_MS = 5_000;
const CLIP_POLL_INTERVAL_MS = 2_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIKTOK_URL_RE = /https?:\/\/(?:www\.|vt\.|vm\.|m\.)?tiktok\.com\/[^\s<>"')]+/gi;
const ALLOWED_TAGS = new Set(["see", "eat", "shop", "cafe"]);
const ALLOWED_MEATS = new Set(["pork", "beef", "chicken", "lamb", "fish", "seafood", "offal", "none"]);
const ALLOWED_TICKET_TYPES = new Set(["flight", "train", "hotel", "transfer", "attraction", "doc", "other", "car", "bus", "ferry", "restaurant", "insurance", "visa", "esim"]);

const EXACT_ORIGINS = new Set([
  "https://localhost",      // แอป Android (Capacitor)
  "capacitor://localhost",  // แอป iPhone (Capacitor)
  "https://wanla.app",
  "https://www.wanla.app",
  "https://wanlaapp.github.io",
]);

function parseExtraOrigins(raw?: string): Set<string> {
  const out = new Set<string>();
  const src = raw !== undefined ? raw : (typeof Deno !== "undefined" ? Deno.env.get("ALLOWED_EXTRA_ORIGINS") || "" : "");
  if (!src) return out;
  for (const part of src.split(",")) {
    const trimmed = part.trim();
    if (!trimmed || trimmed.includes("*")) continue;
    try {
      const u = new URL(trimmed);
      if ((u.protocol === "https:" || u.protocol === "http:") && u.origin === trimmed) {
        out.add(trimmed);
      }
    } catch {
      // ignore invalid origin entry
    }
  }
  return out;
}

export function isAllowedOrigin(origin: string | null, extraRaw?: string): boolean {
  if (!origin || origin === "*") return false;
  if (EXACT_ORIGINS.has(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin)) return true;
  return parseExtraOrigins(extraRaw).has(origin);
}

export function buildCorsHeaders(origin: string | null, extraRaw?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
  if (origin && isAllowedOrigin(origin, extraRaw)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Chunked Uint8Array -> base64 (avoids spread `...bytes` call-stack overflow on 5MB images). */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x2000; // 8 KB
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let s = "";
    for (let j = 0; j < slice.length; j++) s += String.fromCharCode(slice[j]);
    parts.push(s);
  }
  return btoa(parts.join(""));
}

/** Extract TikTok links from text and return ok:false immediately (no oEmbed call per BACKLOG P2). */
export function extractTikTokLinks(text: string): Array<{ url: string; author: string; ok: boolean }> {
  const matches = text.match(TIKTOK_URL_RE) || [];
  const seen = new Set<string>();
  const out: Array<{ url: string; author: string; ok: boolean }> = [];
  for (const raw of matches) {
    const cleaned = raw.replace(/[.,;!?]+$/, "").replace(/^http:\/\//i, "https://");
    const normalized = cleaned.replace(/^https:\/\/m\.tiktok\.com\//i, "https://www.tiktok.com/");
    if (!/^https:\/\/(www\.|vt\.|vm\.)?tiktok\.com\//i.test(normalized)) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push({ url: normalized, author: "", ok: false });
    if (out.length >= 3) break;
  }
  return out;
}

const TIKTOK_SAFE_HOST_RE = /^(?:www\.|vt\.|vm\.|m\.)?tiktok\.com$/i;
const TIKTOK_VIDEO_ID_RE = /\/(?:video|player\/v1)\/(\d{6,})/;
const TIKTOK_AUTHOR_RE = /^\/(@[^/?#]+)\/video\/\d{6,}/;
const TIKTOK_RESOLVE_TIMEOUT_MS = 4_000;
const TIKTOK_MAX_HOPS = 3;

function parseSafeTikTokUrl(rawUrl: string): URL | null {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
    if (!TIKTOK_SAFE_HOST_RE.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function canonicalizeTikTok(u: URL): { url: string; author: string; hasVideoId: boolean } {
  const vm = u.pathname.match(TIKTOK_VIDEO_ID_RE);
  if (!vm) return { url: u.toString(), author: "", hasVideoId: false };
  const vid = vm[1];
  const am = u.pathname.match(TIKTOK_AUTHOR_RE);
  const author = am ? am[1] : "";
  const url = author
    ? `https://www.tiktok.com/${author}/video/${vid}`
    : `https://www.tiktok.com/video/${vid}`;
  return { url, author, hasVideoId: true };
}

/**
 * Expand short TikTok links (vt.tiktok.com / vm.tiktok.com) to canonical /video/<id> URLs
 * so the in-app TikTok player iframe can load. Strict SSRF guard on every hop; never downloads video or calls oEmbed.
 */
export async function resolveTikTokLink(
  rawUrl: string,
  deadlineMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ url: string; author: string; ok: boolean }> {
  const fallback = { url: rawUrl, author: "", ok: false };
  let current = parseSafeTikTokUrl(rawUrl);
  if (!current) return fallback;

  const init = canonicalizeTikTok(current);
  if (init.hasVideoId) return { url: init.url, author: init.author, ok: false };

  try {
    for (let hop = 0; hop < TIKTOK_MAX_HOPS; hop++) {
      const rem = deadlineMs - Date.now() - 1_000;
      if (rem <= 200) break;
      const timeoutMs = Math.min(TIKTOK_RESOLVE_TIMEOUT_MS, rem);

      let res = await fetchImpl(current.toString(), {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
      await res.body?.cancel().catch(() => {});

      if (res.status < 300 || res.status >= 400) {
        const rem2 = deadlineMs - Date.now() - 1_000;
        if (rem2 <= 200) break;
        res = await fetchImpl(current.toString(), {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(Math.min(TIKTOK_RESOLVE_TIMEOUT_MS, rem2)),
        });
        await res.body?.cancel().catch(() => {});
      }

      if (res.status < 300 || res.status >= 400) break;
      const loc = res.headers.get("location");
      if (!loc) break;

      let nextStr: string;
      try {
        nextStr = new URL(loc, current).toString();
      } catch {
        break;
      }

      // Strict SSRF guard: every redirect hop must stay on https://(www.|vt.|vm.|m.)?tiktok.com
      const nextUrl = parseSafeTikTokUrl(nextStr);
      if (!nextUrl) return fallback;

      const canon = canonicalizeTikTok(nextUrl);
      if (canon.hasVideoId) {
        return { url: canon.url, author: canon.author, ok: false };
      }
      current = nextUrl;
    }
  } catch {
    // timeout or network error: safely fall back to original link without failing the job
  }
  return fallback;
}

/* ----- ลิงก์แชร์จาก Amap (ผู้ใช้วางเอง) -> พิกัด GCJ-02 ของจุดนั้น · v164 -----
   ลิงก์สั้น surl.amap.com ส่งต่อไป wb.amap.com/?p=POIID,lat,lng,ชื่อ,ที่อยู่ · อ่านจาก Location เท่านั้น ไม่โหลดหน้าเว็บ ไม่เรียก API ของ Amap ไม่เก็บลิงก์ */
const AMAP_SHORT_RE = /^\/[A-Za-z0-9_-]{4,40}$/;
const AMAP_HOST_RE = /^(?:[a-z0-9-]+\.)?amap\.com$/i;
const AMAP_MAX_HOPS = 4;
const AMAP_TIMEOUT_MS = 4_000;

export function parseAmapUrl(u: URL): { ll: [number, number]; name: string; addr: string } | null {
  if (!AMAP_HOST_RE.test(u.hostname)) return null;
  const ok = (lng: number, lat: number): [number, number] | null =>
    Number.isFinite(lng) && Number.isFinite(lat) && lng > 70 && lng < 140 && lat > 0 && lat < 56 ? [lng, lat] : null;
  const q = u.searchParams;
  const p = (q.get("p") || "").split(",");
  if (p.length >= 3) { const ll = ok(Number(p[2]), Number(p[1])); if (ll && p[1] && p[2]) return { ll, name: str(p[3], 80), addr: str(p[4], 120) }; }
  const g = (q.get("q") || "").split(",");
  if (g.length >= 2) { const ll = ok(Number(g[1]), Number(g[0])); if (ll) return { ll, name: str(g[2], 80), addr: "" }; }
  const s = (q.get("position") || "").split(",");
  if (s.length >= 2) { const ll = ok(Number(s[0]), Number(s[1])); if (ll) return { ll, name: str(q.get("name"), 80), addr: "" }; }
  return null;
}

export async function resolveAmapLink(rawUrl: string, fetchImpl: typeof fetch = fetch): Promise<{ ll: [number, number]; name: string; addr: string } | null> {
  let cur: URL;
  try { cur = new URL(rawUrl); } catch { return null; }
  if (cur.hostname.toLowerCase() !== "surl.amap.com" || !AMAP_SHORT_RE.test(cur.pathname) || cur.username || cur.password || cur.port) return null;
  cur = new URL(`https://surl.amap.com${cur.pathname}`);
  try {
    for (let hop = 0; hop < AMAP_MAX_HOPS; hop++) {
      const res = await fetchImpl(cur.toString(), { method: "GET", redirect: "manual", signal: AbortSignal.timeout(AMAP_TIMEOUT_MS) });
      await res.body?.cancel().catch(() => {});
      const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!loc) return null;
      const next = new URL(loc, cur);
      // ทุกทอดต้องอยู่ใน *.amap.com และเป็นพอร์ตปกติเท่านั้น (กัน SSRF)
      if (!/^https?:$/.test(next.protocol) || !AMAP_HOST_RE.test(next.hostname) || next.port || next.username || next.password) return null;
      const hit = parseAmapUrl(next);
      if (hit) return hit;
      next.protocol = "https:";
      cur = next;
    }
  } catch {
    // หมดเวลา/เน็ตล่ม/ลิงก์พัง
  }
  return null;
}

const TIKTOK_CAPTION_HOST_RE = /^(?:www\.|m\.)?tiktok\.com$/i;
const TIKTOK_CAPTION_TIMEOUT_MS = 6_000;
const TIKTOK_CAPTION_MAX_BYTES = 1_572_864; // 1.5 MB
const TIKTOK_CAPTION_MAX_CHARS = 3_000;
const TIKTOK_BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => { const cp = parseInt(h, 16); return cp >= 0x20 && cp <= 0x10ffff && (cp < 0xd800 || cp > 0xdfff) ? String.fromCodePoint(cp) : m; })
    .replace(/&#(\d+);/g, (m, d) => { const cp = parseInt(d, 10); return cp >= 0x20 && cp <= 0x10ffff && (cp < 0xd800 || cp > 0xdfff) ? String.fromCodePoint(cp) : m; });
}

async function readTextLimited(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return (await res.text()).slice(0, maxBytes);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const take = Math.min(value.byteLength, maxBytes - total);
      chunks.push(take === value.byteLength ? value : value.subarray(0, take));
      total += take;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

/**
 * Fetch public TikTok HTML page caption (never downloads video files).
 * Strict SSRF guard: https://(www.|m.)?tiktok.com/.../video/<digits> only, <=6s timeout, <=1.5MB read cap.
 */
export async function fetchTikTokCaption(
  canonicalUrl: string,
  deadlineMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ caption: string; author: string }> {
  const empty = { caption: "", author: "" };
  let u: URL;
  try {
    u = new URL(canonicalUrl);
  } catch {
    return empty;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password || !TIKTOK_CAPTION_HOST_RE.test(u.hostname) || !TIKTOK_VIDEO_ID_RE.test(u.pathname)) {
    return empty;
  }

  const rem = deadlineMs - Date.now() - 1_000;
  if (rem <= 300) return empty;
  const timeoutMs = Math.min(TIKTOK_CAPTION_TIMEOUT_MS, rem);

  try {
    const res = await fetchImpl(u.toString(), {
      method: "GET",
      redirect: "manual",
      headers: {
        "User-Agent": TIKTOK_BROWSER_UA,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "th-TH,th;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return empty;
    }
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (/^(video|audio)\/|application\/octet-stream/.test(ct)) {
      await res.body?.cancel().catch(() => {});
      return empty;
    }

    const html = await readTextLimited(res, TIKTOK_CAPTION_MAX_BYTES);
    let caption = "";
    let author = "";

    // 1. Primary: __UNIVERSAL_DATA_FOR_REHYDRATION__ JSON script
    const rehydMatch = html.match(/<script\s+id=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i);
    if (rehydMatch && rehydMatch[1]) {
      try {
        const data = JSON.parse(rehydMatch[1]) as {
          __DEFAULT_SCOPE__?: Record<string, {
            itemInfo?: { itemStruct?: { desc?: unknown; author?: { uniqueId?: unknown } } };
          }>;
        };
        const struct = data?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo?.itemStruct;
        if (struct && typeof struct.desc === "string") {
          caption = struct.desc.trim();
        }
        const uid = struct?.author?.uniqueId;
        if (typeof uid === "string" && uid.trim()) {
          author = uid.trim().startsWith("@") ? uid.trim() : `@${uid.trim()}`;
        }
      } catch {
        // fall through to regex fallbacks
      }
    }

    // 2. Fallback: JSON "desc":"..." field
    if (!caption) {
      const dm = html.match(/"desc"\s*:\s*"((?:\\.|[^"\\]){4,4000})"/);
      if (dm && dm[1]) {
        try {
          const decoded = JSON.parse(`"${dm[1]}"`);
          if (typeof decoded === "string") caption = decoded.trim();
        } catch {
          // ignore malformed escape
        }
      }
    }

    // 3. Fallback: <meta name="description" content="...">
    if (!caption) {
      const mm =
        html.match(/<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i) ||
        html.match(/<meta\s+[^>]*content=["']([^"']+)["'][^>]*name=["']description["'][^>]*>/i);
      if (mm && mm[1]) {
        caption = decodeHtmlEntities(mm[1]).trim();
      }
    }

    return {
      caption: caption.slice(0, TIKTOK_CAPTION_MAX_CHARS),
      author,
    };
  } catch {
    return empty;
  }
}

export function parseVideoDurationSec(duration: unknown): number | null {
  if (typeof duration !== "string") return null;
  const m = duration.match(/^(\d+(?:\.\d+)?)s$/);
  return m ? Number(m[1]) : null;
}

/**
 * The worker reads and deletes files with the service_role key, so the path must be exactly <owner uid>/<file>.
 * Without this, "<uid>/../<other uid>/x.jpg" or "<uid>/../../../../../rest/v1/<table>" is normalized by fetch()
 * and reaches other users' files or any admin endpoint.
 */
export function isSafeJobPath(path: string | null, userId: string): path is string {
  if (!path || !UUID_RE.test(userId)) return false;
  const seg = path.split("/");
  return seg.length === 2 && seg[0].toLowerCase() === userId.toLowerCase() && /^[A-Za-z0-9_-]{1,80}\.(jpg|jpeg|mp4|mov|webm)$/i.test(seg[1]);
}

function encodeStoragePath(path: string): string {
  return path.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

function mimeFromClipPath(path: string, headerType: string | null): string {
  if (headerType && /^video\/(mp4|quicktime|webm)/i.test(headerType)) {
    return headerType.split(";")[0].trim().toLowerCase();
  }
  const lower = path.toLowerCase();
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".webm")) return "video/webm";
  return "video/mp4";
}

function getEnv(): WorkerEnv {
  const supabaseUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY") || "";
  const geminiModel = (Deno.env.get("GEMINI_MODEL") || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const geminiFallbackModel = (Deno.env.get("GEMINI_FALLBACK_MODEL") || DEFAULT_FALLBACK_MODEL).trim() || DEFAULT_FALLBACK_MODEL;
  const allowedExtraOrigins = Deno.env.get("ALLOWED_EXTRA_ORIGINS") || "";
  return { supabaseUrl, serviceRoleKey, anonKey, geminiApiKey, geminiModel, geminiFallbackModel, allowedExtraOrigins };
}

/* ----- Gemini Schemas & Prompts ----- */

const PLACE_SCHEMA = {
  type: "OBJECT",
  properties: {
    zh: { type: "STRING", description: "Official local-script name (Chinese/Japanese/local language; required non-empty)" },
    en: { type: "STRING", description: "English or Thai display name" },
    tag: { type: "STRING", enum: ["see", "eat", "shop", "cafe"] },
    known: { type: "STRING", description: "Canonical local name if well-known landmark, else empty string" },
    sure: { type: "BOOLEAN", description: "true if confident this is a real specific place" },
    as: { type: "STRING", description: "Original snippet from input (max 60 chars)" },
    near: { type: "STRING", description: "Where it is, in local script, ONLY if shown or said in the input: branch, mall, metro station, street or landmark next to it (max 60 chars). Empty string if not stated; never guess." },
  },
  required: ["zh", "en", "tag", "known", "sure", "as"],
};

const PLACES_RESULT_SCHEMA = {
  type: "OBJECT",
  properties: {
    city: { type: "STRING", description: "Lowercase English city slug e.g. chengdu, tokyo, sendai, shanghai, beijing, or empty string" },
    cityZh: { type: "STRING", description: "City name in local script e.g. 成都, 東京, or empty string" },
    places: { type: "ARRAY", items: PLACE_SCHEMA },
  },
  required: ["city", "cityZh", "places"],
};

const MENU_RESULT_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_menu: { type: "BOOLEAN", description: "true if the image is a food/drink menu, false otherwise" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          zh: { type: "STRING", description: "Dish name in original language (Chinese/Japanese/local)" },
          py: { type: "STRING", description: "Pinyin or romaji pronunciation (empty if not applicable)" },
          th: { type: "STRING", description: "Thai dish name" },
          en: { type: "STRING", description: "English dish name" },
          price: { type: "STRING", description: "Numeric price without currency symbol, or empty string" },
          spicy: { type: "INTEGER", description: "Spiciness level 0 to 3" },
          meat: {
            type: "ARRAY",
            items: {
              type: "STRING",
              enum: ["pork", "beef", "chicken", "lamb", "fish", "seafood", "offal", "none"],
            },
          },
          desc: { type: "STRING", description: "Short Thai description of ingredients/taste" },
          desc_en: { type: "STRING", description: "Short English description of ingredients/taste" },
        },
        required: ["zh", "py", "th", "en", "price", "spicy", "meat", "desc", "desc_en"],
      },
    },
  },
  required: ["is_menu", "items"],
};

const TICKET_LEG_SCHEMA = {
  type: "OBJECT",
  properties: {
    number: { type: "STRING", description: "Flight number for this leg (e.g. CZ9001)" },
    date: { type: "STRING", description: "Departure date YYYY-MM-DD or empty string" },
    time: { type: "STRING", description: "Departure time HH:MM (24h) or empty string" },
    end_date: { type: "STRING", description: "Arrival date YYYY-MM-DD or empty string" },
    end_time: { type: "STRING", description: "Arrival time HH:MM (24h) or empty string" },
    from: { type: "STRING", description: "Origin 3-letter IATA airport code" },
    to: { type: "STRING", description: "Destination 3-letter IATA airport code" },
    term_d: { type: "STRING", description: "Departure terminal (e.g. T2) or empty string" },
    term_a: { type: "STRING", description: "Arrival terminal (e.g. T1) or empty string" },
    gate: { type: "STRING", description: "Boarding gate or empty string" },
    seat: { type: "STRING", description: "Seat number or empty string" },
  },
  // ต้องบังคับเวลาทุกขา ไม่งั้นโมเดลข้ามเวลาถึง/ออกช่วงต่อเครื่อง (v143)
  required: ["number", "date", "time", "end_date", "end_time", "from", "to"],
};

const TICKET_RESULT_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_ticket: { type: "BOOLEAN", description: "true if image is a travel ticket, boarding pass, or booking confirmation" },
    type: { type: "STRING", enum: ["flight", "train", "bus", "ferry", "hotel", "transfer", "car", "attraction", "restaurant", "insurance", "visa", "esim", "doc", "other"] },
    number: { type: "STRING", description: "Flight number (e.g. CA404), train number (e.g. G123), or booking title" },
    date: { type: "STRING", description: "Start date in YYYY-MM-DD or empty string" },
    time: { type: "STRING", description: "Start time in HH:MM (24h) or empty string" },
    end_date: { type: "STRING", description: "End/checkout date in YYYY-MM-DD or empty string" },
    end_time: { type: "STRING", description: "Arrival/end time in HH:MM (24h) or empty string" },
    from: { type: "STRING", description: "Origin IATA 3-letter airport code or station/pickup name, or empty string" },
    to: { type: "STRING", description: "Destination IATA 3-letter airport code or station/dropoff name, or empty string" },
    from_zh: { type: "STRING", description: "Bus, shuttle, transfer and car bookings only: the boarding / pick-up point in Chinese (or the local script), including metro station and exit, e.g. 春熙路地铁站E1口. If the booking is shown in Thai or English, give the official Chinese name of that same place. Empty string if unsure." },
    to_zh: { type: "STRING", description: "Bus, shuttle, transfer and car bookings only: the drop-off / return point in Chinese (or the local script). Empty string if unsure." },
    place_zh: { type: "STRING", description: "Hotel, attraction, transfer provider, or document name exactly as shown in the image, in ANY language (Chinese, English, or Thai). For hotel bookings this must be the hotel name whenever it is visible. Empty string only if no name is visible" },
    address_zh: { type: "STRING", description: "Address in local/original script, or empty string" },
    seat: { type: "STRING", description: "Seat/car/room number, or empty string" },
    ref: { type: "STRING", description: "Booking reference / PNR code, or empty string" },
    airline: { type: "STRING", description: "Airline name or empty string" },
    bag: { type: "STRING", description: "Baggage allowance (e.g. 23 kg) or empty string" },
    price: { type: "STRING", description: "Total booking price with currency or empty string" },
    free_cancel: { type: "STRING", description: "Free cancellation deadline YYYY-MM-DD or empty string" },
    term_d: { type: "STRING", description: "Departure terminal or empty string" },
    term_a: { type: "STRING", description: "Arrival terminal or empty string" },
    gate: { type: "STRING", description: "Boarding gate or empty string" },
    legs: { type: "ARRAY", items: TICKET_LEG_SCHEMA, description: "All flight segments in chronological order (including connecting/transit legs, up to 6)" },
    name_en: { type: "STRING", description: "Hotels only: official English hotel name (as printed, or the well-known official English name of this exact hotel/branch), else empty string" },
    name_th: { type: "STRING", description: "Hotels only: Thai hotel name as printed, otherwise a natural Thai transliteration of the hotel name, else empty string" },
    name_zh: { type: "STRING", description: "Hotels only: Chinese/Japanese hotel name as printed (or the well-known official one for this exact hotel/branch), else empty string" },
    car: { type: "STRING", description: "Car/transfer bookings only: car model or class, seats, and plate number if printed, else empty string" },
    hotline: { type: "STRING", description: "Insurance: insurer's 24h emergency hotline. Hotel: the hotel's own front-desk phone. Otherwise empty string. NEVER a passenger, guest, or driver phone number" },
    note_th: { type: "STRING", description: "Short helpful Thai note (gate, terminal, baggage, layover, check-in info). NO personal data." },
    note_en: { type: "STRING", description: "Short helpful English note (gate, terminal, baggage, layover, check-in info). NO personal data." },
  },
  required: [
    "is_ticket", "type", "number", "date", "time", "end_date", "end_time",
    "from", "to", "place_zh", "address_zh", "seat", "ref", "legs", "name_en", "name_th", "name_zh", "car", "hotline", "note_th", "note_en",
  ],
};

const SIGN_RESULT_SCHEMA = {
  type: "OBJECT",
  properties: {
    th: { type: "STRING", description: "Natural Thai explanation/translation of the sign or storefront" },
    en: { type: "STRING", description: "Natural English explanation/translation of the sign or storefront" },
    texts: { type: "ARRAY", items: { type: "STRING" }, description: "Key original text lines visible on the sign (max 8)" },
    city: { type: "STRING", description: "Lowercase English city slug if identifiable, else empty string" },
    cityZh: { type: "STRING", description: "City name in local script if identifiable, else empty string" },
    places: { type: "ARRAY", items: PLACE_SCHEMA },
  },
  required: ["th", "en", "texts", "city", "cityZh", "places"],
};

const PROMPT_TEXT =
  "You are a travel assistant for Thai travelers visiting abroad (China, Japan, and other countries). " +
  "Extract every specific tourist attraction, restaurant, cafe, market, or shopping place mentioned in the review text or TikTok caption (including pure Thai descriptions and Thai transliterations such as 'ภูเขาหิมะหลงโถวซาน' -> 龙头山, 'วัดต้าฉือ' -> 大慈寺, 'ถนนคนเดินไท่กู๋หลี่' -> 成都远洋太古里, 'ชุนซีลู่' -> 春熙路, 'แพนด้ายักษ์ปีนตึก IFS' -> 成都IFS国际金融中心). " +
  "Identify the main city (lowercase English slug like chengdu, chongqing, shanghai, beijing, tokyo, sendai, osaka, kyoto, etc., or empty if unclear) and its local-script name (cityZh). " +
  "For each place, set `zh` to its official local-script name (Chinese, Japanese, etc. — never empty), `en` to its English/Thai display name, `tag` to see|eat|shop|cafe, `known` to canonical local name if famous, `sure` to false if ambiguous, `as` to the original mention snippet from the input (<=60 chars), and `near` to the branch, mall, metro station, street or landmark the input says it is at or next to (local script, empty if not stated, never guess). Return at most 30 places. Do not invent places.";

const PROMPT_CLIP =
  "You are a travel assistant for Thai travelers visiting abroad (China, Japan, and other countries). " +
  "Watch and listen to this travel video clip (visual signs, subtitles, and spoken audio). " +
  "Extract every specific tourist attraction, restaurant, cafe, or shopping place shown or mentioned. " +
  "Identify the main city (lowercase English slug e.g. chengdu, tokyo, sendai) and local-script name (cityZh). " +
  "For each place, set `zh` to its official local-script name (never empty), `en` to English/Thai name, `tag` to see|eat|shop|cafe, `known` to canonical local name, `sure` to false if uncertain, `as` to the subtitle/speech snippet (<=60 chars), and `near` to the branch, mall, metro station, street, address or landmark that the clip shows or says it is at or next to (local script, empty if not shown, never guess). Return at most 30 places.";

const PROMPT_MENU =
  "You are a travel assistant for Thai travelers. Inspect this photo. " +
  "If it is NOT a food or drink menu, set `is_menu` to false and `items` to []. " +
  "Otherwise set `is_menu` to true and extract up to 60 dishes/drinks. " +
  "For each item provide original name (`zh`), pinyin/romaji (`py`), Thai name (`th`), English name (`en`), numeric price (`price`), spiciness 0-3 (`spicy`), likely meats (`meat` array using only pork, beef, chicken, lamb, fish, seafood, offal, none), and short Thai (`desc`) and English (`desc_en`) descriptions.";

const PROMPT_TICKET =
  "You are a travel assistant for Thai travelers. Inspect this photo of a travel booking, flight/train ticket, hotel confirmation, transfer/car booking, attraction ticket, bus/ferry ticket, car rental or private charter, restaurant reservation, or travel document (eSIM/insurance/visa). " +
  "If it is NOT a ticket or booking confirmation, set `is_ticket` to false. " +
  "Otherwise set `is_ticket` to true and extract only non-sensitive booking details: type (flight|train|bus|ferry|hotel|transfer|car|attraction|restaurant|insurance|visa|esim|doc|other), number, date (YYYY-MM-DD), time (HH:MM), end_date, end_time, from (3-letter IATA code for flights, or station/pickup), to (3-letter IATA code for flights, or station/dropoff), place_zh, address_zh, seat, ref, airline, bag, price, free_cancel (YYYY-MM-DD), term_d, term_a, gate, note_th, note_en. " +
  "HOTEL RULE: Accommodation bookings (hotel, hostel, homestay, apartment; e.g. Agoda, Trip.com, Booking.com, Airbnb confirmations, in any language including Thai or English) are always type `hotel`, never `other`. Put the hotel name in `place_zh` exactly as shown in the image, in whatever language it appears (Chinese, English, or Thai); do NOT leave `place_zh` empty just because the name is not Chinese. `date` is check-in and `end_date` is check-out. " +
  "CONNECTING FLIGHTS RULE: If the flight itinerary has multiple/connecting segments (ต่อเครื่อง / transit / layover), put EVERY segment in chronological order inside `legs` (up to 6 legs), each with ITS OWN flight number, origin, connection airport, departure time and arrival time. The arrival time of one leg and the departure time of the next leg at the connection airport are the most important values: look for them on every line, including small print, timelines, and layover rows (e.g. `转机`, `经停`, `Layover 2h 30m`). Never copy the overall journey times into a leg they do not belong to; if the connection airport or a time is truly not visible, use an empty string. For a round trip, list outbound legs first, then return legs. Use [] when it is not a flight. ALSO copy the first leg into top-level fields (`number`, `date`, `time`, `end_date`, `end_time`, `from`, `to`, `term_d`, `term_a`, `gate`, `seat`) for backward compatibility. " +
  "HOTEL NAMES: also fill `name_en`, `name_th`, `name_zh`. Never invent a different hotel or branch; leave `name_en`/`name_zh` empty when unsure. `name_th` may be a transliteration. " +
  "CAR RULE: rental cars and private charters are `car`; one-way airport/hotel pickups are `transfer`. `place_zh` = company, `from`/`to` = pickup/return place, `date`+`time` = pickup, `end_date`+`end_time` = return or end of charter, `car` = model/class/plate. " +
  "PICK-UP POINT RULE: for buses, shuttles, transfers and cars, `from` is the boarding point this passenger booked, copied as shown including the metro station and exit (e.g. `ทางออก E1 สถานีรถไฟใต้ดินชุนซีลู่`), not just the city or route. When the page lists several boarding points and times, choose the one named in the booked option or matching the booked departure time. Put its official Chinese name in `from_zh` (e.g. 春熙路地铁站E1口) and the drop-off in `to_zh`; leave them empty when unsure. " +
  "INSURANCE RULE: travel insurance policies or certificates are `insurance`: `place_zh` = insurer, `number` = plan name, `ref` = policy/certificate number, `date`/`end_date` = coverage period, `hotline` = insurer's 24h emergency number, and `note_th`/`note_en` = main coverage limits (medical, trip delay, baggage). " +
  "VISA/eSIM RULE: `visa` and `esim`: `place_zh` = country/provider, `number` = plan (e.g. 10GB 7 days), `date`/`end_date` = validity. Never output visa or passport numbers. " +
  "CRITICAL PRIVACY RULE: NEVER include passenger/guest/driver names, national ID numbers, passport numbers, personal phone numbers, email addresses, or credit card numbers anywhere in any field or leg. Leave unreadable fields as empty strings; do not guess.";

const PROMPT_SIGN =
  "You are a travel assistant for Thai travelers visiting abroad (China, Japan, etc.). " +
  "Read the sign, storefront, notice, or screenshot in this photo. " +
  "Provide a clear Thai translation/explanation (`th`), English translation (`en`), up to 8 key original text lines (`texts`), and if the sign names specific places/shops/attractions, also extract `city`, `cityZh`, and `places` (with non-empty local-script `zh`).";

/* ----- Output Normalization ----- */

function str(v: unknown, max = 200): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}

function normalizePlaces(raw: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Array<Record<string, unknown>> = [];
  for (const x of raw) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const zh = str(o.zh, 120);
    if (!zh || seen.has(zh)) continue;
    seen.add(zh);
    const tag = ALLOWED_TAGS.has(String(o.tag)) ? String(o.tag) : "see";
    out.push({
      zh,
      en: str(o.en, 120),
      tag,
      known: str(o.known, 120),
      sure: o.sure !== false,
      as: str(o.as, 60),
      near: str(o.near, 60),
    });
    if (out.length >= 30) break;
  }
  return out;
}

/** Strip emails, phone numbers, national IDs (13/18-digit), and passport numbers from ticket fields. */
export function scrubPII(input: string): string {
  if (!input) return "";
  let s = input;
  // 1. Email addresses (with optional label)
  s = s.replace(/(?:(?:e-?mail|อีเมล)\s*[:#：]?\s*)?[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi, "");
  // 2. Explicit passport / national ID / phone labels followed by an actual identifier containing digits
  s = s.replace(
    /(?:\b(?:passport|national\s*id|citizen\s*id|id(?:\s*(?:no|number|card))?|tel|telephone|phone|mobile)\b|(?:พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|เลขบัตร|โทร(?:ศัพท์)?|เบอร์(?:โทร)?))\s*[:#：]?\s*(?:(?=(?:[\s+().\-]*\d){6,})\+?\(?\d[\d\s().\-]{5,22}\d|(?=(?:[A-Za-z0-9\-]*\d){4,})[A-Za-z0-9\-]{5,24})\b/gi,
    "",
  );
  // 3. Thai 13-digit national ID (with or without spaces/dashes) & Chinese 18-digit ID
  s = s.replace(/\b\d[-\s]?\d{4}[-\s]?\d{5}[-\s]?\d{2}[-\s]?\d\b/g, "");
  s = s.replace(/\b\d{6}[-\s]?\d{8}[-\s]?\d{3}[\dXx]\b/g, "");
  // 4. Generic passport number pattern (1-2 letters + optional space + 7-8 digits, case-insensitive)
  s = s.replace(/\b[A-Z]{1,2}\s?\d{7,8}\b/gi, "");
  // 5. Phone numbers (9+ digits incl. +66 (0)8x / +86 mobile; preserves YYYY-MM-DD dates)
  s = s.replace(/(?<!\d)(?:\+\d{1,3}[\s.-]?(?:\(0\)[\s.-]?)?|\(\d{1,4}\)[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){2,4}\d{3,4}(?!\d)/g, (m) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.trim())) return m;
    const digits = m.replace(/\D/g, "");
    return digits.length >= 9 ? "" : m;
  });
  return s.replace(/(?:\s*·\s*){2,}/g, " · ").replace(/\s{2,}/g, " ").replace(/^[\s·,;/:-]+|[\s·,;/:-]+$/g, "").trim();
}

/** Thai national ID: exactly 13 digits (spaces/dashes allowed) with a valid check digit. */
export function isThaiId(v: string): boolean {
  if (!/^[\d\s-]+$/.test(v)) return false;
  const d = v.replace(/\D/g, "");
  if (d.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(d[i]) * (13 - i);
  return (11 - (sum % 11)) % 10 === Number(d[12]);
}

/** Detect Thai personal mobiles (incl. +66 (0)8x / 0066) and Chinese personal mobiles (incl. 0086). */
function isPersonalMobileDigits(rawDigits: string): boolean {
  const d = rawDigits.replace(/^00(?=\d{10,})/, "");
  return /^(?:660?|0)[689]\d{8}$/.test(d) || /^(?:86)?1[3-9]\d{9}$/.test(d);
}

/** Business phone (insurer hotline / hotel front desk) only: rejects personal mobiles and 13/18-digit IDs. */
function businessPhone(type: string, v: unknown): string {
  if (type !== "insurance" && type !== "hotel") return "";
  const s = str(v, 30).replace(/[^\d+()\s-]/g, "").trim();
  const digits = s.replace(/\D/g, "");
  const n = digits.length;
  if (n < 3 || n > 15 || isThaiId(s) || n === 13 || n === 18) return "";
  if (isPersonalMobileDigits(digits)) return "";
  return s;
}

/** Reject IDs, passports, emails, and phone-shaped strings in ticket/insurance reference numbers. */
export function sanitizeTicketRef(type: string, rawRef: unknown): string {
  const refRaw = str(rawRef, 40).trim();
  if (!refRaw || type === "visa" || /@/.test(refRaw)) return "";
  const refDigits = refRaw.replace(/\D/g, "");
  const refCompact = refRaw.replace(/[\s-]+/g, "");
  // Thai 13-digit ID (valid or mistyped) & Chinese 18-digit ID (compact or dashed/spaced)
  if (isThaiId(refRaw) || (/^[\d\s-]+$/.test(refRaw) && (refDigits.length === 13 || refDigits.length === 18))) return "";
  if (/^\d{17}[\dXx]$/.test(refCompact) || /\b\d{6}[-\s]?\d{8}[-\s]?\d{3}[\dXx]\b/.test(refRaw)) return "";
  if (/^(?:id|national\s*id|citizen\s*id|บัตร(?:ประชาชน)?|เลขบัตร)\s*[:#：\-]?\s*\d[\d\s-]*$/i.test(refRaw) && (refDigits.length === 13 || refDigits.length === 18)) return "";
  // Passport pattern (optional prefix like "Passport" / "P:" + 1-2 letters + optional space + 7-8 digits)
  if (/^(?:(?:passport|p)\s*[:#：\-]?\s*)?[A-Z]{1,2}\s?\d{7,8}$/i.test(refRaw)) return "";
  // Phone numbers (Thai/Chinese personal mobiles incl. 660/0086, or formatted 9-15 digit phone)
  if (isPersonalMobileDigits(refDigits)) return "";
  if (/^[\s+().\-0-9]+$/.test(refRaw) && refDigits.length >= 9 && refDigits.length <= 15 && (/^[+0(]/.test(refRaw) || /[\s().-]/.test(refRaw))) return "";
  if (type !== "insurance" && /^\d{13,}$/.test(refDigits)) return "";
  // Preserve legitimate insurer policy codes (e.g. TA-12345678901234) that already cleared ID/passport/mobile checks
  if (type === "insurance" && /^[A-Za-z]{2,6}[-/]\d{8,16}$/.test(refRaw) && refDigits.length !== 13 && refDigits.length !== 18) return refRaw;
  return scrubPII(refRaw);
}

export function normalizeResult(
  kind: ClipJob["kind"],
  raw: Record<string, unknown>,
  links?: Array<{ url: string; author: string; ok: boolean }>,
): { result?: Record<string, unknown>; error?: string } {
  if (kind === "menu") {
    const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
    const items = itemsRaw
      .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
      .map((x) => ({
        zh: str(x.zh, 120),
        py: str(x.py, 120),
        th: str(x.th, 120),
        en: str(x.en, 120),
        price: str(x.price, 24).replace(/^¥/, ""),
        spicy: Math.max(0, Math.min(3, Math.round(Number(x.spicy) || 0))),
        meat: (Array.isArray(x.meat) ? x.meat : []).map(String).filter((m) => ALLOWED_MEATS.has(m)),
        desc: str(x.desc, 240),
        desc_en: str(x.desc_en, 240),
      }))
      .filter((x) => x.zh || x.th)
      .slice(0, 60);
    if (raw.is_menu === false || !items.length) return { error: "not_a_menu" };
    return { result: { items } };
  }

  if (kind === "ticket") {
    if (raw.is_ticket === false) return { error: "not_a_ticket" };
    const type = ALLOWED_TICKET_TYPES.has(String(raw.type)) ? String(raw.type) : "other";
    // เลขกรมธรรม์ยาวเกิน 13 หลักได้ (ตัดเลขบัตร/พาสปอร์ต/เบอร์โทร) · วีซ่าไม่เก็บเลข
    const refClean = sanitizeTicketRef(type, raw.ref);
    const rawLegs = type === "flight" && Array.isArray(raw.legs) ? raw.legs : [];
    const legs = rawLegs
      .filter((l): l is Record<string, unknown> => !!l && typeof l === "object")
      .slice(0, 6)
      .map((l) => ({
        number: scrubPII(str(l.number, 24)).replace(/\s+/g, "").toUpperCase(),
        date: str(l.date, 10),
        time: str(l.time, 8),
        end_date: str(l.end_date, 10),
        end_time: str(l.end_time, 8),
        from: scrubPII(str(l.from, 60)).toUpperCase(),
        to: scrubPII(str(l.to, 60)).toUpperCase(),
        term_d: scrubPII(str(l.term_d, 10)).toUpperCase(),
        term_a: scrubPII(str(l.term_a, 10)).toUpperCase(),
        gate: scrubPII(str(l.gate, 12)).toUpperCase(),
        seat: scrubPII(str(l.seat, 20)).toUpperCase(),
      }))
      .filter((l) => l.number || (l.from && l.to));
    const l0 = legs[0];
    const result: Record<string, unknown> = {
      type,
      number: scrubPII(str(raw.number, 40)) || (l0 ? l0.number : ""),
      date: str(raw.date, 10) || (l0 ? l0.date : ""),
      time: str(raw.time, 8) || (l0 ? l0.time : ""),
      end_date: str(raw.end_date, 10) || (l0 ? l0.end_date : ""),
      end_time: str(raw.end_time, 8) || (l0 ? l0.end_time : ""),
      from: scrubPII(str(raw.from, 60)) || (l0 ? l0.from : ""),
      to: scrubPII(str(raw.to, 60)) || (l0 ? l0.to : ""),
      place_zh: scrubPII(str(raw.place_zh, 120)),
      from_zh: ["bus", "ferry", "train", "transfer", "car"].includes(type) ? scrubPII(str(raw.from_zh, 80)) : "",
      to_zh: ["bus", "ferry", "train", "transfer", "car"].includes(type) ? scrubPII(str(raw.to_zh, 80)) : "",
      address_zh: scrubPII(str(raw.address_zh, 160)),
      seat: scrubPII(str(raw.seat, 40)) || (l0 ? l0.seat : ""),
      ref: refClean,
      airline: scrubPII(str(raw.airline, 60)),
      bag: scrubPII(str(raw.bag, 40)),
      price: scrubPII(str(raw.price, 60)),
      free_cancel: str(raw.free_cancel, 10),
      term_d: scrubPII(str(raw.term_d, 10)) || (l0 ? l0.term_d : ""),
      term_a: scrubPII(str(raw.term_a, 10)) || (l0 ? l0.term_a : ""),
      gate: scrubPII(str(raw.gate, 12)) || (l0 ? l0.gate : ""),
      name_en: type === "hotel" ? scrubPII(str(raw.name_en, 120)) : "",
      name_th: type === "hotel" ? scrubPII(str(raw.name_th, 120)) : "",
      name_zh: type === "hotel" ? scrubPII(str(raw.name_zh, 120)) : "",
      car: type === "car" || type === "transfer" ? scrubPII(str(raw.car, 80)) : "",
      hotline: businessPhone(type, raw.hotline),
      note_th: scrubPII(str(raw.note_th, 300)),
      note_en: scrubPII(str(raw.note_en, 300)),
    };
    if (legs.length) result.legs = legs;
    if (!result.number && !result.date && !result.place_zh && !result.ref && !legs.length) {
      return { error: "not_a_ticket" };
    }
    return { result };
  }

  if (kind === "sign") {
    const texts = (Array.isArray(raw.texts) ? raw.texts : [])
      .map((t) => str(t, 120))
      .filter(Boolean)
      .slice(0, 8);
    return {
      result: {
        th: str(raw.th, 600),
        en: str(raw.en, 600),
        texts,
        city: str(raw.city, 40).toLowerCase(),
        cityZh: str(raw.cityZh, 40),
        places: normalizePlaces(raw.places),
      },
    };
  }

  // text & clip
  const out: Record<string, unknown> = {
    city: str(raw.city, 40).toLowerCase(),
    cityZh: str(raw.cityZh, 40),
    places: normalizePlaces(raw.places),
  };
  if (links && links.length) out.links = links;
  return { result: out };
}

/* ----- Deadline & Timeout Helpers ----- */

function remainingMs(deadlineMs: number): number {
  const rem = deadlineMs - Date.now();
  if (rem <= 1_000) throw new Error("deadline_exceeded");
  return rem;
}

function signalFor(deadlineMs: number): AbortSignal {
  return AbortSignal.timeout(remainingMs(deadlineMs));
}

/* ----- Gemini API Calls ----- */

async function callGemini(
  env: WorkerEnv,
  parts: Array<Record<string, unknown>>,
  responseSchema: Record<string, unknown>,
  deadlineMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, unknown>> {
  const models = env.geminiFallbackModel && env.geminiFallbackModel !== env.geminiModel
    ? [env.geminiModel, env.geminiFallbackModel]
    : [env.geminiModel];

  let lastErr = "gemini_failed";
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const url = `${GEMINI_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.geminiApiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
          temperature: 0.1,
        },
      }),
      signal: signalFor(deadlineMs),
    });

    if ((res.status === 429 || res.status === 503) && i + 1 < models.length) {
      await res.text().catch(() => "");
      continue;
    }

    if (!res.ok) {
      lastErr = `gemini_http_${res.status}`;
      await res.text().catch(() => "");
      throw new Error(lastErr);
    }

    const data = await res.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("gemini_empty");
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("gemini_bad_json");
    }
    return parsed as Record<string, unknown>;
  }
  throw new Error(lastErr);
}

/** Stream video directly from Supabase Storage to Gemini Files API via Resumable Upload. */
async function uploadClipToGeminiFiles(
  env: WorkerEnv,
  storageRes: Response,
  mimeType: string,
  contentLength: number | null,
  displayName: string,
  deadlineMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ name: string; uri: string; state: string; durationSec: number | null }> {
  if (!storageRes.body) throw new Error("download_failed");

  const startHeaders: Record<string, string> = {
    "x-goog-api-key": env.geminiApiKey,
    "X-Goog-Upload-Protocol": "resumable",
    "X-Goog-Upload-Command": "start",
    "X-Goog-Upload-Header-Content-Type": mimeType,
    "Content-Type": "application/json",
  };
  if (contentLength !== null && contentLength > 0) {
    startHeaders["X-Goog-Upload-Header-Content-Length"] = String(contentLength);
  }

  const startRes = await fetchImpl(`${GEMINI_BASE}/upload/v1beta/files`, {
    method: "POST",
    headers: startHeaders,
    body: JSON.stringify({ file: { display_name: displayName } }),
    signal: signalFor(deadlineMs),
  });
  if (!startRes.ok) {
    await startRes.text().catch(() => "");
    throw new Error(`gemini_upload_start_${startRes.status}`);
  }
  const uploadUrl = startRes.headers.get("x-goog-upload-url");
  if (!uploadUrl) throw new Error("gemini_upload_no_url");
  let uploadParsed: URL;
  try { uploadParsed = new URL(uploadUrl); } catch { throw new Error("gemini_upload_bad_url"); }
  if (uploadParsed.origin !== GEMINI_BASE || uploadParsed.port || uploadParsed.username || uploadParsed.password) {
    throw new Error("gemini_upload_bad_url");
  }

  const uploadHeaders: Record<string, string> = {
    "X-Goog-Upload-Offset": "0",
    "X-Goog-Upload-Command": "upload, finalize",
    "Content-Type": mimeType,
  };
  if (contentLength !== null && contentLength > 0) {
    uploadHeaders["Content-Length"] = String(contentLength);
  }

  // Stream storageRes.body directly without buffering the entire 50MB file into RAM.
  const uploadRes = await fetchImpl(uploadUrl, {
    method: "POST",
    redirect: "manual",
    headers: uploadHeaders,
    body: storageRes.body,
    signal: signalFor(deadlineMs),
  });
  if (!uploadRes.ok) {
    await uploadRes.text().catch(() => "");
    throw new Error(`gemini_upload_stream_${uploadRes.status}`);
  }

  const uploaded = await uploadRes.json() as {
    file?: { name?: string; uri?: string; state?: string; videoMetadata?: { videoDuration?: string } };
  };
  const f = uploaded.file;
  if (!f?.name || !f?.uri) throw new Error("gemini_upload_bad_meta");
  return {
    name: f.name,
    uri: f.uri,
    state: f.state || "PROCESSING",
    durationSec: parseVideoDurationSec(f.videoMetadata?.videoDuration),
  };
}

const GEMINI_FILE_NAME_RE = /^files\/[A-Za-z0-9_-]{1,120}$/;

async function waitForGeminiFileActive(
  env: WorkerEnv,
  fileName: string,
  deadlineMs: number,
  fetchImpl: typeof fetch = fetch,
): Promise<{ uri: string; durationSec: number | null }> {
  if (!GEMINI_FILE_NAME_RE.test(fileName)) throw new Error("gemini_bad_file_name");
  while (Date.now() < deadlineMs - 1_000) {
    const res = await fetchImpl(`${GEMINI_BASE}/v1beta/${fileName}`, {
      headers: { "x-goog-api-key": env.geminiApiKey },
      signal: signalFor(deadlineMs),
    });
    if (!res.ok) {
      await res.text().catch(() => "");
      throw new Error(`gemini_file_poll_${res.status}`);
    }
    const meta = await res.json() as {
      uri?: string;
      state?: string;
      videoMetadata?: { videoDuration?: string };
    };
    if (meta.state === "ACTIVE") {
      if (!meta.uri) throw new Error("gemini_file_no_uri");
      return { uri: meta.uri, durationSec: parseVideoDurationSec(meta.videoMetadata?.videoDuration) };
    }
    if (meta.state === "FAILED") {
      throw new Error("gemini_file_failed");
    }
    const waitMs = Math.min(CLIP_POLL_INTERVAL_MS, Math.max(0, deadlineMs - Date.now() - 1_000));
    if (waitMs <= 0) break;
    await new Promise((r) => setTimeout(r, waitMs));
  }
  throw new Error("clip_timeout");
}

async function deleteGeminiFile(env: WorkerEnv, fileName: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  if (!GEMINI_FILE_NAME_RE.test(fileName)) return;
  try {
    await fetchImpl(`${GEMINI_BASE}/v1beta/${fileName}`, {
      method: "DELETE",
      headers: { "x-goog-api-key": env.geminiApiKey },
      signal: AbortSignal.timeout(CLEANUP_TIMEOUT_MS),
    });
  } catch {
    // best-effort cleanup
  }
}

async function deleteStorageObject(
  env: WorkerEnv,
  bucket: string,
  path: string,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    await fetchImpl(`${env.supabaseUrl}/storage/v1/object/${bucket}/${encodeStoragePath(path)}`, {
      method: "DELETE",
      headers: {
        apikey: env.serviceRoleKey,
        Authorization: `Bearer ${env.serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(CLEANUP_TIMEOUT_MS),
    });
  } catch {
    // best-effort cleanup
  }
}

async function finishJob(
  env: WorkerEnv,
  jobId: string,
  claimedStartedAt: string | null | undefined,
  patch: { status: "done" | "error"; result?: Record<string, unknown> | null; error?: string | null },
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  let query = `id=eq.${encodeURIComponent(jobId)}&status=eq.processing`;
  if (claimedStartedAt) {
    query += `&started_at=eq.${encodeURIComponent(claimedStartedAt)}`;
  }
  await fetchImpl(`${env.supabaseUrl}/rest/v1/clip_jobs?${query}`, {
    method: "PATCH",
    headers: {
      apikey: env.serviceRoleKey,
      Authorization: `Bearer ${env.serviceRoleKey}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify({
      status: patch.status,
      result: patch.result ?? null,
      error: patch.error ?? null,
      body: null, // always clear user text per clip_jobs_payload_check & privacy policy
      finished_at: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(CLEANUP_TIMEOUT_MS),
  });
}

/* ----- Job Processor ----- */

export async function processJob(
  job: ClipJob,
  env: WorkerEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const deadlineMs = Date.now() + TOTAL_DEADLINE_MS;
  let geminiFileName: string | null = null;
  const storageBucket = job.kind === "clip" ? "clips" : job.kind === "text" ? null : "photos";

  let finalStatus: "done" | "error" = "error";
  let finalResult: Record<string, unknown> | null = null;
  let finalError: string | null = "ai_failed";

  try {
    if (!env.geminiApiKey) throw new Error("missing_gemini_key");

    if (job.kind === "text") {
      const bodyText = String(job.body || "").trim();
      const rawLinks = extractTikTokLinks(bodyText);
      const links = rawLinks.length
        ? await Promise.all(rawLinks.map((l) => resolveTikTokLink(l.url, deadlineMs, fetchImpl)))
        : [];
      const captionBlocks: string[] = [];
      if (links.length) {
        await Promise.all(links.map(async (link) => {
          if (!TIKTOK_VIDEO_ID_RE.test(link.url)) return;
          const got = await fetchTikTokCaption(link.url, deadlineMs, fetchImpl);
          if (got.author && !link.author) link.author = got.author;
          if (got.caption) {
            link.ok = true;
            captionBlocks.push(got.caption);
          }
        }));
      }
      const nonUrlText = bodyText.replace(TIKTOK_URL_RE, "").trim();
      if (!nonUrlText && !captionBlocks.length && links.length) {
        finalStatus = "done";
        finalResult = { city: "", cityZh: "", places: [], links };
        finalError = null;
      } else {
        const inputParts: string[] = [];
        if (nonUrlText) inputParts.push(nonUrlText);
        if (captionBlocks.length) {
          inputParts.push(captionBlocks.map((c, idx) => `[TikTok caption ${idx + 1}]\n${c}`).join("\n\n"));
        }
        const combined = inputParts.join("\n\n") || bodyText;
        const raw = await callGemini(
          env,
          [{ text: `${PROMPT_TEXT}\n\n---\n${combined}` }],
          PLACES_RESULT_SCHEMA,
          deadlineMs,
          fetchImpl,
        );
        const norm = normalizeResult("text", raw, links);
        finalStatus = "done";
        finalResult = norm.result || { city: "", cityZh: "", places: [], links };
        finalError = null;
      }
    } else if (job.kind === "menu" || job.kind === "ticket" || job.kind === "sign") {
      if (!isSafeJobPath(job.path, job.user_id)) throw new Error("download_failed");
      const storageRes = await fetchImpl(
        `${env.supabaseUrl}/storage/v1/object/photos/${encodeStoragePath(job.path)}`,
        {
          headers: {
            apikey: env.serviceRoleKey,
            Authorization: `Bearer ${env.serviceRoleKey}`,
          },
          signal: signalFor(deadlineMs),
        },
      );
      if (!storageRes.ok) throw new Error("download_failed");
      const bytes = new Uint8Array(await storageRes.arrayBuffer());
      if (!bytes.length) throw new Error("download_failed");
      const base64 = bytesToBase64(bytes);

      const prompt = job.kind === "menu" ? PROMPT_MENU : job.kind === "ticket" ? PROMPT_TICKET : PROMPT_SIGN;
      const schema = job.kind === "menu"
        ? MENU_RESULT_SCHEMA
        : job.kind === "ticket"
        ? TICKET_RESULT_SCHEMA
        : SIGN_RESULT_SCHEMA;

      const raw = await callGemini(
        env,
        [
          { inlineData: { mimeType: "image/jpeg", data: base64 } },
          { text: prompt },
        ],
        schema,
        deadlineMs,
        fetchImpl,
      );
      const norm = normalizeResult(job.kind, raw);
      if (norm.error) {
        finalStatus = "error";
        finalResult = null;
        finalError = norm.error;
      } else {
        finalStatus = "done";
        finalResult = norm.result || {};
        finalError = null;
      }
    } else if (job.kind === "clip") {
      if (!isSafeJobPath(job.path, job.user_id)) throw new Error("download_failed");
      const storageRes = await fetchImpl(
        `${env.supabaseUrl}/storage/v1/object/clips/${encodeStoragePath(job.path)}`,
        {
          headers: {
            apikey: env.serviceRoleKey,
            Authorization: `Bearer ${env.serviceRoleKey}`,
          },
          signal: signalFor(deadlineMs),
        },
      );
      if (!storageRes.ok || !storageRes.body) throw new Error("download_failed");

      const lenHeader = storageRes.headers.get("content-length");
      const contentLength = lenHeader && /^\d+$/.test(lenHeader) ? Number(lenHeader) : null;
      if (contentLength !== null && contentLength > MAX_CLIP_BYTES) {
        await storageRes.body.cancel().catch(() => {});
        throw new Error("download_failed");
      }
      const mimeType = mimeFromClipPath(job.path, storageRes.headers.get("content-type"));

      const uploaded = await uploadClipToGeminiFiles(env, storageRes, mimeType, contentLength, job.id, deadlineMs, fetchImpl);
      geminiFileName = uploaded.name;

      let fileUri = uploaded.uri;
      let durationSec = uploaded.durationSec;
      if (uploaded.state !== "ACTIVE") {
        const active = await waitForGeminiFileActive(env, uploaded.name, deadlineMs, fetchImpl);
        fileUri = active.uri;
        if (active.durationSec !== null) durationSec = active.durationSec;
      }

      if (durationSec !== null && durationSec > MAX_CLIP_SECONDS) {
        finalStatus = "error";
        finalResult = null;
        finalError = `clip_too_long:${Math.round(durationSec)}`;
      } else {
        const raw = await callGemini(
          env,
          [
            { fileData: { mimeType, fileUri } },
            { text: PROMPT_CLIP },
          ],
          PLACES_RESULT_SCHEMA,
          deadlineMs,
          fetchImpl,
        );
        const norm = normalizeResult("clip", raw);
        finalStatus = "done";
        finalResult = norm.result || { city: "", cityZh: "", places: [] };
        finalError = null;
      }
    } else {
      finalError = "bad_kind";
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "ai_failed";
    finalStatus = "error";
    finalResult = null;
    if (msg === "download_failed" || msg === "not_a_menu" || msg === "not_a_ticket" || /^clip_too_long:\d+$/.test(msg)) {
      finalError = msg;
    } else {
      finalError = "ai_failed";
    }
  } finally {
    if (geminiFileName) {
      await deleteGeminiFile(env, geminiFileName, fetchImpl);
    }
    if (storageBucket && isSafeJobPath(job.path, job.user_id)) {
      await deleteStorageObject(env, storageBucket, job.path, fetchImpl);
    }
    try {
      await finishJob(
        env,
        job.id,
        job.started_at,
        { status: finalStatus, result: finalResult, error: finalError },
        fetchImpl,
      );
    } catch {
      // avoid unhandled rejection in background task
    }
  }
}

/* ----- HTTP Handler ----- */

const MAX_REQ_BYTES = 16_384;
const AMAP_RATE_WINDOW_MS = 60_000;
const AMAP_RATE_MAX = 20;
const AMAP_RATE_LOG = new Map<string, number[]>();

export function resetAmapRateLimit(): void {
  AMAP_RATE_LOG.clear();
}

function takeAmapBurstSlot(userId: string): boolean {
  const now = Date.now();
  const cutoff = now - AMAP_RATE_WINDOW_MS;
  if (AMAP_RATE_LOG.size > 1000) {
    for (const [k, ts] of AMAP_RATE_LOG) {
      const kept = ts.filter((t) => t > cutoff);
      if (kept.length) AMAP_RATE_LOG.set(k, kept);
      else AMAP_RATE_LOG.delete(k);
    }
  }
  const recent = (AMAP_RATE_LOG.get(userId) || []).filter((t) => t > cutoff);
  if (recent.length >= AMAP_RATE_MAX) {
    AMAP_RATE_LOG.set(userId, recent);
    return false;
  }
  recent.push(now);
  AMAP_RATE_LOG.set(userId, recent);
  return true;
}

export async function handleRequest(
  req: Request,
  envOverride?: WorkerEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const origin = req.headers.get("origin");
  const cors = buildCorsHeaders(origin, envOverride?.allowedExtraOrigins);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405, cors);
  }

  const env = envOverride || getEnv();
  if (!env.supabaseUrl || !env.serviceRoleKey || !env.anonKey) {
    return jsonResponse({ error: "server_not_configured" }, 500, cors);
  }

  // 1. Verify caller JWT via Supabase Auth (fail-closed: never fall back to serviceRoleKey)
  const authHeader = req.headers.get("authorization") || "";
  const tokenMatch = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!tokenMatch) {
    return jsonResponse({ error: "unauthorized" }, 401, cors);
  }
  const jwt = tokenMatch[1];

  const userRes = await fetchImpl(`${env.supabaseUrl}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${jwt}`,
      apikey: env.anonKey,
    },
  });
  if (!userRes.ok) {
    await userRes.text().catch(() => "");
    return jsonResponse({ error: "unauthorized" }, 401, cors);
  }
  const userData = await userRes.json() as { id?: string };
  const userId = userData?.id;
  if (!userId || !UUID_RE.test(userId)) {
    return jsonResponse({ error: "unauthorized" }, 401, cors);
  }

  // 2. Cap request body size (streaming, works without Content-Length) and parse plain-object JSON
  const cl = req.headers.get("content-length");
  if (cl && /^\d+$/.test(cl) && Number(cl) > MAX_REQ_BYTES) {
    return jsonResponse({ error: "payload_too_large" }, 413, cors);
  }
  let rawBody = "";
  if (req.body) {
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_REQ_BYTES) {
            await reader.cancel().catch(() => {});
            return jsonResponse({ error: "payload_too_large" }, 413, cors);
          }
          chunks.push(value);
        }
      }
    } catch {
      await reader.cancel().catch(() => {});
      return jsonResponse({ error: "bad_json" }, 400, cors);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    rawBody = new TextDecoder().decode(merged);
  }
  let payload: { job_id?: unknown; retry_stale?: unknown; amap?: unknown };
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "bad_json" }, 400, cors);
    }
    payload = parsed as { job_id?: unknown; retry_stale?: unknown; amap?: unknown };
  } catch {
    return jsonResponse({ error: "bad_json" }, 400, cors);
  }
  if (typeof payload.amap === "string") {
    if (!takeAmapBurstSlot(userId)) {
      return jsonResponse({ error: "rate_limited" }, 429, cors);
    }
    try {
      const qRes = await fetchImpl(`${env.supabaseUrl}/rest/v1/rpc/amap_take`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          apikey: env.anonKey,
          "Content-Type": "application/json",
        },
        body: "{}",
        signal: AbortSignal.timeout(4_000),
      });
      if (!qRes.ok) {
        const qTxt = await qRes.text().catch(() => "");
        if (qRes.status === 429 || /quota_day|quota_month|rate/i.test(qTxt)) {
          return jsonResponse({ error: "rate_limited" }, 429, cors);
        }
        if (qRes.status === 404 || /PGRST202|42883/i.test(qTxt)) {
          return jsonResponse({ error: "amap_not_enabled" }, 400, cors);
        }
        return jsonResponse({ error: "rate_limit_unavailable" }, 503, cors);
      }
      await qRes.body?.cancel().catch(() => {});
    } catch {
      return jsonResponse({ error: "rate_limit_unavailable" }, 503, cors);
    }
    const hit = payload.amap.length <= 300 ? await resolveAmapLink(payload.amap, fetchImpl) : null;
    return hit ? jsonResponse({ ok: true, ...hit }, 200, cors) : jsonResponse({ error: "no_position" }, 422, cors);
  }
  if (!env.geminiApiKey) {
    return jsonResponse({ error: "server_not_configured" }, 500, cors);
  }
  const jobId = typeof payload.job_id === "string" ? payload.job_id.trim() : "";
  if (!UUID_RE.test(jobId)) {
    return jsonResponse({ error: "bad_job_id" }, 400, cors);
  }
  const retryStale = payload.retry_stale === true;

  // 3. Atomic claim (anti-IDOR: must match both job_id and verified userId)
  const nowIso = new Date().toISOString();
  const claim = async (filter: string): Promise<ClipJob | null> => {
    const res = await fetchImpl(
      `${env.supabaseUrl}/rest/v1/clip_jobs?id=eq.${encodeURIComponent(jobId)}&user_id=eq.${encodeURIComponent(userId)}&${filter}`,
      {
        method: "PATCH",
        headers: {
          apikey: env.serviceRoleKey,
          Authorization: `Bearer ${env.serviceRoleKey}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ status: "processing", started_at: nowIso }),
      },
    );
    if (!res.ok) {
      await res.text().catch(() => "");
      return null;
    }
    const rows = await res.json() as ClipJob[];
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  };

  let claimed = await claim("status=eq.queued");
  if (!claimed && retryStale) {
    const staleCutoff = new Date(Date.now() - STALE_PROCESSING_MS).toISOString();
    claimed = await claim(`status=eq.processing&started_at=lt.${encodeURIComponent(staleCutoff)}`);
  }

  if (!claimed) {
    // Check if the job exists for this user (already processing/done/error) vs not found / other user
    const checkRes = await fetchImpl(
      `${env.supabaseUrl}/rest/v1/clip_jobs?id=eq.${encodeURIComponent(jobId)}&user_id=eq.${encodeURIComponent(userId)}&select=id,status`,
      {
        headers: {
          apikey: env.serviceRoleKey,
          Authorization: `Bearer ${env.serviceRoleKey}`,
        },
      },
    );
    if (checkRes.ok) {
      const rows = await checkRes.json() as Array<{ id: string; status: string }>;
      if (Array.isArray(rows) && rows.length) {
        return jsonResponse({ ok: true, job_id: jobId, status: rows[0].status, skipped: true }, 200, cors);
      }
    }
    return jsonResponse({ error: "not_found" }, 404, cors);
  }

  // 4. Non-blocking execution via EdgeRuntime.waitUntil (await fallback in non-Deno test env)
  if (!claimed.started_at) claimed.started_at = nowIso;
  const work = processJob(claimed, env, fetchImpl);
  if (typeof EdgeRuntime !== "undefined" && EdgeRuntime && typeof EdgeRuntime.waitUntil === "function") {
    EdgeRuntime.waitUntil(work);
  } else {
    await work;
  }

  return jsonResponse({ ok: true, job_id: claimed.id, status: "processing" }, 202, cors);
}

if (typeof Deno !== "undefined" && typeof Deno.serve === "function") {
  Deno.serve((req) => handleRequest(req));
}
