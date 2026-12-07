import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('builtin Pi catalog replaces gateway models without deleting unrelated custom providers', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-native-models-'));
  try {
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    await mkdir(path.join(dir, 'data'));
    await writeFile(path.join(dir, '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
      aiconnect: { baseUrl: 'http://127.0.0.1:3013/auto/v1', models: [{ id: 'openai-codex-oauth:gpt-5.6-luna' }] },
      extra: { baseUrl: 'http://example.test/v1', apiKey: 'configured-test-key', models: [{ id: 'test' }] },
      unconfigured: { baseUrl: 'http://example.test/v1', models: [{ id: 'hidden' }] },
    } }));
    const moduleUrl = pathToFileURL(path.resolve('src/config/models.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { getAllPiProviderModels, getModelList } = await import(${JSON.stringify(moduleUrl)});
      const catalog = await getAllPiProviderModels();
      assert(!catalog.some(m => m.provider === 'openai-codex'));
      assert(catalog.some(m => m.id === 'extra/test'));
      assert(!catalog.some(m => m.id === 'unconfigured/hidden' || m.id.includes('aiconnect')));
      assert.deepEqual((await getModelList()).map(m => m.id), ['extra/test']);
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'aiconnect', PI_MODEL: 'openai-codex-oauth:gpt-5.6-luna', AICONNECT_URL: 'http://127.0.0.1:3013' },
      encoding: 'utf8', timeout: 20_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('/model explains that a Pi login is required when no provider is connected', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-no-pi-login-'));
  try {
    await mkdir(path.join(dir, 'data'));
    const moduleUrl = pathToFileURL(path.resolve('src/bot/handlers/model.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { registerModelHandlers } = await import(${JSON.stringify(moduleUrl)});
      let command;
      registerModelHandlers({ command: (_names, handler) => { command = handler; }, callbackQuery() {} });
      let reply;
      await command({ from: { id: 123 }, match: '', reply: async (text) => { reply = text; } });
      assert.match(reply, /login.*Pi|Pi.*login/i);
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir, env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'openai-codex', OPENAI_API_KEY: '' },
      encoding: 'utf8', timeout: 20_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
