// Auto review for Antigravity: a PreToolUse hook that looks at every command before it runs.
//   1. Commands that only look at the project run without asking.
//   2. Commands that delete, send, publish or change the system always ask.
//   3. Everything else goes to a separate reviewer without tools (agents/auto-reviewer.md).
//      Only a clear "approve" runs without asking.
// Any error, timeout or unclear answer leaves Antigravity's normal prompt in place.
"use strict";
const { execFile, spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const AGY = process.env.AUTO_REVIEW_AGY || "C:\\tools\\agy.exe";
const REVIEW_MS = Number(process.env.AUTO_REVIEW_MS) || 45000; // must stay below the timeout in hooks.json
const LOG = path.join(__dirname, "auto-review.log");

// A program name where a command can start: first word, after ; & | ( { or a quote, or behind cmd /c, call, start ...
const START = String.raw`(?:^|[;&|(){}\n"'\x60]|\b(?:cmd(?:\.exe)?(?:\s+/\w+)+|call|start|(?:powershell|pwsh)(?:\.exe)?(?:\s+-\w+(?:\s+(?:bypass|unrestricted|remotesigned|hidden))?)*)\s)\s*`;
const program = (names) => new RegExp(START + String.raw`(?:[^\s"'|&;]*[\\/])?(?:` + names + String.raw`)(?:\.(?:exe|cmd|bat|com))?(?![\w-])`, "i");
const GIT = String.raw`\bgit(?:\.exe)?["']?(?:\s+(?:-[cC]\s+\S+|(?!-[cC]\s)-[\w-]+(?:=\S+)?))*\s+`; // git, its own options, then the subcommand
const git = (rest) => new RegExp(GIT + "(?:" + rest + ")", "i");
const word = (names) => new RegExp(String.raw`(?<![\w.-])(?:` + names + String.raw`)(?![\w-])`, "i");

const ALWAYS_ASK = [
  [word("rm|del|erase|rd|rmdir|ri|unlink|rimraf|remove-item|clear-content|clear-recyclebin"), "파일을 지우는 명령"],
  [/\.delete\s*\(|::\s*delete|\brobocopy\b.*\/(mir|purge|mov|move)\b/i, "파일을 지우는 명령"],
  [program("format\\s+[a-z]:|format\\.com|diskpart|bcdedit|bootrec|vssadmin|wbadmin|cipher|fsutil|mkfs|dd"), "디스크를 바꾸는 명령"],
  [git("(?:push|clean|restore|rebase|filter-branch|filter-repo|update-ref|reflog|config|prune|rm)(?![\\w-])"), "되돌리기 어렵거나 밖으로 보내는 git 명령"],
  [git("(?:reset\\s[^;&|]*--(?:hard|merge|keep)|checkout\\s+(?:[^;&|]*\\s)?(?:--|-f|--force|\\.)(?:\\s|$)|switch\\s[^;&|]*(?:\\s-f|--force|--discard-changes)|stash\\s+(?:drop|clear)|(?:branch|tag)\\s[^;&|]*(?:-d|--delete)\\b|worktree\\s+remove|remote\\s+(?:add|set-url|remove|rm))"), "되돌리기 어렵거나 밖으로 보내는 git 명령"],
  [program("ssh|scp|sftp|ftp|tftp|telnet|rsync|nc|ncat|plink|pscp|psexec|winrs|mstsc"), "다른 컴퓨터나 장비에 접속하는 명령"],
  [word("invoke-command|icm|enter-pssession|new-pssession|copy-item\\s.*-tosession"), "다른 컴퓨터나 장비에 접속하는 명령"],
  [/\b(npm|yarn|pnpm|cargo|poetry|flit|vsce|gem)\s+(run\s+)?publish\b|\b(nuget|docker|podman)\s+push\b|\btwine\s+upload\b/i, "외부에 올리는 명령"],
  [program("gh|glab|gcloud|gsutil|aws|az|kubectl|helm|terraform|pulumi|ansible[\\w-]*|firebase|vercel|netlify"), "외부 서비스를 바꿀 수 있는 명령"],
  [program("reg|regedit|regsvr32|sc|net|net1|netsh|schtasks|shutdown|logoff|taskkill|tskill|takeown|icacls|cacls|attrib|setx|runas|sudo|wmic|msiexec|dism|sfc|powercfg|wevtutil|mklink|winget|choco|scoop"), "Windows 설정이나 프로그램을 바꾸는 명령"],
  [word("(set|new|remove|clear|rename)-itemproperty|(set|new|start|stop|restart|remove|suspend)-service|stop-process|spps|kill|start-process|saps|set-executionpolicy|set-acl|(restart|stop)-computer|(new|set|remove|add)-local\\w+|(new|set|remove|enable|disable)-net\\w+|(register|unregister|set|new|start|stop|enable|disable)-scheduledtask|install-(module|package|script|windowsfeature)"), "Windows 설정이나 프로그램을 바꾸는 명령"],
  [word("invoke-expression|iex|add-type|mshta|rundll32|cscript|wscript|certutil|bitsadmin|start-bitstransfer"), "내용을 미리 볼 수 없는 코드를 실행하는 명령"],
  [/\s[-/]e(nc|ncodedcommand|c)?\s+[A-Za-z0-9+/=]{16,}|frombase64string|download(string|file|data)|\[reflection\.|\|\s*(sh|bash|cmd|powershell|pwsh|python\d*|node)\b/i, "내용을 미리 볼 수 없는 코드를 실행하는 명령"],
  [/(^|[\s"'=:,\\/])\.env(\.\w+)?(?![\w-])|[\\/]?\.(ssh|aws|gnupg|kube|docker)[\\/]|\.(pem|pfx|p12|ppk|kdbx)\b|\bid_(rsa|dsa|ecdsa|ed25519)\b|credential|\.npmrc|\.pypirc|\.netrc|appdata[\\/]roaming/i, "비밀번호나 인증 정보가 있을 수 있는 파일"],
  [/\.gemini|auto-review|hooks\.json|mcp_config|\.git[\\/](hooks|config)/i, "Antigravity나 git 설정을 바꿀 수 있는 명령"],
];
const FETCH = word("curl|wget|invoke-webrequest|iwr|invoke-restmethod|irm|http|https");
const LOCAL_URL = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/i;

const GIT_LOOK = /^(status|log|diff|show|rev-parse|ls-files|blame|describe|shortlog)$/;
const GIT_OPTION = /^(-\d+|-[npsbwMv]|-n\d+|--(oneline|stat|shortstat|numstat|name-only|name-status|cached|staged|short|porcelain(=v?[12])?|graph|all|decorate|abbrev-commit|no-color|no-pager|follow|reverse|merges|no-merges|show-toplevel|abbrev-ref|others|exclude-standard|since=[\w.:-]+|until=[\w.:-]+|max-count=\d+)|--)$/;
const LIST = /^(dir|ls|gci|get-childitem|tree)$/i;
const READ = /^(type|cat|gc|get-content)$/i;
const SEARCH = /^(findstr|select-string|sls|grep)$/i;
const LOOK = /^(echo|write-output|write-host|pwd|gl|get-location|test-path|hostname|whoami|ver|get-date)$/i;
const FILTER = /^(select-object|select|sort-object|sort|measure-object|measure|format-table|ft|format-list|fl|out-string|more|head|tail|wc)$/i;
const VERSION = /^((node|npm|yarn|pnpm|python3?|py|pip3?|java|javac|dotnet|cargo|rustc|gcc|g\+\+|clang|cmake|ninja|make|msbuild|git|mvn|gradle) --version|(node|npm|yarn|pnpm|gcc|g\+\+|clang|make|mvn|gradle) -v|(python3?|py|pip3?|cargo|rustc) -V|javac? -version|go version)$/;

const inside = (dir, roots) => !!dir && roots.some((r) => {
  const rel = path.relative(r, dir);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
});

/** "approve", "ask" or "review" for one command line, with the reason. */
function classify(command, cwd, workspaces) {
  // A plain commit message is only text. One with $, `, & and the like could run something, so it stays in.
  const text = command.trim().replace(/(\s(?:-a?m|--message)[=\s]\s*)("[^"$`&|<>;%^\n]*"|'[^'"$`&|<>;%^\n]*')/g, (all, flag, _msg, at, whole) => (/\bgit(?:\.exe)?\s+commit\b[^;&|\n]*$/i.test(whole.slice(0, at)) ? flag + "MESSAGE" : all));
  if (!text) return ["ask", "빈 명령"];
  if (text.length > 4000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/.test(text)) return ["ask", "너무 길거나 숨은 문자가 있는 명령"];
  // `^` and backticks can split a word so that it slips past the patterns below; check the joined text as well.
  for (const t of new Set([text, text.replace(/[\^`]/g, ""), text.replace(/["'^`]/g, "")]))
    for (const [pattern, why] of ALWAYS_ASK) if (pattern.test(t)) return ["ask", why];
  if (FETCH.test(text)) {
    const urls = text.match(/https?:\/\/[^\s"']+|\b(?:localhost|127\.0\.0\.1)[:/][^\s"']*/gi) || [];
    if (!urls.length || !urls.every((u) => LOCAL_URL.test(u))) return ["ask", "네트워크로 보내거나 받는 명령"];
  }
  if (looksOnly(text, cwd, workspaces)) return ["approve", "보기만 하는 명령"];
  return ["review", ""];
}

/** True for plain commands that only read inside the project, also when joined by && ; or |. */
function looksOnly(text, cwd, workspaces) {
  const parts = text.split(/\s*(&&|;|\|)\s*/); // command, joiner, command, joiner, ...
  return parts.every((part, i) => i % 2 === 1 || looksOnlyPart(part, parts[i - 1] === "|" ? parts[i - 2] : null, cwd, workspaces));
}

/** `source` is the command whose output is piped into this one, or null. */
function looksOnlyPart(text, source, cwd, workspaces) {
  if (!/^[\w .,:=@+*\/\\-]+$/.test(text)) return false; // no quotes, variables, redirects or other joiners
  const [name, ...args] = text.trim().split(/\s+/);
  // cmd.exe prefers a file of the same name in the current folder.
  if (cwd && ["", ".exe", ".cmd", ".bat", ".com", ".ps1"].some((e) => fs.existsSync(path.join(cwd, name + e)))) return false;
  if (VERSION.test(text)) return true;
  if (!inside(cwd, workspaces)) return false;
  const values = args.flatMap((a) => a.split(","));
  if (values.some((v) => /(^|[\\/=:])\.\.([\\/]|$)|^[a-z]:|^\\|^\/.*\//i.test(v))) return false; // stays in the project
  if (/^git$/i.test(name)) {
    const [sub, ...rest] = args[0] === "--no-pager" ? args.slice(1) : args;
    if (/^(branch|remote|tag)$/.test(sub || "")) return rest.every((a) => /^(-a|-v|-vv|-r|-l|--list|--all|--show-current)$/.test(a));
    return GIT_LOOK.test(sub || "") && rest.every((a) => !a.startsWith("-") || GIT_OPTION.test(a));
  }
  if (values.some((v) => /^\w+:/.test(v))) return false; // Env:, HKLM:, Cert: and other PowerShell drives
  if (/^(cd|set-location)$/i.test(name)) return args.length === 1 && !args[0].startsWith("-");
  if (args.some((a) => a.startsWith("/") && !/^\/[a-z0-9-]{1,3}$/i.test(a))) return false;
  if (LIST.test(name) || LOOK.test(name)) return true;
  // File contents: only files named one by one. A wildcard or a piped file list could include secrets.
  if (READ.test(name)) return source === null && args.length > 0 && !text.includes("*");
  if (SEARCH.test(name)) return !text.includes("*") && !(source && LIST.test(source.trim().split(/\s+/)[0]));
  if (/^sort$/i.test(name) && args.some((a) => /^[-/]o/i.test(a))) return false; // sort /o writes a file
  return source !== null && FILTER.test(name);
}

/** Environment for agy: without what the desktop app set for its own backend. Relay, certificate and company settings stay. */
function agyEnv() {
  const kept = Object.entries(process.env).filter(([k]) => !/^(ANTIGRAVITY_|AGY_(REQUIRE|BROWSER)_|ELECTRON_|CHROME_DEVTOOLS_)/i.test(k));
  return { ...Object.fromEntries(kept), AUTO_REVIEW_CHILD: "1", AGY_CLI_DISABLE_AUTO_UPDATE: "true" };
}

const reviews = []; // conversations made by the reviewer in this run

/** Each review is saved as a conversation of about 400 KB. Remove exactly those, after the answer is out. */
function forgetReviews() {
  if (!reviews.length) return;
  for (const fd of [1, 2]) try { fs.closeSync(fd); } catch { /* already closed */ } // so that Antigravity never waits for the cleanup
  spawn(AGY, ["conversations", "clean", "--yes", ...reviews], { cwd: os.tmpdir(), env: agyEnv(), detached: true, stdio: "ignore", windowsHide: true }).on("error", () => {}).unref();
}

/** Ask the reviewer agent. Resolves to ["approve" | "ask", reason], or null when there is no clear answer. */
function review(input) {
  const deadline = Date.now() + REVIEW_MS;
  const dir = path.join(os.tmpdir(), "agy-auto-review"); // empty folder: no project rules reach the reviewer
  fs.mkdirSync(dir, { recursive: true });
  const ask = (extra) => new Promise((resolve) => {
    const args = ["-p", JSON.stringify(input), "--agent", "auto-reviewer", "--output-format", "json", "--disable-slash-commands", ...extra];
    execFile(AGY, args, { cwd: dir, env: agyEnv(), timeout: Math.max(1, deadline - Date.now()), maxBuffer: 1 << 20, windowsHide: true }, (error, stdout) => {
      try {
        const run = JSON.parse(stdout);
        if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(run.conversation_id)) reviews.push(run.conversation_id);
        const answer = JSON.parse(run.response.trim().replace(/^```(?:json)?\s*|\s*```$/g, "")); // the whole answer must be the object
        if (run.status === "SUCCESS" && (answer.verdict === "approve" || answer.verdict === "ask")) return resolve([answer.verdict, String(answer.reason || "").slice(0, 200)]);
      } catch { /* no clear answer */ }
      resolve(error && !error.killed && error.code !== "ENOENT" ? "failed" : null);
    }).stdin?.end();
  });
  // Some models have no "low" effort; then ask once more with the default.
  return ask(["--effort", "low"]).then((r) => (r === "failed" ? ask([]) : r)).then((r) => (Array.isArray(r) ? r : null));
}

function log(verdict, by, started, command) {
  try {
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1e6) fs.renameSync(LOG, LOG + ".old");
    fs.appendFileSync(LOG, `${new Date().toISOString()}\t${verdict}\t${by}\t${Date.now() - started}ms\t${JSON.stringify(command.slice(0, 500))}\n`);
  } catch { /* the log is only for reading back later */ }
}

async function main() {
  const started = Date.now();
  const event = JSON.parse(fs.readFileSync(0, "utf8"));
  const command = String(event.toolCall?.args?.CommandLine ?? "");
  if (process.env.AUTO_REVIEW_CHILD) return { decision: "deny", reason: "The reviewer does not run commands." };
  const workspaces = event.workspacePaths || [];
  let [verdict, reason] = classify(command, event.cwd, workspaces);
  let by = "rule";
  if (verdict === "review") {
    by = "reviewer";
    [verdict, reason] = (await review({ command, cwd: event.cwd, workspace: workspaces, userRequest: String(event.lastUserInput || "").slice(0, 1500) })) || ["none", "자동 검토를 하지 못했습니다"];
  }
  log(verdict, by, started, command);
  if (verdict === "approve") return { decision: "auto_approve", reason: `자동 승인: ${reason}` };
  if (verdict === "ask") return { decision: "ask", reason: `확인 필요: ${reason}` };
  return { reason }; // no decision: Antigravity's own rules decide, as without this hook
}

if (require.main === module) {
  main()
    .catch((e) => (log("none", `error: ${e.message}`, Date.now(), ""), {}))
    .then((out) => {
      fs.writeSync(1, JSON.stringify(out) + "\n"); // process.stdout can fail inside the desktop app's Node.js
      forgetReviews();
    });
}
module.exports = { classify };
