// Guardrail only — pattern matching is NOT a security sandbox.
// PreToolUse hook for run_command: blocks bulk git staging/commits and prompts on main push/force-push/merge.
// Zero external deps. Always exits 0 (including deny/force_ask) per docs/hooks.md.
import fs from "node:fs";
import path from "node:path";

const DENY_BULK_REASON =
  "CLAUDE.md: ห้ามใช้ git add -A / git add --all / git add . / git commit -a — ให้ระบุชื่อไฟล์เฉพาะของงานตัวเอง (git commit -m \"...\" -- <ไฟล์>)";
const FORCE_ASK_MAIN_REASON =
  "CLAUDE.md: ห้าม push/force-push เข้า main โดยไม่ได้รับยืนยันจากเจ้าของ (GitHub Pages อัปเดตเว็บจริงทันที)";
const FORCE_ASK_MERGE_REASON =
  "CLAUDE.md: การ merge ที่เกี่ยวข้องกับ main ต้องได้รับการยืนยันจากเจ้าของก่อน (GitHub Pages อัปเดตเว็บจริงทันที)";

const GIT_GLOBAL_VALUE_OPTS = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--super-prefix",
  "--config-env",
  "--exec-path",
]);

const GIT_GLOBAL_BOOL_OPTS = new Set([
  "-p",
  "--paginate",
  "-P",
  "--no-pager",
  "--no-replace-objects",
  "--bare",
  "--literal-pathspecs",
  "--glob-pathspecs",
  "--noglob-pathspecs",
  "--icase-pathspecs",
]);

const GIT_COMMIT_VALUE_OPTS = new Set([
  "-m",
  "--message",
  "-F",
  "--file",
  "-C",
  "--reuse-message",
  "-c",
  "--reedit-message",
  "--fixup",
  "--squash",
  "--author",
  "--date",
  "--cleanup",
  "--trailer",
  "--pathspec-from-file",
  "-t",
  "--template",
  "-U",
  "--unified",
  "--inter-hunk-context",
]);

const GIT_COMMIT_SHORT_VALUE_CHARS = new Set(["m", "F", "C", "c", "t", "U"]);
const GIT_COMMIT_SHORT_OPTIONAL_VALUE_CHARS = new Set(["S", "u"]);

const GIT_PUSH_VALUE_OPTS = new Set([
  "--repo",
  "--receive-pack",
  "--exec",
  "-o",
  "--push-option",
  "--recurse-submodules",
]);

const GIT_PUSH_SHORT_VALUE_CHARS = new Set(["o"]);

const WRAPPER_VALUE_OPTS = {
  sudo: {
    long: new Set([
      "--user",
      "--group",
      "--close-from",
      "--chdir",
      "--chroot",
      "--command-timeout",
      "--other-user",
      "--host",
      "--prompt",
      "--role",
      "--type",
      "--auth-type",
      "--login-class",
    ]),
    short: new Set(["u", "g", "C", "D", "R", "T", "U", "h", "p", "r", "t", "a", "c"]),
  },
  env: {
    long: new Set(["--unset", "--chdir", "--split-string"]),
    short: new Set(["u", "C", "S"]),
  },
  command: {
    long: new Set(),
    short: new Set(),
  },
};

function readStdin() {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function allow() {
  process.stdout.write('{"decision":"allow"}\n');
}

function deny(reason) {
  process.stdout.write(JSON.stringify({ decision: "deny", reason }) + "\n");
}

function forceAsk(reason) {
  process.stdout.write(JSON.stringify({ decision: "force_ask", reason }) + "\n");
}

// Parse shell command line into segments of argv tokens while respecting quotes/escapes.
function parseSegments(src) {
  const segments = [];
  let seg = [];
  let cur = "";
  let inToken = false;
  let quote = null; // null | "'" | '"'

  const pushToken = () => {
    if (inToken) {
      seg.push(cur);
      cur = "";
      inToken = false;
    }
  };

  const pushSegment = () => {
    pushToken();
    if (seg.length > 0) {
      segments.push(seg);
      seg = [];
    }
  };

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (quote === "'") {
      if (ch === "'") {
        quote = null;
      } else {
        cur += ch;
      }
      continue;
    }

    if (quote === '"') {
      if (ch === "\\" && next !== undefined) {
        cur += next;
        i++;
      } else if (ch === '"') {
        quote = null;
      } else {
        cur += ch;
      }
      continue;
    }

    // Outside quotes
    if (ch === "\\" && next !== undefined) {
      inToken = true;
      cur += next;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      inToken = true;
      quote = ch;
      continue;
    }
    if (ch === " " || ch === "\t" || ch === "\r") {
      pushToken();
      continue;
    }
    if (ch === "\n" || ch === ";") {
      pushSegment();
      continue;
    }
    if (ch === "&" && next === "&") {
      pushSegment();
      i++;
      continue;
    }
    if (ch === "|" && next === "|") {
      pushSegment();
      i++;
      continue;
    }
    if (ch === "|" || ch === "&" || ch === "(" || ch === ")") {
      pushSegment();
      continue;
    }
    if (ch === "$" && next === "(") {
      pushSegment();
      i++;
      continue;
    }
    if (ch === "`") {
      pushSegment();
      continue;
    }
    if (ch === "#" && !inToken) {
      // Comment until newline
      while (i < src.length && src[i] !== "\n") i++;
      pushSegment();
      continue;
    }

    inToken = true;
    cur += ch;
  }

  pushSegment();
  return segments;
}

