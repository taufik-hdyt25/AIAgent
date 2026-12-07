import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('web UI serves the public folder next to the source, never a stale PUBLIC_DIR copy', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-ui-'));
  try {
    const staleDir = path.join(dir, 'stale-public');
    await mkdir(staleDir, { recursive: true });
    await mkdir(path.join(dir, 'data'));
    await writeFile(path.join(staleDir, 'index.html'), '<h2>3. Akun AIconnect</h2>');
    const moduleUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { createWebServer } = await import(${JSON.stringify(moduleUrl)});
      const server = createWebServer();
      await new Promise(done => server.listen(0, '127.0.0.1', done));
      const base = 'http://127.0.0.1:' + server.address().port;
      try {
        const html = await (await fetch(base + '/index.html')).text();
        assert.equal(html.includes('Akun AIconnect'), false);
        assert.equal(html.includes('piAuthSection'), true);
      } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir,
      env: {
        ...process.env,
        HOME: dir,
        ENV_FILE: path.join(dir, '.env'),
        PUBLIC_DIR: staleDir,
        WEB_AUTH_PASS: '',
        PI_PROVIDER: 'openai-codex',
      },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
