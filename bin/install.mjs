#!/usr/bin/env node
import { mkdir, copyFile, readdir, access, constants } from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKILL_NAME = "code-performance-agent";

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith("-") ? argv[0] : "install";
const flags = new Set(argv.filter(a => a.startsWith("-")));
const isGlobal = flags.has("--global") || flags.has("-g");
const force = flags.has("--force") || flags.has("-f");
const skillOnly = flags.has("--skill-only");
const agentsOnly = flags.has("--agents-only");

if (flags.has("--help") || flags.has("-h") || cmd === "help") {
  printHelp();
  process.exit(0);
}
if (flags.has("--version") || flags.has("-v") || cmd === "version") {
  const pkg = await import(join(PKG_ROOT, "package.json"), { with: { type: "json" } });
  console.log(pkg.default.version);
  process.exit(0);
}

if (cmd !== "install") {
  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

const targetRoot = isGlobal
  ? join(homedir(), ".claude")
  : join(process.cwd(), ".claude");

const agentsDir   = join(targetRoot, "agents");
const commandsDir = join(targetRoot, "commands");
const skillDir    = join(targetRoot, "skills", SKILL_NAME);

const results = { copied: [], skipped: [], errors: [] };

async function ensureDir(d) { await mkdir(d, { recursive: true }); }
async function exists(p)    { try { await access(p, constants.F_OK); return true; } catch { return false; } }

async function copy(src, dst, label) {
  await ensureDir(dirname(dst));
  if (!force && await exists(dst)) {
    results.skipped.push(label);
    return;
  }
  try {
    await copyFile(src, dst);
    results.copied.push(label);
  } catch (e) {
    results.errors.push(`${label}: ${e.message}`);
  }
}

async function copyDir(srcDir, dstDir, labelPrefix) {
  const entries = await readdir(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(".md")) {
      await copy(join(srcDir, entry.name), join(dstDir, entry.name), `${labelPrefix}/${entry.name}`);
    }
  }
}

// 1. SKILL.md → .claude/skills/code-performance-agent/SKILL.md
if (!agentsOnly) {
  await copy(join(PKG_ROOT, "SKILL.md"), join(skillDir, "SKILL.md"), "skills/code-performance-agent/SKILL.md");
}

// 2. Agent definitions → .claude/agents/
// 3. Slash command → .claude/commands/scan-code.md
if (!skillOnly) {
  await copyDir(join(PKG_ROOT, ".claude", "agents"),   agentsDir,   "agents");
  await copy(
    join(PKG_ROOT, ".claude", "commands", "scan-code.md"),
    join(commandsDir, "scan-code.md"),
    "commands/scan-code.md"
  );
}

// Report
const scope = isGlobal ? "~/.claude" : "./.claude";
console.log(`\ncode-performance-agent installed → ${scope}`);
if (results.copied.length)  console.log(`  copied  (${results.copied.length}): ${results.copied.join(", ")}`);
if (results.skipped.length) console.log(`  skipped (${results.skipped.length}, already present — re-run with --force to overwrite): ${results.skipped.join(", ")}`);
if (results.errors.length)  {
  console.error(`  errors  (${results.errors.length}):`);
  for (const e of results.errors) console.error(`    - ${e}`);
  process.exit(1);
}

console.log(`\nNext: open Claude Code in this repo and try:`);
console.log(`  /scan-code                     # whole repo`);
console.log(`  /scan-code src/api             # one folder`);
console.log(`  /scan-code server.js utils.js  # specific files`);
console.log(`Or ask in natural language: "audit this codebase for perf and security issues".\n`);

function printHelp() {
  console.log(`
code-performance-agent — tiered code audit for Claude Code

USAGE
  npx @rgadda/code-performance-agent install [options]
  npx @rgadda/code-performance-agent help
  npx @rgadda/code-performance-agent version

OPTIONS
  -g, --global       Install to ~/.claude/ (available in every repo)
  -f, --force        Overwrite existing files (default: skip)
      --skill-only   Install only the SKILL.md (skip agents + slash command)
      --agents-only  Install only agents + slash command (skip SKILL.md)
  -h, --help         Show this help
  -v, --version      Print version

EXAMPLES
  # Project install (the usual case)
  npx @rgadda/code-performance-agent install

  # Install globally so /scan-code works everywhere
  npx @rgadda/code-performance-agent install --global

  # Overwrite a prior install
  npx @rgadda/code-performance-agent install --force
`.trim());
}