function isProtectedBranchRef(ref) {
  if (!ref) return false;
  const clean = ref.replace(/^\+/, "");
  return (
    clean === "main" ||
    clean === "master" ||
    clean === "refs/heads/main" ||
    clean === "refs/heads/master" ||
    clean === "origin/main" ||
    clean === "origin/master"
  );
}

function extractGitCommand(tokens) {
  let i = 0;
  // Skip leading env assignments and harmless command wrappers
  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) {
      i++;
      continue;
    }
    const base = path.basename(t);
    if (base === "sudo" || base === "env" || base === "command") {
      const spec = WRAPPER_VALUE_OPTS[base];
      i++;
      while (i < tokens.length && tokens[i].startsWith("-")) {
        const wt = tokens[i];
        if (wt === "--") {
          i++;
          break;
        }
        if (spec.long.has(wt)) {
          i += 2;
          continue;
        }
        if (wt.startsWith("--") || wt === "-") {
          i++;
          continue;
        }
        const flags = wt.slice(1);
        let skipNext = false;
        for (let j = 0; j < flags.length; j++) {
          if (spec.short.has(flags[j])) {
            if (j === flags.length - 1) skipNext = true;
            break;
          }
        }
        i += skipNext ? 2 : 1;
      }
      continue;
    }
    break;
  }

  if (i >= tokens.length || path.basename(tokens[i]) !== "git") return null;
  i++;

  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "--") {
      i++;
      break;
    }
    if (GIT_GLOBAL_VALUE_OPTS.has(t)) {
      i += 2;
      continue;
    }
    if (
      t.startsWith("--git-dir=") ||
      t.startsWith("--work-tree=") ||
      t.startsWith("--namespace=") ||
      t.startsWith("--super-prefix=") ||
      t.startsWith("--config-env=") ||
      t.startsWith("--exec-path=") ||
      (t.startsWith("-C") && t.length > 2) ||
      (t.startsWith("-c") && t.length > 2)
    ) {
      i++;
      continue;
    }
    if (GIT_GLOBAL_BOOL_OPTS.has(t)) {
      i++;
      continue;
    }
    if (t.startsWith("-")) {
      i++;
      continue;
    }
    break;
  }

  if (i >= tokens.length) return null;
  return { subcmd: tokens[i], args: tokens.slice(i + 1) };
}

function checkGitAdd(args) {
  let afterDashDash = false;
  for (const tok of args) {
    if (!afterDashDash && tok === "--") {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash && tok.startsWith("-")) {
      if (tok === "--all" || tok === "-A") return DENY_BULK_REASON;
      if (/^-[A-Za-z]*A[A-Za-z]*$/.test(tok)) return DENY_BULK_REASON;
      continue;
    }
    const norm = tok.replace(/\/+$/, "") || "/";
    if (norm === ".") return DENY_BULK_REASON;
  }
  return null;
}

function checkGitCommit(args) {
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (tok === "--") break;
    if (tok === "--all" || tok === "-a") return DENY_BULK_REASON;
    if (GIT_COMMIT_VALUE_OPTS.has(tok)) {
      i++; // Skip option argument (e.g., commit message)
      continue;
    }
    if (tok.startsWith("--")) continue;
    if (tok.startsWith("-") && tok.length > 1) {
      const flags = tok.slice(1);
      for (let j = 0; j < flags.length; j++) {
        const c = flags[j];
        if (c === "a") return DENY_BULK_REASON;
        if (GIT_COMMIT_SHORT_VALUE_CHARS.has(c)) {
          // Rest of token (or next arg if at end) is the option value.
          if (j === flags.length - 1) i++;
          break;
        }
        if (GIT_COMMIT_SHORT_OPTIONAL_VALUE_CHARS.has(c)) {
          // Optional value is attached only; never consume the next arg.
          break;
        }
      }
    }
  }
  return null;
}

