import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('custom Pi profiles preserve unrelated entries and never return their API key', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-profile-'));
  try {
    await mkdir(path.join(dir, '.pi', 'agent'), { recursive: true });
    const config = path.join(dir, '.pi', 'agent', 'models.json');
    await writeFile(config, JSON.stringify({ providers: { other: { models: [{ id: 'keep' }] } } }), { mode: 0o644 });
    const moduleUrl = pathToFileURL(path.resolve('src/services/pi-provider-service.js')).href;
    const code = `
      import assert from 'node:assert/strict';
      const { savePiProvider, listPiProviders } = await import(${JSON.stringify(moduleUrl)});
      await savePiProvider({ id: 'deepseek', baseUrl: 'https://api.deepseek.com/v1', apiKey: 'private-key-value', models: [{ id: 'deepseek-chat' }] });
      const data = await listPiProviders();
      assert(data.some(p => p.id === 'other'));
      assert(data.some(p => p.id === 'deepseek'));
      assert(!JSON.stringify(data).includes('private-key-value'));
      assert(!JSON.stringify(data).includes('apiKeyMasked'));
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: dir, env: { ...process.env, HOME: dir }, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const stored = JSON.parse(await readFile(config, 'utf8'));
    assert.equal(stored.providers.deepseek.apiKey, 'private-key-value');
    assert.equal(stored.providers.other.models[0].id, 'keep');
    assert.equal((await stat(config)).mode & 0o777, 0o600);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
