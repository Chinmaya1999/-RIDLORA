// Starts the API, storefront and admin together. Ctrl+C stops all three.
import { spawn, spawnSync } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const build = spawnSync(npm, ['run', 'build:packages'], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

// Each server gets its own process group so that stopping also stops its children.
const children = ['api', 'storefront', 'admin'].map((name) =>
  spawn(npm, ['run', 'dev', '-w', `@platform/${name}`], { stdio: 'inherit', detached: true }),
);

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      // already exited
    }
  }
  process.exitCode = code;
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
for (const child of children) child.on('exit', (code) => stop(code ?? 1));
