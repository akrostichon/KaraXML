import { execFileSync } from 'node:child_process';
import { cpSync, globSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import root from '../package.json' with { type: 'json' };

// Keep workspace symlinks inside the disposable checkout.
const cwd = mkdtempSync(join(tmpdir(), 'karaxml-'));
function npm(...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: 'inherit' });
}
try {
  for (const name of ['packages', 'apps', 'package.json', 'package-lock.json', 'tsconfig.base.json'])
    cpSync(name, join(cwd, name), {
      recursive: true,
      filter: (file) => !['node_modules', 'dist'].includes(basename(file)),
    });
  npm('ci', '--offline', '--no-audit');
  const dirs = globSync(root.workspaces, { cwd });
  for (const dir of dirs) {
    for (const workspace of dirs) rmSync(join(cwd, workspace, 'dist'), { force: true, recursive: true });
    npm('run', 'build', '--workspace', dir);
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
