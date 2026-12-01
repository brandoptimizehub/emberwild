// Takes the entry's screenshots: opens each scene in shots.json in headless Chrome at 1280x720
// against a running `node serve.ts`, saves the PNG, and re-encodes it as a JPEG under the 256 KiB cap
// with ffmpeg. Usage: node tools/capture-shots.mjs [chrome path]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const chrome = process.argv[2] ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const shots = JSON.parse(readFileSync('shots.json', 'utf8'));
mkdirSync('screenshots', { recursive: true });
const MAX = 256 * 1024;

for (const { name, query } of shots) {
  const png = join(tmpdir(), `emberwild-${name}.png`);
  execFileSync(chrome, [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,720',
    '--virtual-time-budget=3000', '--autoplay-policy=no-user-gesture-required',
    `--screenshot=${png}`, `http://localhost:8080/${query}`,
  ], { stdio: 'ignore' });
  const out = join('screenshots', name);
  // Best quality that still fits the cap.
  for (const q of [2, 3, 4, 5, 6, 8]) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-q:v', String(q), out]);
    if (statSync(out).size <= MAX) break;
  }
  rmSync(png);
  console.log(`${out}: ${statSync(out).size} bytes`);
}
