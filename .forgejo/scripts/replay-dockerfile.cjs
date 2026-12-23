"use strict";

// The pull-request gate's stand-in for `docker build .` (the runner gives jobs no Docker daemon, on purpose).
// The gate's job already runs inside the release image the Dockerfile starts FROM; this script replays the
// Dockerfile's own instructions on it, in order: COPY from the checkout, ENV, WORKDIR and RUN. Every patch script is
// an exact match that fails if Outline changed, so a patch that would break the image's build fails here.
//
//   node .forgejo/scripts/replay-dockerfile.cjs <checkout> <expected FROM image>
//
// It understands only the instructions our Dockerfile uses; any other one fails the gate instead of being skipped,
// so a new kind of step is noticed. USER and --chown are ignored (the job runs as root, ownership is not checked).

const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const [checkout, expectedFrom] = process.argv.slice(2);
if (!checkout || !expectedFrom) {
  console.error("usage: replay-dockerfile.cjs <checkout> <expected FROM image>");
  process.exit(2);
}

const text = fs.readFileSync(path.join(checkout, "Dockerfile"), "utf8");
// Join continuation lines, drop comments and blank lines.
const lines = text
  .replace(/\\\r?\n/g, " ")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"));

let cwd = "/";
const env = { ...process.env };

function copy(srcs, dest) {
  const target = path.resolve(cwd, dest);
  const intoDir = dest.endsWith("/") || srcs.length > 1;
  for (const src of srcs) {
    const from = path.join(checkout, src);
    if (!fs.existsSync(from)) throw new Error(`COPY source missing: ${src}`);
    if (fs.statSync(from).isDirectory()) {
      // Docker copies a directory's contents, not the directory itself.
      fs.mkdirSync(target, { recursive: true });
      fs.cpSync(from, target, { recursive: true });
    } else {
      const to = intoDir ? path.join(target, path.basename(src)) : target;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
    }
  }
}

for (const line of lines) {
  const [instr, ...rest] = line.split(/\s+/);
  const args = line.slice(instr.length).trim();
  switch (instr.toUpperCase()) {
    case "FROM":
      if (args !== expectedFrom) {
        throw new Error(`Dockerfile is FROM ${args}, the gate runs in ${expectedFrom}: update .forgejo/workflows/gate.yml`);
      }
      break;
    case "USER":
      break;
    case "WORKDIR":
      cwd = path.resolve(cwd, args);
      fs.mkdirSync(cwd, { recursive: true });
      break;
    case "ENV": {
      const m = args.match(/^([A-Za-z_][A-Za-z0-9_]*)=(?:"(.*)"|(\S*))$/);
      if (!m) throw new Error(`ENV form not understood: ${line}`);
      env[m[1]] = m[2] ?? m[3];
      break;
    }
    case "COPY": {
      const parts = rest.filter((p) => !p.startsWith("--chown="));
      if (parts.some((p) => p.startsWith("--"))) throw new Error(`COPY flag not understood: ${line}`);
      copy(parts.slice(0, -1), parts[parts.length - 1]);
      break;
    }
    case "RUN":
      console.log(`\n==> RUN ${args}`);
      execSync(args, { cwd, env, stdio: "inherit", shell: "/bin/sh" });
      break;
    default:
      throw new Error(`Dockerfile instruction not replayed by the gate: ${line}`);
  }
  if (instr.toUpperCase() !== "RUN") console.log(`--> ${line}`);
}

console.log("\nThe Dockerfile replayed on the release image: every patch matched.");
