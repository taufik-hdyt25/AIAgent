import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

test('catalog drops models the provider account cannot use and keeps the rest on a failed check', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-provider-filter-'));
  try {
    await mkdir(path.join(dir, 'data'), { recursive: true });
    const moduleUrl = pathToFileURL(path.resolve('src/config/models.js')).href;
    // The stub provider server runs inside the child so the check is not blocked
    // by the synchronous parent process.
    const code = `
      import assert from 'node:assert/strict';
      import http from 'node:http';
      import { mkdir, writeFile } from 'node:fs/promises';
      import path from 'node:path';
      import os from 'node:os';

      const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: [{ id: 'alpha-one' }] }));
      });
      await new Promise((done) => server.listen(0, '127.0.0.1', done));
      const port = server.address().port;
      await mkdir(path.join(os.homedir(), '.pi', 'agent'), { recursive: true });
      await writeFile(path.join(os.homedir(), '.pi', 'agent', 'models.json'), JSON.stringify({ providers: {
        alpha: { baseUrl: 'http://127.0.0.1:' + port + '/v1', apiKey: 'alpha-key', models: [{ id: 'alpha-one' }, { id: 'alpha-retired' }] },
        beta: { baseUrl: 'http://127.0.0.1:1/v1', apiKey: 'beta-key', models: [{ id: 'beta-one' }] },
      } }));

      const { getAllPiProviderModels } = await import(${JSON.stringify(moduleUrl)});
      const ids = (await getAllPiProviderModels()).map((m) => m.id).sort();
      server.closeAllConnections();
      server.close();
      assert.deepEqual(ids, ['alpha/alpha-one', 'beta/beta-one']);
    `;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: dir,
      env: { ...process.env, HOME: dir, ENV_FILE: path.join(dir, '.env'), PI_PROVIDER: 'alpha', OPENAI_API_KEY: '', GROQ_API_KEY: '' },
      encoding: 'utf8', timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.error?.message);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
