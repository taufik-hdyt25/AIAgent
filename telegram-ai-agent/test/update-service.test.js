import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

function git(cwd, ...args) {
  return execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
}

test('auto-updater with a local Git remote', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'th-agent-update-'));
  const previousCwd = process.cwd();
  const previousEnv = { AGENT_REPO_DIR: process.env.AGENT_REPO_DIR, ALLOWED_TELEGRAM_IDS: process.env.ALLOWED_TELEGRAM_IDS };
  t.after(async () => {
    process.chdir(previousCwd);
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(dir, { recursive: true, force: true });
  });

  const remote = path.join(dir, 'remote');
  const local = path.join(dir, 'local');
  git(dir, 'init', '-b', 'main', remote);
  const commit = (repo, message) => git(repo, '-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-m', message);
  commit(remote, 'Initial');
  git(dir, 'clone', remote, local);

  process.chdir(local);
  process.env.AGENT_REPO_DIR = local;
  process.env.ALLOWED_TELEGRAM_IDS = '12345';
  const { checkForUpdates, applyAutoUpdate, checkPendingUpdateNotification } = await import('../src/services/update-service.js');
  const sent = [];
  const bot = { api: { sendMessage: async (...args) => sent.push(args) } };
  const pendingPath = path.join(local, 'data', 'pending_update.json');

  await t.test('equal commits do not trigger an update', async () => {
    assert.equal((await checkForUpdates()).hasUpdate, false);
    assert.equal((await applyAutoUpdate('polling', bot)).updated, false);
    assert.deepEqual(sent, []);
  });

  await t.test('local commits ahead of origin do not trigger an update', async () => {
    commit(local, 'Local only');
    const status = await checkForUpdates();
    assert.notEqual(status.currentCommit, status.latestCommit);
    assert.equal(status.changelog, '');
    assert.equal(status.commitCount, 0);
    assert.equal(status.hasUpdate, false);
    assert.equal((await applyAutoUpdate('polling', bot)).updated, false);
    assert.deepEqual(sent, []);
    await assert.rejects(access(pendingPath), { code: 'ENOENT' });
  });

  await t.test('a newly fetched commit is still detected', async () => {
    git(local, 'reset', '--hard', 'origin/main');
    commit(remote, 'Actual update');
    const status = await checkForUpdates();
    assert.equal(status.hasUpdate, true);
    assert.equal(status.commitCount, 1);
    assert.match(status.changelog, /Actual update/);
  });

  await t.test('old same-commit polling notifications are discarded', async () => {
    await writeFile(pendingPath, JSON.stringify({
      broadcastAll: true, trigger: 'polling', fromCommit: '72216ec', toCommit: '72216ec',
      updatedAt: '2026-12-08T09:40:25Z',
    }));
    await checkPendingUpdateNotification(bot);
    assert.deepEqual(sent, []);
    await assert.rejects(access(pendingPath), { code: 'ENOENT' });
  });

  await t.test('manual force resync can still confirm after restart', async () => {
    const manualSent = [];
    await writeFile(pendingPath, JSON.stringify({
      chatId: 12345, trigger: 'manual', fromCommit: '72216ec', toCommit: '72216ec',
      updatedAt: '2026-12-08T09:40:25Z',
    }));
    const manualBot = { api: { sendMessage: async (...args) => manualSent.push(args) } };
    await checkPendingUpdateNotification(manualBot);
    assert.equal(manualSent.length, 1);
    assert.match(manualSent[0][1], /Manual \/update/);
  });
});
