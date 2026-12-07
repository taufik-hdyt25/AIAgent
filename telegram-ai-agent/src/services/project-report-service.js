import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const ACTIVITY_FILE = process.env.PROJECT_REPORT_FILE || path.join(os.homedir(), ".th-agent", "data", "project-reports.json");
const MAX_EVENTS = 250;
const MAX_ACTIVITY = 1000;
const MAX_TEXT = 2000;
const reportSubscribers = new Set();
const jakartaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
let pendingWrite = Promise.resolve();

function dateKey(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? jakartaDate.format(date) : '';
}

function serializeWrite(task) {
  const write = pendingWrite.then(task);
  pendingWrite = write.catch(() => {});
  return write;
}

function keepToday(store, today) {
  store.activity = (Array.isArray(store.activity) ? store.activity : [])
    .filter(item => dateKey(item.occurredAt) === today);
  store.events = (Array.isArray(store.events) ? store.events : [])
    .filter(item => dateKey(item.createdAt) === today);
}

function cleanText(value, max = MAX_TEXT) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeActivity(item = {}, now = new Date().toISOString()) {
  return {
    id: cleanText(item?.id, 120) || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    type: cleanText(item?.type, 80) || "project_activity",
    status: cleanText(item?.status, 40) || "info",
    title: cleanText(item?.title, 300),
    summary: cleanText(item?.summary || item?.message, 1000),
    url: cleanText(item?.url, 1000),
    occurredAt: cleanText(item?.occurredAt, 50) || now,
    metadata: {},
  };
}

function normalizeReport(input, now, today) {
  const projectId = cleanText(input?.projectId, 100).toLowerCase().replace(/[^a-z0-9._-]/g, "-");
  if (!projectId) throw new Error("projectId wajib diisi");
  const rawActivity = Array.isArray(input.activity) ? input.activity : input.activity ? [input.activity] : [];
  return {
    projectId,
    projectName: cleanText(input.projectName, 160) || projectId,
    activity: rawActivity.map(item => normalizeActivity(item, now))
      .filter(item => dateKey(item.occurredAt) === today).slice(0, 100),
  };
}

async function readStore() {
  try {
    const parsed = JSON.parse(await fs.readFile(ACTIVITY_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : { activity: [], events: [] };
  } catch {
    return { activity: [], events: [] };
  }
}

async function writeStore(store) {
  await fs.mkdir(path.dirname(ACTIVITY_FILE), { recursive: true });
  const temp = `${ACTIVITY_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await fs.rename(temp, ACTIVITY_FILE);
}

export function saveProjectReport(input) {
  return serializeWrite(async () => {
    const store = await readStore();
    const now = new Date();
    const today = dateKey(now);
    const report = normalizeReport(input, now.toISOString(), today);
    keepToday(store, today);
    const knownActivityIds = new Set(store.activity.map((item) => `${item.projectId}:${item.id}`));
    const addedActivities = [];

    for (const activity of report.activity) {
      const activityKey = `${report.projectId}:${activity.id}`;
      if (knownActivityIds.has(activityKey)) continue;
      knownActivityIds.add(activityKey);
      const storedActivity = { ...activity, projectId: report.projectId, projectName: report.projectName };
      store.activity.push(storedActivity);
      addedActivities.push(storedActivity);
      store.events.push({
        id: `activity-${activityKey}`,
        projectId: report.projectId,
        projectName: report.projectName,
        status: activity.status,
        text: activity.summary || activity.title || report.projectName,
        type: 'project-activity',
        createdAt: activity.occurredAt,
      });
    }

    store.events = store.events.slice(-MAX_EVENTS);
    store.activity = store.activity.slice(-MAX_ACTIVITY);
    await writeStore(store);

    const event = { type: 'project-activity', project: report, activities: addedActivities, receivedAt: new Date().toISOString() };
    for (const subscriber of reportSubscribers) {
      try { subscriber(event); } catch {}
    }
    return { report, activities: addedActivities };
  });
}

export function pruneProjectReports() {
  return serializeWrite(async () => {
    const store = await readStore();
    const activityCount = store.activity?.length || 0;
    const eventCount = store.events?.length || 0;
    keepToday(store, dateKey(Date.now()));
    if (activityCount !== store.activity.length || eventCount !== store.events.length) {
      await writeStore(store);
    }
  });
}

export function scheduleProjectReportCleanup() {
  let timer;
  const prune = () => {
    pruneProjectReports().catch(err => console.warn('[ProjectReport] Cleanup failed:', err.message));
    const now = Date.now();
    const midnight = Date.parse(`${dateKey(now)}T00:00:00+07:00`);
    timer = setTimeout(prune, midnight + 24 * 60 * 60 * 1000 - now);
    timer.unref();
  };
  prune();
  return () => clearTimeout(timer);
}

export function subscribeProjectReports(listener) {
  reportSubscribers.add(listener);
  return () => reportSubscribers.delete(listener);
}

export async function getProjectActivity(projectId = "", date = "") {
  const store = await readStore();
  const today = dateKey(Date.now());
  if (date && date !== today) return [];
  keepToday(store, today);
  return store.activity
    .filter(item => !projectId || item.projectId === projectId)
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}
