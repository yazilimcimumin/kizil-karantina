import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distIndex = path.join(rootDir, 'dist', 'index.html');
const forceBuild = process.argv.includes('--build');

if (forceBuild || !existsSync(distIndex)) {
  console.log('\x1b[33m[KIZIL KARANTİNA]\x1b[0m İstemci paketi derleniyor (vite build)...');
  const isWin = process.platform === 'win32';
  const result = spawnSync(isWin ? 'npx.cmd' : 'npx', ['vite', 'build'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: isWin
  });
  if (result.status !== 0) {
    console.error('\x1b[31m[HATA]\x1b[0m Derleme başarısız oldu.');
    process.exit(result.status ?? 1);
  }
}

await import('../server/index.js');
