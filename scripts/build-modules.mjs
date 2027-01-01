import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const moduleFlagIndex = args.indexOf('--module');
const moduleName = moduleFlagIndex >= 0 ? args[moduleFlagIndex + 1] : null;

if (!moduleName) {
  console.error('Usage: node scripts/build-modules.mjs --module <omni-tools>');
  process.exit(1);
}

const root = process.cwd();
const modDir = path.join(root, 'modules', moduleName);
if (!fs.existsSync(modDir)) {
  console.error(`Submodule directory not found: ${modDir}`);
  process.exit(1);
}

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

console.log(`[1/3] Installing isolated dependencies in modules/${moduleName}...`);
const install = spawnSync(npmCmd, ['install', '--no-audit', '--no-fund'], {
  cwd: modDir,
  stdio: 'inherit',
  shell: isWin,
});
if (install.status !== 0) process.exit(install.status ?? 1);

console.log(`[2/3] Building modules/${moduleName} with relative base path...`);
const build = spawnSync(npmCmd, ['run', 'build', '--', '--base=./'], {
  cwd: modDir,
  stdio: 'inherit',
  shell: isWin,
});
if (build.status !== 0) process.exit(build.status ?? 1);

const srcDist = path.join(modDir, 'dist');
if (!fs.existsSync(srcDist)) {
  console.error(`Expected build output not found at ${srcDist}`);
  process.exit(1);
}

const targetRoots = [path.join(root, 'packs', moduleName)];
if (isWin && process.env.LOCALAPPDATA) {
  targetRoots.push(path.join(process.env.LOCALAPPDATA, 'OmniForge', 'packs', moduleName));
}

console.log('[3/3] Publishing static asset pack...');
for (const dst of targetRoots) {
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(srcDist, dst, { recursive: true });
  console.log(`  -> Published to ${dst}`);
}
console.log(`[DONE] ${moduleName} ready for omniforge-pack://${moduleName}/`);
