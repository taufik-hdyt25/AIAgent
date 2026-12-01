import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('HTTP model controls preserve hidden models through refresh, provider save and reset', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-model-api-'));
  const serverUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
  try {
    await mkdir(path.join(dir, 'data'));
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await writeFile(path.join(dir, '.env'), 'PI_PROVIDER=p\nPI_MODEL=codex:one\n');
    const catalog = [{ id: 'codex:one', name: 'Codex One' }, { id: 'antigravity:two', name: 'Antigravity Two' }];
    await writeFile(path.join(dir, '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
      p: { baseUrl: 'http://gateway.test:3013/auto/v1', models: catalog },
    } }));
    const code = `
      import assert from 'node:assert/strict';
      const nativeFetch = globalThis.fetch;
      globalThis.fetch = async (url, opts) => {
        if (!String(url).startsWith('http://gateway.test:3013')) return nativeFetch(url, opts);
        if (String(url).endsWith('/auto/v1/models')) assert.equal(opts.headers.Authorization, 'Bearer test-key', 'Use the active AiConnect key, not the legacy proxy key');
        return { ok: true, status: 200, text: async () => JSON.stringify({ data: ${JSON.stringify(catalog)} }), json: async () => ({ data: ${JSON.stringify(catalog)} }) };
      };
      const { createWebServer } = await import(${JSON.stringify(serverUrl)});
      const server = createWebServer();
      await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
      const base = 'http://127.0.0.1:' + server.address().port;
      const request = async (route, payload) => {
        const res = await nativeFetch(base + route, payload === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        assert.equal(res.status, 200, JSON.stringify(data));
        assert.equal(data.ok, true, JSON.stringify(data));
        return data;
      };
      try {
        const removed = await request('/api/custom-models', { action: 'remove', modelId: 'codex:one' });
        assert.deepEqual(removed.options.map(m => m.id), ['antigravity:two']);
        const synced = await request('/api/models/sync-pi', { baseUrl: 'http://gateway.test:3013/auto/v1', apiKey: 'test-key' });
        assert.equal(synced.catalog.length, 2);
        assert.deepEqual(synced.models.map(m => m.id), ['antigravity:two']);
        const status = await request('/api/cliproxy/status');
        assert.equal(status.modelSync.synced, true);
        const settings = await request('/api/settings');
        assert.equal(settings.options.piModelCatalog.length, 2);
        assert.equal(settings.options.piModels.length, 1);
        await request('/api/pi-providers', { id: 'p', baseUrl: 'http://gateway.test:3013/auto/v1', models: ${JSON.stringify(catalog)} });
        const selected = await request('/api/pi-providers', { action: 'set-default', id: 'p' });
        assert.equal(selected.piModels.length, 1);
        await request('/api/custom-models', { action: 'remove', modelId: 'antigravity:two' });
        const empty = await request('/api/settings');
        assert.deepEqual(empty.options.piModels, []);
        assert.equal(process.env.PI_MODEL, '');
        const added = await request('/api/custom-models', { action: 'add', modelId: 'codex:one' });
        assert.equal(added.options.length, 1);
        assert.equal(process.env.PI_MODEL, 'codex:one');
        const reset = await request('/api/custom-models', { action: 'reset' });
        assert.equal(reset.options.length, 2);
      } finally {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
      }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir,
      env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), WORKSPACE_DIR: '', PI_PROVIDER: 'p', PI_MODEL: 'codex:one', PI_SERVER_URL: 'http://gateway.test:3013/auto/v1', PI_SERVER_API_KEY: 'test-key', CLIPROXY_CLIENT_KEY: 'stale-key', AICONNECT_API_KEY: '', AICONNECT_URL: 'http://gateway.test:3013', WEB_AUTH_PASS: '', TH_ADMIN_ALLOWED_IPS: '' },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
