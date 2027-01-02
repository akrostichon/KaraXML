import { app, BrowserWindow, protocol, session } from 'electron';
import { readFile } from 'node:fs/promises';
import { allowed, asset, home } from './policy.ts';

app.enableSandbox();
protocol.registerSchemesAsPrivileged([
  { scheme: 'kara', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);
app.on('window-all-closed', () => app.quit());

void app
  .whenReady()
  .then(async () => {
    const isolated = session.fromPartition('editor');
    isolated.setPermissionRequestHandler((_contents, _permission, respond) => respond(false));
    isolated.setPermissionCheckHandler(() => false);
    isolated.on('will-download', (event) => event.preventDefault());
    isolated.webRequest.onBeforeRequest((request, respond) => {
      respond({ cancel: !allowed(request.url, request.resourceType) });
    });
    isolated.protocol.handle('kara', async (request) => {
      const name = asset(request.url);
      if (!name) return new Response(null, { status: 404 });
      const html = name === 'index.html';
      const file = new URL(html ? '../index.html' : './renderer.js', import.meta.url);
      return new Response(await readFile(file, 'utf8'), {
        headers: {
          'Content-Type': html ? 'text/html; charset=utf-8' : 'text/javascript',
          'Content-Security-Policy':
            "default-src 'none'; script-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        },
      });
    });

    const window = new BrowserWindow({
      webPreferences: {
        session: isolated,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        devTools: false,
      },
    });
    window.removeMenu();
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-frame-navigate', (event) => event.preventDefault());
    window.webContents.on('will-attach-webview', (event) => event.preventDefault());
    await window.loadURL(home);
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
