import { existsSync, globSync, readFileSync } from 'node:fs';
import { posix, matchesGlob, relative } from 'node:path';
import { isBuiltin } from 'node:module';

const allowed = {
  core: [],
  archive: ['core'],
  renderer: ['core'],
  player: ['renderer', 'core'],
  converter: ['core'],
  cli: ['converter', 'core'],
};
function permits(file, spec) {
  if (file === 'apps/editor/src/main.ts' && ['electron', 'node:fs/promises'].includes(spec)) return true;
  const [group, owner] = file.split('/');
  const node = (group === 'packages' && owner === 'cli') || file === 'packages/core/src/node.ts';
  if (isBuiltin(spec)) return node;
  if (spec === 'saxes') return file === 'packages/core/src/node.ts';
  if (!spec.startsWith('.') && !spec.startsWith('@karaxml/')) return false;
  const path = spec.startsWith('.')
    ? posix.join(posix.dirname(file), spec)
    : spec.replace(/^@karaxml\//, 'packages/');
  const [root, target, ...parts] = path.split('/');
  if (path === 'apps/editor/src/main.ts' || path === 'apps/editor/src/main.js') return false;
  if (root === group && owner === target && spec.startsWith('.')) {
    if (owner === 'core' && /^(src|dist)\/(node|browser)(\.|$)/.test(parts.join('/'))) return false;
    return parts[0] === 'src';
  }
  if (
    root !== 'packages' ||
    !(group === 'apps'
      ? ['core', 'renderer', 'player', 'converter'].includes(target)
      : allowed[owner]?.includes(target))
  )
    return false;
  const entry = parts
    .join('/')
    .replace(/^dist\//, '')
    .replace(/\.js$/, '');
  return (
    !entry ||
    entry === 'index' ||
    (target === 'core' && owner !== 'converter' && entry === (node ? 'node' : 'browser'))
  );
}

export const imports = {
  meta: {
    schema: [],
    messages: { blocked: 'Forbidden dependency {{name}} in {{file}}. See docs/architecture.md.' },
  },
  create(context) {
    const file = relative(context.cwd, context.filename).replaceAll('\\', '/');
    function check(node) {
      const name = node.source?.value ?? node.arguments?.[0]?.value;
      if (typeof name !== 'string' || !permits(file, name))
        context.report({ node, messageId: 'blocked', data: { name: String(name), file } });
    }
    return {
      ImportDeclaration: check,
      ExportAllDeclaration: check,
      ExportNamedDeclaration(node) {
        if (node.source) check(node);
      },
      ImportExpression: check,
      "CallExpression[callee.name='require']": check,
    };
  },
};

export function contract(dir, manifest, base, tests) {
  const errors = [];
  const scripts = manifest?.scripts ?? {};
  function fail(reason) {
    errors.push(dir + '/package.json: ' + reason);
  }
  if (manifest?.private !== true) fail('private must be true');
  for (const name of ['build', 'typecheck']) if (!scripts[name]?.trim()) fail('missing ' + name + ' script');
  if (base !== '../../tsconfig.base.json')
    errors.push(dir + '/tsconfig.json: extends ../../tsconfig.base.json required');
  for (const file of tests) {
    const key = file.endsWith('/browser.mjs') ? 'test:browser' : 'test';
    const patterns =
      scripts[key]?.split(/\s+/).map((s) => s.replaceAll(/["']/g, '').replace(/^\.\//, '')) ?? [];
    if (!patterns.some((p) => matchesGlob(file, p))) fail(key + ' must register ' + file);
  }
  return errors;
}

if (import.meta.main) {
  const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined);
  const errors = [];
  for (const dir of globSync(read('package.json').workspaces)) {
    const tests = globSync(['**/*.test.{js,mjs,ts}', 'test/browser.mjs'], {
      cwd: dir,
      exclude: ['node_modules/**', 'dist/**'],
    }).map((p) => p.replaceAll('\\', '/'));
    errors.push(...contract(dir, read(dir + '/package.json'), read(dir + '/tsconfig.json')?.extends, tests));
  }
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  }
}