function checkGitPush(args, checkedOutMain) {
  let afterDashDash = false;
  const positionals = [];
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (!afterDashDash && tok === "--") {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash && tok.startsWith("-") && tok.length > 1) {
      if (
        tok === "--force" ||
        tok === "-f" ||
        tok === "--force-with-lease" ||
        tok.startsWith("--force-with-lease=") ||
        tok === "--force-if-includes" ||
        tok === "--all" ||
        tok === "--mirror"
      ) {
        return FORCE_ASK_MAIN_REASON;
      }
      if (GIT_PUSH_VALUE_OPTS.has(tok)) {
        i++;
        continue;
      }
      if (tok.startsWith("--")) continue;
      const flags = tok.slice(1);
      for (let j = 0; j < flags.length; j++) {
        const c = flags[j];
        if (c === "f") return FORCE_ASK_MAIN_REASON;
        if (GIT_PUSH_SHORT_VALUE_CHARS.has(c)) {
          // Rest of token (or next arg if at end) is the option value.
          if (j === flags.length - 1) i++;
          break;
        }
      }
      continue;
    }
    positionals.push(tok);
  }

  // First positional is normally remote name; when on main, implicit/HEAD pushes need confirmation.
  if (checkedOutMain && positionals.length <= 1) {
    return FORCE_ASK_MAIN_REASON;
  }
  const refspecs = positionals.length > 1 ? positionals.slice(1) : positionals;
  for (const spec of refspecs) {
    if (spec.startsWith("+")) return FORCE_ASK_MAIN_REASON;
    const colonIdx = spec.indexOf(":");
    const target = colonIdx >= 0 ? spec.slice(colonIdx + 1) : spec;
    if (isProtectedBranchRef(target)) return FORCE_ASK_MAIN_REASON;
    if (checkedOutMain && (target === "HEAD" || target === "@")) {
      return FORCE_ASK_MAIN_REASON;
    }
  }
  return null;
}

function targetsMainCheckout(subcmd, args) {
  if (subcmd !== "checkout" && subcmd !== "switch") return null;
  if (args.includes("--")) return null; // Pathspec checkout; does not switch branches
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (tok === "-b" || tok === "-B" || tok === "-c" || tok === "-C") {
      const name = args[i + 1];
      return name ? isProtectedBranchRef(name) : false;
    }
    if (tok.startsWith("-")) continue;
    return isProtectedBranchRef(tok);
  }
  return null;
}

function checkGitMerge(args, checkedOutMain) {
  if (args.includes("--abort") || args.includes("--continue") || args.includes("--quit")) {
    return null;
  }
  if (checkedOutMain) return FORCE_ASK_MERGE_REASON;
  let afterDashDash = false;
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (!afterDashDash && tok === "--") {
      afterDashDash = true;
      continue;
    }
    if (!afterDashDash && tok.startsWith("-")) {
      if (tok === "-m" || tok === "--message" || tok === "-s" || tok === "--strategy" || tok === "-X" || tok === "--strategy-option") {
        i++;
      }
      continue;
    }
    if (isProtectedBranchRef(tok)) return FORCE_ASK_MERGE_REASON;
  }
  return null;
}

function main() {
  const rawInput = readStdin().trim();
  if (!rawInput) {
    allow();
    return;
  }
  const input = JSON.parse(rawInput);
  const args = input?.toolCall?.args;
  const cmd = args?.CommandLine ?? args?.commandLine ?? "";
  if (typeof cmd !== "string" || !cmd.trim()) {
    allow();
    return;
  }

  let askReason = null;
  let checkedOutMain = false;

  for (const seg of parseSegments(cmd)) {
    const git = extractGitCommand(seg);
    if (!git) continue;

    if (git.subcmd === "add") {
      const reason = checkGitAdd(git.args);
      if (reason) {
        deny(reason);
        return;
      }
    } else if (git.subcmd === "commit") {
      const reason = checkGitCommit(git.args);
      if (reason) {
        deny(reason);
        return;
      }
    } else if (git.subcmd === "push") {
      const reason = checkGitPush(git.args, checkedOutMain);
      if (reason && !askReason) askReason = reason;
    } else if (git.subcmd === "merge") {
      const reason = checkGitMerge(git.args, checkedOutMain);
      if (reason && !askReason) askReason = reason;
    } else if (git.subcmd === "checkout" || git.subcmd === "switch") {
      const target = targetsMainCheckout(git.subcmd, git.args);
      if (target !== null) checkedOutMain = target;
    }
  }

  if (askReason) {
    forceAsk(askReason);
    return;
  }
  allow();
}

try {
  main();
} catch {
  allow();
}
