// SessionStart hook: injects .notes/ACTIVE.md (capped at 150 lines / 8,000 UTF-8 bytes).
// Zero external deps. Fails open with {} on errors or missing files.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_LINES = 150;
const MAX_BYTES = 8000;
const HEADER = "[Wanla Active Notes]\n";
const TRUNC_NOTE = "\n... [truncated to <=150 lines / 8000 bytes; see .notes/ACTIVE.md]";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function truncateUtf8Safe(str, maxBytes) {
  if (Buffer.byteLength(str, "utf8") <= maxBytes) return str;
  let bytes = 0;
  let out = "";
  for (const ch of str) {
    const chBytes = Buffer.byteLength(ch, "utf8");
    if (bytes + chBytes > maxBytes) break;
    out += ch;
    bytes += chBytes;
  }
  return out;
}

function capContent(raw) {
  const normalized = raw.replace(/\r\n/g, "\n").trimEnd();
  if (!normalized) return "";
  const lines = normalized.split("\n");
  const overLines = lines.length > MAX_LINES;
  const candidate = (overLines ? lines.slice(0, MAX_LINES) : lines).join("\n");
  const overBytes = Buffer.byteLength(candidate, "utf8") > MAX_BYTES;
  if (!overLines && !overBytes) return candidate;

  const noteBytes = Buffer.byteLength(TRUNC_NOTE, "utf8");
  const budget = Math.max(0, MAX_BYTES - noteBytes);
  const kept = [];
  let used = 0;
  for (const line of lines.slice(0, MAX_LINES - 1)) {
    const sep = kept.length > 0 ? 1 : 0;
    const lineBytes = Buffer.byteLength(line, "utf8");
    if (used + sep + lineBytes > budget) break;
    kept.push(line);
    used += sep + lineBytes;
  }
  if (kept.length === 0) {
    return truncateUtf8Safe(lines[0], budget) + TRUNC_NOTE;
  }
  return kept.join("\n") + TRUNC_NOTE;
}

function resolveActiveNotesPath(input) {
  const primary = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../.notes/ACTIVE.md"
  );
  if (fs.existsSync(primary)) return primary;
  if (input && typeof input.cwd === "string" && input.cwd.trim()) {
    const fallback = path.join(input.cwd, ".notes/ACTIVE.md");
    if (fs.existsSync(fallback)) return fallback;
  }
  return null;
}

function main() {
  let input = {};
  const rawInput = readStdin().trim();
  if (rawInput) {
    try {
      const parsed = JSON.parse(rawInput);
      if (parsed && typeof parsed === "object") input = parsed;
    } catch {
      process.stdout.write("{}\n");
      return;
    }
  }

  const notesPath = resolveActiveNotesPath(input);
  if (!notesPath) {
    process.stdout.write("{}\n");
    return;
  }

  const content = capContent(fs.readFileSync(notesPath, "utf8"));
  if (!content) {
    process.stdout.write("{}\n");
    return;
  }

  const output = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: HEADER + content,
        },
      },
    ],
  };
  process.stdout.write(JSON.stringify(output) + "\n");
}

try {
  main();
} catch {
  process.stdout.write("{}\n");
}
