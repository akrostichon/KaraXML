import test from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';
import { contract } from './contracts.mjs';

// Synthetic snippets must not be replaced by cached on-disk project sources in CI.
const eslint = new ESLint({
  overrideConfig: { languageOptions: { parserOptions: { disallowAutomaticSingleRunInference: true } } },
});
for (const [filePath, code, rule] of [
  ['core/src/model.ts', 'void document.title', 'no-restricted-globals'],
  ['core/src/model.ts', 'new Audio()', 'no-restricted-globals'],
  ['core/src/model.ts', 'Date.now()', 'no-restricted-globals'],
  ['core/src/model.ts', 'globalThis.performance.now()', 'no-restricted-globals'],
  ['core/src/browser.ts', 'new DOMParser()', null],
  ['core/src/node.ts', "import 'saxes'", null],
  ['renderer/src/index.ts', "import '@karaxml/player'", 'architecture/import'],
  ['renderer/src/index.ts', "export * from '../../player/dist/index.js'", 'architecture/import'],
  ['converter/src/index.ts', "await import('fs/promises')", 'architecture/import'],
  ['converter/src/index.ts', "import '@karaxml/core/browser'", 'architecture/import'],
  ['player/src/index.ts', "import 'node:path'", 'architecture/import'],
  ['player/src/index.ts', "import '@karaxml/archive'", 'architecture/import'],
  ['archive/src/index.ts', "import '@karaxml/core/browser'", null],
  ['core/src/index.ts', "import './node.ts'", 'architecture/import'],
  ['renderer/src/index.ts', "import '@karaxml/core/node'", 'architecture/import'],
  ['renderer/src/index.ts', "import '@karaxml/core'", null],
])
  test(filePath + ' ' + code, async () => {
    const [result] = await eslint.lintText(code, { filePath: 'packages/' + filePath });
    assert.deepEqual(
      result.messages.map((m) => m.ruleId),
      rule ? [rule] : [],
    );
  });
test('workspace diagnostics identify file and broken contract', () => {
  const scripts = { build: 'tsc', typecheck: 'tsc --noEmit', test: 'node --test test/*.test.mjs' };
  const check = (manifest, base = '../../tsconfig.base.json') =>
    contract('packages/example', manifest, base, ['test/a.test.mjs']);
  assert.deepEqual(check({ private: true, scripts }), []);
  assert.match(check(undefined).join(), /packages\/example\/package.json.*private/);
  for (const key of Object.keys(scripts))
    assert.match(check({ private: true, scripts: { ...scripts, [key]: '' } }).join(), new RegExp(key));
  assert.match(check({ private: true, scripts }, 'other').join(), /tsconfig.json.*extends/);
});

test('apps cannot import the Node CLI', async () => {
  const [result] = await eslint.lintText("import '@karaxml/cli'", { filePath: 'apps/demo/src/demo.ts' });
  assert.equal(result.messages[0]?.ruleId, 'architecture/import');
});

test('only the desktop entry imports Electron and reads bundled files', async () => {
  for (const name of ['electron', 'node:fs/promises']) {
    for (const entry of ['main', 'renderer']) {
      const [result] = await eslint.lintText(`import '${name}'`, { filePath: `apps/editor/src/${entry}.ts` });
      assert.deepEqual(
        result.messages.map((m) => m.ruleId),
        entry === 'main' ? [] : ['architecture/import'],
      );
    }
  }
});
