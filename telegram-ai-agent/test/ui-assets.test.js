import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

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

test('office feed and agent inspector escape activity text before rendering HTML', async () => {
  const html = await readFile(new URL('../public/office.html', import.meta.url), 'utf8');
  const script = html.split('<script type="module">')[1].split('</script>')[0];
  const selectAgent = script.slice(script.indexOf('    function selectAgent('), script.indexOf('    selectAgent("ceo");'));
  const poll = script.slice(script.indexOf('    async function pollOfficeState('), script.indexOf('    pollOfficeState();'));
  const elements = {};
  const text = 'RAM < 50% & status: "OK"';
  const encoded = 'RAM &lt; 50% &amp; status: &quot;OK&quot;';
  const context = {
    document: { getElementById: id => id === 'projectActivity' ? null : (elements[id] ??= {}) },
    fetch: async () => ({ ok: true, json: async () => ({ ok: true, office: {
      events: [{ role: 'ceo', text }],
      agents: { ceo: { model: text, lastTask: text } },
    } }) }),
    agents: { ceo: { roleTitle: 'CEO', el: { querySelector: () => null, classList: { toggle() {} } } } },
    activityBoard: { draw() {} },
    window: {},
  };
  await runInNewContext(`${selectAgent}\n${poll}\npollOfficeState().then(() => selectAgent('ceo'));`, context);
  assert.equal(elements.activityFeed.innerHTML, `<div class="feed-item ceo">${encoded}</div>`);
  assert.equal(elements.inspectorBody.innerHTML.split(encoded).length - 1, 2);
});
