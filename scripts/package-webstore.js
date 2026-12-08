import { execFileSync } from "child_process";
import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const manifestPath = path.join(projectRoot, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const version = manifest.version || "1.5.0";
const zipName = `FlowZero-ChromeWebStore-v${version}.zip`;
const zipPath = path.join(projectRoot, zipName);

console.log(`[FlowZero WebStore Packager] Building store-ready archive for v${version}...`);

const runtimeItems = ["manifest.json", "_locales", "assets", "lib", "popup", "scripts"];
for (const item of runtimeItems) {
  const fullPath = path.join(projectRoot, item);
  if (!fs.existsSync(fullPath)) {
    console.error(`[Error] Missing runtime item: ${item}`);
    process.exit(1);
  }
}

const EXCLUDED_FILES = new Set([
  ".DS_Store",
  "Thumbs.db",
  "scripts/package-webstore.js",
  "lib/bot-avatar.js"
]);

function shouldExclude(relPosix) {
  const base = path.posix.basename(relPosix);
  if (EXCLUDED_FILES.has(base) || EXCLUDED_FILES.has(relPosix)) {
    return true;
  }
  if (relPosix.startsWith("scripts/") && /^qa-.*\.m?js$/i.test(base)) {
    return true;
  }
  return false;
}

function copyFiltered(src, dest, relPosix) {
  if (shouldExclude(relPosix)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      const nextRel = relPosix ? `${relPosix}/${entry}` : entry;
      copyFiltered(path.join(src, entry), path.join(dest, entry), nextRel);
    }
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function collectManifestPaths(m) {
  const files = new Set();
  if (m.icons) {
    Object.values(m.icons).forEach((p) => p && files.add(p));
  }
  if (m.action?.default_popup) files.add(m.action.default_popup);
  if (m.action?.default_icon) {
    if (typeof m.action.default_icon === "string") files.add(m.action.default_icon);
    else Object.values(m.action.default_icon).forEach((p) => p && files.add(p));
  }
  if (m.background?.service_worker) files.add(m.background.service_worker);
  if (Array.isArray(m.content_scripts)) {
    for (const cs of m.content_scripts) {
      if (Array.isArray(cs.js)) cs.js.forEach((p) => files.add(p));
      if (Array.isArray(cs.css)) cs.css.forEach((p) => files.add(p));
    }
  }
  if (Array.isArray(m.web_accessible_resources)) {
    for (const war of m.web_accessible_resources) {
      if (Array.isArray(war.resources)) war.resources.forEach((p) => files.add(p));
    }
  }
  if (m.default_locale) {
    files.add(path.posix.join("_locales", m.default_locale, "messages.json"));
  }
  return Array.from(files);
}

const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), "flowzero-pkg-"));

try {
  for (const item of runtimeItems) {
    copyFiltered(path.join(projectRoot, item), path.join(stagingDir, item), item);
  }

  for (const rel of collectManifestPaths(manifest)) {
    const stagedFile = path.join(stagingDir, rel);
    if (!fs.existsSync(stagedFile)) {
      console.error(`[Error] Manifest runtime file missing from staging: ${rel}`);
      process.exit(1);
    }
  }

  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  if (process.platform === "win32") {
    const srcEscaped = stagingDir.replace(/'/g, "''");
    const dstEscaped = zipPath.replace(/'/g, "''");
    execFileSync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `$ProgressPreference = 'SilentlyContinue'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${srcEscaped}', '${dstEscaped}', [System.IO.Compression.CompressionLevel]::Optimal, $false)`
      ],
      { cwd: projectRoot, stdio: "inherit" }
    );
  } else {
    execFileSync("zip", ["-r", zipPath, "."], { cwd: stagingDir, stdio: "inherit" });
  }

  const stats = fs.statSync(zipPath);
  const sha256 = crypto
    .createHash("sha256")
    .update(fs.readFileSync(zipPath))
    .digest("hex")
    .toUpperCase();

  console.log(`\nChrome Web Store ZIP package created successfully.`);
  console.log(`Filename: ${zipName}`);
  console.log(`File Size: ${(stats.size / 1024).toFixed(2)} KB (${stats.size} bytes)`);
  console.log(`SHA256: ${sha256}`);
  console.log(`Path: ${zipPath}\n`);
} catch (err) {
  console.error(`[Error] Packaging failed:`, err.message);
  process.exit(1);
} finally {
  fs.rmSync(stagingDir, { recursive: true, force: true });
}
