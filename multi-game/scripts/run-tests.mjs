#!/usr/bin/env node
/**
 * Zero-dependency test runner discovering and executing all `*.test.js` files under `multi-game/`.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const MULTI_GAME_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * @param {string} dir
 * @param {string[]} acc
 */
function findTestFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findTestFiles(full, acc);
    } else if (entry.isFile() && entry.name.endsWith(".test.js")) {
      acc.push(full);
    }
  }
  return acc;
}

const files = findTestFiles(MULTI_GAME_ROOT).sort();
console.log(`Running ${files.length} test files in multi-game/...`);
if (!files.length) {
  console.error("No *.test.js files found.");
  process.exit(1);
}

const res = spawnSync(process.execPath, ["--test", ...files], {
  cwd: MULTI_GAME_ROOT,
  stdio: "inherit",
});
process.exit(res.status ?? 1);
