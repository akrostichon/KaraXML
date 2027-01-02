import { _electron as electron } from 'playwright-core';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const path = resolve(process.argv[2]);
for (let run = 1; run <= 2; run++) {
  const app = await electron.launch({ chromiumSandbox: true, args: ['dist/main.js'], timeout: 15000 });
  try {
    const page = await app.firstWindow();
    await page.waitForURL('kara://editor/');
    await page.context().setOffline(true);
    await page.reload();
    assert.equal(await page.title(), 'KaraXML Editor');
    for (const url of ['file:///C:/Windows/win.ini', 'kara://editor/main.js', 'https://example.invalid/']) {
      assert.equal(
        await page.evaluate(async (target) => {
          try {
            await fetch(target);
            return false;
          } catch {
            return true;
          }
        }, url),
        true,
      );
    }
    assert.equal(await page.evaluate(() => typeof globalThis.require), 'undefined');
    assert.equal(await page.locator('input').inputValue(), '');
    await page.locator('input').setInputFiles(path);
    await page.locator('audio').evaluate((audio) => audio.play());
    await page.waitForFunction(() => parseInt(globalThis.document.querySelector('output').value) > 500);
    console.log(run, await page.locator('output').textContent());
    await page.locator('audio').evaluate((audio) => {
      audio.pause();
      audio.currentTime = 2;
    });
    await page.waitForFunction(
      () => Math.abs(parseInt(globalThis.document.querySelector('output').value) - 2000) <= 1,
    );
  } finally {
    await app.close();
  }
}
