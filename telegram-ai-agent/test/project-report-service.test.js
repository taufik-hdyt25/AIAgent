import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('Office keeps reports until midnight WIB and deletes both stored copies on rollover', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'office-reports-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'reports.json');
  process.env.PROJECT_REPORT_FILE = file;
  const { saveProjectReport, getProjectActivity, pruneProjectReports } = await import('../src/services/project-report-service.js');
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-07T16:59:59Z') });

  await Promise.all(['th-blog', 'shopee-ai-caption'].map(projectId => saveProjectReport({
    projectId, activity: [{ id: 'published', status: 'success' }],
  })));
  assert.deepEqual((await getProjectActivity()).map(row => row.projectId).sort(), ['shopee-ai-caption', 'th-blog']);

  t.mock.timers.setTime(Date.parse('2026-12-07T17:00:00Z'));
  await pruneProjectReports();
  assert.deepEqual(await getProjectActivity(), []);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { activity: [], events: [] });

  await saveProjectReport({ projectId: 'th-blog', activity: [
    { id: 'late', occurredAt: '2026-12-07T16:59:59Z' },
    { id: 'today', occurredAt: '2026-12-07T17:00:00Z' },
  ] });
  assert.deepEqual((await getProjectActivity()).map(row => row.id), ['today']);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')).activity.map(row => row.id), ['today']);
  const { activities } = await saveProjectReport({ projectId: 'shopee-ai-caption', activity: [
    ...Array.from({ length: 20 }, (_, index) => ({ id: `old-${index}`, occurredAt: '2026-12-07T16:59:59Z' })),
    { id: 'new', metadata: { caption: 'Private draft' } },
  ] });
  assert.deepEqual(activities.map(row => row.id), ['new']);
  assert.deepEqual(activities[0].metadata, {});
});
