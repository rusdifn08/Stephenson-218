import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_MAX_MB = 18;
const args = process.argv.slice(2);
const fileIdx = args.indexOf('--file');
const targetFile =
  fileIdx >= 0 && args[fileIdx + 1]
    ? path.resolve(args[fileIdx + 1])
    : path.resolve(process.cwd(), 'target', 'release', process.platform === 'win32' ? 'omniforge-app.exe' : 'omniforge-app');

const maxIdx = args.indexOf('--max-mb');
const maxMb = maxIdx >= 0 && args[maxIdx + 1] ? Number(args[maxIdx + 1]) : DEFAULT_MAX_MB;

if (!fs.existsSync(targetFile)) {
  console.error(`[FAIL] Binary not found: ${targetFile}`);
  process.exit(1);
}

const bytes = fs.statSync(targetFile).size;
const sizeMb = bytes / (1024 * 1024);

console.log('=== OmniForge Binary Size Budget Gate ===');
console.log(`Target : ${targetFile}`);
console.log(`Size   : ${sizeMb.toFixed(2)} MB (${bytes.toLocaleString('en-US')} bytes)`);
console.log(`Budget : < ${maxMb} MB`);

if (sizeMb > maxMb) {
  console.error(`[FAIL] Binary exceeds budget by ${(sizeMb - maxMb).toFixed(2)} MB`);
  process.exit(1);
}
console.log(`[PASS] ${(maxMb - sizeMb).toFixed(2)} MB remaining under budget.`);
