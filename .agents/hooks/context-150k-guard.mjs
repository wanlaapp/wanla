// PreInvocation hook: warns once per ~150k-token bucket to compact and flush notes.
// Zero external deps. Fails open with {} on errors.
import fs from "node:fs";
import path from "node:path";

// ~150k tokens approximation for mixed Thai/UTF-8 prose + source code.
const LIMIT_BYTES = Number(process.env.AGY_COMPACT_BYTES || 450000);
const WARNING_MSG =
  "[Context ~150k Guard] ขนาดบทสนทนาใกล้ถึงเกณฑ์ compact (~150k tokens) แล้ว — กรุณาอัปเดต .notes/ACTIVE.md (≤150 บรรทัด) ย้ายประวัติที่จบแล้วลง .notes/archive/LOG.md แล้วสรุปส่งไม้ต่อ/compact ก่อนเริ่มงานชิ้นถัดไป";

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function readState(stateFile) {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function writeState(stateFile, state) {
  try {
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(stateFile, JSON.stringify(state) + "\n", "utf8");
  } catch {
    // Non-fatal: still fail open / avoid crashing hook.
  }
}

function main() {
  if (!Number.isFinite(LIMIT_BYTES) || LIMIT_BYTES <= 0) {
    process.stdout.write("{}\n");
    return;
  }

  const rawInput = readStdin().trim();
  if (!rawInput) {
    process.stdout.write("{}\n");
    return;
  }

  const input = JSON.parse(rawInput);
  if (!input || typeof input !== "object") {
    process.stdout.write("{}\n");
    return;
  }

  if (input.invocationNum !== 0 || typeof input.transcriptPath !== "string" || !input.transcriptPath) {
    process.stdout.write("{}\n");
    return;
  }

  let size;
  try {
    size = fs.statSync(input.transcriptPath).size;
  } catch {
    process.stdout.write("{}\n");
    return;
  }

  const id = typeof input.conversationId === "string" && input.conversationId
    ? input.conversationId
    : "default";
  const hasArtifactDir =
    typeof input.artifactDirectoryPath === "string" && input.artifactDirectoryPath.trim().length > 0;
  const stateFile = hasArtifactDir
    ? path.join(input.artifactDirectoryPath, "scratch", ".agy_hook_state.json")
    : null;

  if (size < LIMIT_BYTES) {
    if (stateFile && fs.existsSync(stateFile)) {
      const state = readState(stateFile);
      if (Object.prototype.hasOwnProperty.call(state, id)) {
        delete state[id];
        writeState(stateFile, state);
      }
    }
    process.stdout.write("{}\n");
    return;
  }

  const bucket = Math.floor(size / LIMIT_BYTES);
  if (stateFile) {
    const state = readState(stateFile);
    if (typeof state[id] === "number" && state[id] >= bucket) {
      process.stdout.write("{}\n");
      return;
    }
    state[id] = bucket;
    writeState(stateFile, state);
  }

  const output = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: WARNING_MSG,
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
