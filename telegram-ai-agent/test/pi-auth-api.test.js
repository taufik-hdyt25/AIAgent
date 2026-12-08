import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('Pi login APIs require an admin session, reject cross-origin writes, and never expose credentials', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-auth-api-'));
  try {
    await mkdir(path.join(dir, 'data'));
    const moduleUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { createWebServer } = await import(${JSON.stringify(moduleUrl)});
      const server = createWebServer();
      await new Promise(done => server.listen(0, '127.0.0.1', done));
      const base = 'http://127.0.0.1:' + server.address().port;
      try {
        const denied = await fetch(base + '/api/pi-auth/status');
        assert.equal(denied.status, 401);
        assert.equal((await fetch(base + '/api/pi-auth/codex-usage')).status, 401);
        const login = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'test-pass' }) });
        assert.equal(login.status, 200);
        const cookie = login.headers.get('set-cookie').split(';')[0];
        const quota = await fetch(base + '/api/pi-auth/codex-usage', { headers: { Cookie: cookie } });
        assert.equal(quota.status, 200);
        assert.equal(quota.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await quota.json(), { ok: true, state: 'not_connected' });
        const status = await fetch(base + '/api/pi-auth/status', { headers: { Cookie: cookie } });
        const data = await status.json();
        assert.equal(status.status, 200, JSON.stringify(data));
        assert(data.providers.some(p => p.id === 'openai-codex'));
        assert(!data.models.some(m => m.provider === 'openai-codex'));
        assert(data.providers.some(p => p.id === 'openai-codex' && !p.configured));
        assert(!JSON.stringify(data).includes('access') && !JSON.stringify(data).includes('refresh'));
        const csrf = await fetch(base + '/api/pi-auth/start', { method: 'POST', headers: { Cookie: cookie, Origin: 'https://evil.example', 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'openai-codex' }) });
        assert.equal(csrf.status, 403);
        const unknown = await fetch(base + '/api/pi-auth/start', { method: 'POST', headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'aiconnect' }) });
        assert.equal(unknown.status, 400);
      } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), WEB_AUTH_PASS: 'test-pass', WEB_AUTH_USER: 'admin', AICONNECT_URL: '' }, encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
