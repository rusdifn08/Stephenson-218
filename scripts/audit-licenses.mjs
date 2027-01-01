import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];
const warnings = [];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function listSubdirs(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => path.join(dir, d.name));
}

// 1. Check JS/TS package.json files for blocked packages (@univerjs-pro/*) and license sanity
const pkgDirs = [
  ...listSubdirs(path.join(root, 'apps')),
  ...listSubdirs(path.join(root, 'packages')),
];

for (const dir of pkgDirs) {
  const pkgPath = path.join(dir, 'package.json');
  if (!fs.existsSync(pkgPath)) continue;
  const pkg = readJson(pkgPath);
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
    ...(pkg.optionalDependencies || {}),
  };
  for (const depName of Object.keys(allDeps)) {
    if (depName.startsWith('@univerjs-pro/')) {
      errors.push(`Blocked proprietary package '${depName}' found in ${path.relative(root, pkgPath)}`);
    }
  }
}

// 2. Check Rust Cargo.toml workspace & crates declare MIT OR Apache-2.0
const cargoFiles = [
  path.join(root, 'Cargo.toml'),
  ...listSubdirs(path.join(root, 'crates')).map((d) => path.join(d, 'Cargo.toml')),
  path.join(root, 'apps', 'omniforge-app', 'src-tauri', 'Cargo.toml'),
];

for (const cargoPath of cargoFiles) {
  if (!fs.existsSync(cargoPath)) continue;
  const content = fs.readFileSync(cargoPath, 'utf8');
  const hasWorkspaceLicense = /license\s*=\s*"MIT OR Apache-2\.0"/.test(content);
  const inheritsWorkspace = /license\.workspace\s*=\s*true/.test(content);
  if (!hasWorkspaceLicense && !inheritsWorkspace) {
    errors.push(`Missing Opsi B license ('MIT OR Apache-2.0' or workspace inherit) in ${path.relative(root, cargoPath)}`);
  }
}

// 3. Check deny.toml does not allow GPL/AGPL/LGPL
const denyPath = path.join(root, 'deny.toml');
if (fs.existsSync(denyPath)) {
  const denyText = fs.readFileSync(denyPath, 'utf8');
  if (/"(GPL|AGPL|LGPL)[^"]*"/i.test(denyText)) {
    errors.push('deny.toml must NOT allow GPL/AGPL/LGPL licenses under Opsi B.');
  }
} else {
  warnings.push('deny.toml not found at repository root.');
}

// 4. Ensure no storytold docs/brand trademark assets leaked into public frontend
const publicDir = path.join(root, 'apps', 'omniforge-app', 'public');
function scanForBrandDir(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full.replaceAll('\\', '/').toLowerCase().includes('docs/brand')) {
        errors.push(`Potential trademark asset folder leaked: ${path.relative(root, full)}`);
      }
      scanForBrandDir(full);
    }
  }
}
scanForBrandDir(publicDir);

console.log('=== OmniForge Opsi B (MIT OR Apache-2.0) License Audit ===');
if (warnings.length > 0) {
  for (const w of warnings) console.log(`[WARN] ${w}`);
}
if (errors.length > 0) {
  for (const e of errors) console.error(`[FAIL] ${e}`);
  process.exit(1);
}
console.log(`[PASS] Checked ${pkgDirs.length} JS packages, ${cargoFiles.length} Cargo manifests, deny.toml, and public assets.`);
