import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { hasCustomSelection, visibleCatalog, resolveCatalogId, unifiedModelUrl } from '../src/services/model-catalog.js';

const catalog = [{ id: 'openai-codex:gpt-test' }, { id: 'gemini-antigravity:gemini-test' }];

test('display preferences distinguish all, custom, empty and other-provider lists', () => {
  assert.equal(hasCustomSelection({ piProvider: 'p', piModels: catalog }, 'p', catalog), false);
  assert.deepEqual(visibleCatalog({ piProvider: 'p', piModels: [], piModelSelection: 'custom' }, 'p', catalog), []);
  assert.deepEqual(visibleCatalog({ piProvider: 'other', piModels: [] }, 'p', catalog), catalog);
  assert.deepEqual(visibleCatalog({ piProvider: 'p', piModels: [], piModelSelection: 'all' }, 'p', catalog), catalog);
  assert.deepEqual(visibleCatalog({ piProvider: 'p', piModels: ['gemini-test'] }, 'p', catalog), [catalog[1]]);
  assert.equal(resolveCatalogId('missing', catalog), null);
  assert.equal(resolveCatalogId('same', [{ id: 'a:same' }, { id: 'b:same' }]), null);
});

test('gateway unification stays inside the configured gateway, not arbitrary providers', () => {
  const before = process.env.AICONNECT_URL;
  process.env.AICONNECT_URL = 'http://gateway.test:3013';
  try {
    for (const prefix of ['', '/v1', '/gemini-antigravity/v1', '/openai-codex/v1', '/auto/v1']) {
      assert.equal(unifiedModelUrl(`http://gateway.test:3013${prefix}`), 'http://gateway.test:3013/auto/v1');
    }
    assert.equal(unifiedModelUrl('https://other.test/v1'), 'https://other.test/v1');
    assert.equal(unifiedModelUrl('http://gateway.test:3013/custom/v1'), 'http://gateway.test:3013/custom/v1');
    assert.equal(unifiedModelUrl('invalid'), 'invalid');
  } finally {
    if (before === undefined) delete process.env.AICONNECT_URL;
    else process.env.AICONNECT_URL = before;
  }
});

test('unified sync migrates legacy IDs, preserves curation, and updates the entire CLI catalog', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-unified-model-'));
  const serviceUrl = pathToFileURL(path.resolve('src/services/pi-service.js')).href;
  const modelsUrl = pathToFileURL(path.resolve('src/config/models.js')).href;
  try {
    await mkdir(path.join(dir, 'data'));
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await writeFile(path.join(dir, '.env'), 'PI_PROVIDER=p\nPI_MODEL=gemini-test\n');
    await writeFile(path.join(dir, '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
      p: { models: [{ id: 'gemini-test' }, { id: 'hidden-old' }] },
      unrelated: { models: [{ id: 'keep' }] },
    } }));
    await writeFile(path.join(dir, 'data', 'models.json'), JSON.stringify({ piProvider: 'p', piModels: [{ id: 'gemini-test' }] }));
    const code = `
      import assert from 'node:assert/strict';
      let calls = 0;
      globalThis.fetch = async (url) => {
        calls++;
        assert.equal(url, 'http://gateway.test:3013/auto/v1/models');
        return { ok: true, json: async () => ({ data: ${JSON.stringify(catalog)} }) };
      };
      const { syncPiModelDirectly, syncCpaModelsIfActive } = await import(${JSON.stringify(serviceUrl)});
      const { getModelList, loadCustomModels, saveCustomModels } = await import(${JSON.stringify(modelsUrl)});
      const result = await syncPiModelDirectly('http://gateway.test:3013/gemini-antigravity/v1', 'test-key');
      assert.equal(calls, 1, 'Do not merge unrelated fallback catalogs');
      assert.equal(result.serverUrl, 'http://gateway.test:3013/auto/v1');
      assert.equal(result.activeModel, 'gemini-antigravity:gemini-test');
      assert.equal(result.allModels.length, 2);
      assert.equal(result.displayModels.length, 1);
      const refreshed = await syncCpaModelsIfActive('http://gateway.test:3013', [...result.allModels, { id: 'openai-codex:new' }]);
      assert.equal(refreshed.synced, true);
      assert.deepEqual((await getModelList()).map(m => m.id), ['gemini-antigravity:gemini-test']);
      const custom = await loadCustomModels();
      assert.equal(custom.piModelSelection, 'custom');
      custom.piModels = [];
      await saveCustomModels(custom);
      assert.deepEqual(await getModelList(), []);
      const empty = await syncPiModelDirectly(process.env.PI_SERVER_URL, 'test-key', null, null, result.allModels);
      assert.equal(empty.activeModel, '');
      assert.deepEqual(empty.displayModels, []);
      custom.piModelSelection = 'all';
      await saveCustomModels(custom);
      assert.equal((await getModelList()).length, 2);
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir,
      env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), WORKSPACE_DIR: '', PI_PROVIDER: 'p', PI_MODEL: 'gemini-test', AICONNECT_URL: 'http://gateway.test:3013' },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    const config = JSON.parse(await readFile(path.join(dir, '.pi', 'agent', 'models.json')));
    assert.equal(config.providers.p.models.length, 2);
    assert.equal(config.providers.unrelated.models[0].id, 'keep');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
