// macOS writes "._name" sidecar files on FAT/exFAT volumes; build tools can mistake them for source.
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const path = join(dir, entry.name);
    if (entry.name.startsWith('._')) rmSync(path, { force: true });
    else if (entry.isDirectory()) walk(path);
  }
}

walk(process.cwd());
