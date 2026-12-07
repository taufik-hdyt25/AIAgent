import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('model API serves native Pi models, hides old profiles, and removes gateway routes', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-model-api-'));
  try {
    await mkdir(path.join(dir, 'data'));
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await writeFile(path.join(dir, '.env'), 'PI_PROVIDER=aiconnect\nPI_MODEL=openai-codex-oauth:gpt-5.6-luna\nPI_CODER_PROVIDER=openai-codex\nPI_CODER_MODEL=gpt-5.6-luna\nPI_WRITER_PROVIDER=openai-codex\nPI_WRITER_MODEL=gpt-5.6-luna\n');
    await writeFile(path.join(dir, '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
      aiconnect: { baseUrl: 'http://127.0.0.1:3013/auto/v1', apiKey: 'private-gateway-key', models: [{ id: 'openai-codex-oauth:gpt-5.6-luna' }] },
      extra: { baseUrl: 'https://example.test/v1', apiKey: 'private-custom-key', models: [{ id: 'test' }] },
    } }));
    const moduleUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { createWebServer } = await import(${JSON.stringify(moduleUrl)});
      const server = createWebServer();
      await new Promise(done => server.listen(0, '127.0.0.1', done));
      const base = 'http://127.0.0.1:' + server.address().port;
      try {
        const settings = await (await fetch(base + '/api/settings')).json();
        assert.equal(settings.settings.PI_MODEL, 'openai-codex/gpt-5.6-luna');
        assert(!settings.options.piAllModels.some(m => m.provider === 'openai-codex'));
        assert(settings.options.piAllModels.some(m => m.id === 'extra/test'));
        const saved = await fetch(base + '/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ PI_MODEL: '', PI_AUTO_SPECIALIST: false, PI_CODER_PROVIDER: 'openai-codex', PI_CODER_MODEL: 'gpt-5.6-luna', PI_WRITER_PROVIDER: 'openai-codex', PI_WRITER_MODEL: 'gpt-5.6-luna' }) });
        assert.equal(saved.status, 200);
        const unavailable = await fetch(base + '/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ PI_MODEL: 'openai-codex/gpt-5.6-luna' }) });
        assert.equal(unavailable.status, 400);
        assert(!settings.options.piAllModels.some(m => m.id.includes('aiconnect')));
        const list = await (await fetch(base + '/api/pi-providers')).json();
        assert.equal(list.defaultProvider, 'openai-codex');
        assert(list.providers.some(p => p.id === 'openai-codex' && p.builtin));
        assert(list.providers.some(p => p.id === 'extra'));
        assert(list.providers.every(p => typeof p.configured === 'boolean'), 'every provider reports a login state');
        assert.equal(list.providers.find(p => p.id === 'extra').configured, true);
        assert.equal(list.providers.find(p => p.id === 'openai-codex').configured, false);
        assert(!list.providers.some(p => p.id === 'aiconnect'));
        assert(!JSON.stringify(list).includes('private-'));
        for (const route of ['/api/cliproxy/status', '/api/cliproxy/credentials', '/api/models/remote']) {
          assert.equal((await fetch(base + route)).status, 404, route);
        }
        assert.equal((await fetch(base + '/api/models/sync-pi', { method: 'POST' })).status, 404);
        assert.equal((await fetch(base + '/api/pi-providers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'aiconnect', baseUrl: 'http://127.0.0.1:3013/auto/v1' }) })).status, 400);
        const usage = await (await fetch(base + '/api/usage')).json();
        assert.equal('aiconnect' in usage, false);
      } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'aiconnect', PI_MODEL: 'openai-codex-oauth:gpt-5.6-luna', PI_SERVER_URL: 'http://127.0.0.1:3013/auto/v1', PI_SERVER_API_KEY: 'private-gateway-key', WEB_AUTH_PASS: '', AICONNECT_URL: 'http://127.0.0.1:3013' },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('allowed-model list never shows models from providers that are not logged in', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-allowed-models-'));
  try {
    await mkdir(path.join(dir, 'data'));
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await writeFile(path.join(dir, '.env'), 'PI_PROVIDER=openai-codex\nPI_MODEL=openai-codex/gpt-5.6-luna\n');
    await writeFile(path.join(dir, 'data', 'models.json'), JSON.stringify({
      piProvider: 'openai-codex',
      piModelSelection: 'custom',
      piModels: [{ id: 'openai-codex/gpt-5.6-luna', name: 'GPT Luna' }],
    }));
    const moduleUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { createWebServer } = await import(${JSON.stringify(moduleUrl)});
      const server = createWebServer();
      await new Promise(done => server.listen(0, '127.0.0.1', done));
      const base = 'http://127.0.0.1:' + server.address().port;
      try {
        const allowed = await (await fetch(base + '/api/custom-models')).json();
        assert.deepEqual(allowed.customModels.piModels, []);
        const settings = await (await fetch(base + '/api/settings')).json();
        assert.deepEqual(settings.customModels.piModels, []);
        assert.deepEqual(settings.options.piModels, []);
      } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'openai-codex', PI_MODEL: 'openai-codex/gpt-5.6-luna' },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('allowed-model list joins every connected provider, not just the active one', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-multi-provider-'));
  try {
    await mkdir(path.join(dir, 'data'));
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await writeFile(path.join(dir, '.env'), 'PI_PROVIDER=openai-codex\nPI_MODEL=openai-codex/gpt-5.6-luna\n');
    await writeFile(path.join(dir, '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
      alpha: { baseUrl: 'https://alpha.test/v1', apiKey: 'alpha-key', models: [{ id: 'alpha-one' }] },
      beta: { baseUrl: 'https://beta.test/v1', apiKey: 'beta-key', models: [{ id: 'beta-two' }] },
    } }));
    const moduleUrl = pathToFileURL(path.resolve('src/web-server.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { createWebServer } = await import(${JSON.stringify(moduleUrl)});
      const server = createWebServer();
      await new Promise(done => server.listen(0, '127.0.0.1', done));
      const base = 'http://127.0.0.1:' + server.address().port;
      try {
        const settings = await (await fetch(base + '/api/settings')).json();
        const ids = settings.options.piModels.map(m => m.id).sort();
        assert.deepEqual(ids, ['alpha/alpha-one', 'beta/beta-two']);
        const allowed = await (await fetch(base + '/api/custom-models')).json();
        assert.deepEqual(allowed.customModels.piModels.map(m => m.id).sort(), ids);
        const added = await fetch(base + '/api/custom-models', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'add', modelId: 'beta/beta-two' }) });
        assert.equal(added.status, 200);
      } finally { server.closeAllConnections(); await new Promise(done => server.close(done)); }
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'openai-codex', PI_MODEL: 'openai-codex/gpt-5.6-luna' },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
