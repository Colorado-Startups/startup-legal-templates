// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));

function runPackDryRun() {
  const stdout = execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: new URL("..", import.meta.url),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const parsed = JSON.parse(stdout);
  const entry = Array.isArray(parsed)
    ? parsed[0]
    : parsed?.[pkg.name] ?? Object.values(parsed ?? {})[0];
  assert.ok(entry && Array.isArray(entry.files), "expected pack entry with files array");
  return new Set(entry.files.map((item) => item.path));
}

function collectExportPaths(exportsField) {
  const targets = new Set();
  for (const [, spec] of Object.entries(exportsField)) {
    if (typeof spec === "string") {
      targets.add(spec.replace(/^\.\//, ""));
      continue;
    }
    assert.equal(typeof spec, "object");
    for (const value of Object.values(spec)) {
      if (typeof value === "string") {
        targets.add(value.replace(/^\.\//, ""));
      }
    }
  }
  return targets;
}

test("npm pack tarball includes every export target and dual-license file without leaks", () => {
  const packed = runPackDryRun();

  const exportTargets = collectExportPaths(pkg.exports);
  assert.ok(exportTargets.size >= 16, `expected js + d.ts targets for all exports, got ${exportTargets.size}`);
  for (const target of exportTargets) {
    assert.ok(packed.has(target), `missing export target in tarball: ${target}`);
  }

  const requiredFiles = [
    "package.json",
    "LICENSE",
    "templates/LICENSE",
    "bundled-forms.md",
    "docs/legal/product-notices.md",
    "docs/checklist/baseline.toml",
    "CHANGELOG.md",
    "README.md",
    "SECURITY.md",
    "THREAT-MODEL.md",
    "llms.txt",
  ];
  for (const file of requiredFiles) {
    assert.ok(packed.has(file), `missing required file in tarball: ${file}`);
  }

  const forbiddenPrefixes = ["test/", ".github/", "tools/", ".git/", "templates/held-back/"];
  const forbiddenPatterns = [/\.env($|\.)/i, /\.key$/i, /\.pem$/i];
  for (const path of packed) {
    for (const prefix of forbiddenPrefixes) {
      assert.equal(path.startsWith(prefix), false, `forbidden directory leaked into tarball: ${path}`);
    }
    for (const pattern of forbiddenPatterns) {
      assert.equal(pattern.test(path), false, `forbidden secret-like file leaked into tarball: ${path}`);
    }
  }
});

test("package.json publish metadata and lockfile version match", () => {
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
  assert.equal(pkg.publishConfig?.access, "public");
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages?.[""]?.version, pkg.version);
  assert.ok(pkg.files.includes("CHANGELOG.md"));
});
