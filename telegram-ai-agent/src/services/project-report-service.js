import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const REPORT_FILE = process.env.PROJECT_REPORT_FILE || path.join(os.homedir(), ".th-agent", "data", "project-reports.json");
const MAX_PROJECTS = 50;
const MAX_EVENTS = 250;
const MAX_ACTIVITY = 1000;
const MAX_TEXT = 2000;
const reportSubscribers = new Set();
const PROJECTS_ROOT = process.env.PROJECTS_DIR || "/home/th-agent/projects";
const REPO_ROOT = process.env.TH_AGENT_REPO_DIR || "/home/ubuntu/dev/pi-dev-agents";
const LOCAL_TARGETS = [
  { projectId: "shopee-ai-caption", projectName: "Shopee AI Caption", dir: path.join(PROJECTS_ROOT, "shopee-caption-ai"), port: 3012 },
  { projectId: "th-blog", projectName: "TH Blog", dir: path.join(PROJECTS_ROOT, "th-blog"), port: 3000 },
  { projectId: "pi-dev-agents", projectName: "Pi Dev Agents", dir: REPO_ROOT },
];

function cleanText(value, max = MAX_TEXT) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeStatus(value) {
  const status = cleanText(value, 40).toLowerCase();
  return ["idle", "working", "active", "blocked", "failed", "success", "online", "offline"].includes(status) ? status : "active";
}

function normalizeReport(input = {}) {
  const projectId = cleanText(input.projectId, 100).toLowerCase().replace(/[^a-z0-9._-]/g, "-");
  if (!projectId) throw new Error("projectId wajib diisi");
  const now = new Date().toISOString();
  return {
    projectId,
    projectName: cleanText(input.projectName, 160) || projectId,
    status: normalizeStatus(input.status),
    task: cleanText(input.task),
    agent: cleanText(input.agent, 80),
    branch: cleanText(input.branch, 160),
    commit: cleanText(input.commit, 160),
    build: cleanText(input.build, 40),
    test: cleanText(input.test, 40),
    deploy: cleanText(input.deploy, 40),
    message: cleanText(input.message),
    summary: cleanText(input.summary, 4000),
    blockers: Array.isArray(input.blockers) ? input.blockers.map((item) => cleanText(String(item), 300)).filter(Boolean).slice(0, 20) : [],
    reportDate: cleanText(input.reportDate, 30) || now.slice(0, 10),
    metrics: input.metrics && typeof input.metrics === "object" && !Array.isArray(input.metrics) ? input.metrics : {},
    automation: input.automation && typeof input.automation === "object" && !Array.isArray(input.automation) ? input.automation : undefined,
    event: input.event && typeof input.event === "object" && !Array.isArray(input.event) ? input.event : undefined,
    activity: Array.isArray(input.activity) ? input.activity.slice(0, 20).map((item) => ({
      id: cleanText(item?.id, 120) || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: cleanText(item?.type, 80) || "project_activity",
      status: cleanText(item?.status, 40) || "info",
      title: cleanText(item?.title, 300),
      summary: cleanText(item?.summary || item?.message, 1000),
      url: cleanText(item?.url, 1000),
      occurredAt: cleanText(item?.occurredAt, 50) || now,
      metadata: item?.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata) ? item.metadata : {},
    })) : input.activity && typeof input.activity === "object" ? [{
      id: cleanText(input.activity.id, 120) || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type: cleanText(input.activity.type, 80) || "project_activity",
      status: cleanText(input.activity.status, 40) || "info",
      title: cleanText(input.activity.title, 300),
      summary: cleanText(input.activity.summary || input.activity.message, 1000),
      url: cleanText(input.activity.url, 1000),
      occurredAt: cleanText(input.activity.occurredAt, 50) || now,
      metadata: input.activity.metadata && typeof input.activity.metadata === "object" && !Array.isArray(input.activity.metadata) ? input.activity.metadata : {},
    }] : [],
    lastArticle: input.lastArticle && typeof input.lastArticle === "object" ? {
      title: cleanText(input.lastArticle.title, 300),
      url: cleanText(input.lastArticle.url, 1000),
    } : undefined,
    updatedAt: now,
    source: cleanText(input.source, 100) || "project-api",
  };
}

async function readStore() {
  try {
    const parsed = JSON.parse(await fs.readFile(REPORT_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : { projects: {}, events: [] };
  } catch {
    return { projects: {}, events: [] };
  }
}

async function writeStore(store) {
  await fs.mkdir(path.dirname(REPORT_FILE), { recursive: true });
  const temp = `${REPORT_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(store, null, 2), { mode: 0o600 });
  await fs.rename(temp, REPORT_FILE);
}

async function git(dir, args) {
  try {
    const { stdout } = await execFileAsync("git", ["-C", dir, ...args], {
      timeout: 12_000,
      maxBuffer: 512 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    return String(stdout || "").trim();
  } catch {
    return "";
  }
}

async function inspectLocalTarget(target) {
  const [branch, commit, porcelain, commits] = await Promise.all([
    git(target.dir, ["branch", "--show-current"]),
    git(target.dir, ["rev-parse", "--short", "HEAD"]),
    git(target.dir, ["status", "--porcelain"]),
    git(target.dir, ["log", "-3", "--pretty=format:%h|%s|%ad", "--date=short"]),
  ]);
  const exists = await fs.stat(target.dir).then(() => true).catch(() => false);
  let service = "N/A";
  if (target.port) {
    try {
      const response = await fetch(`http://127.0.0.1:${target.port}/`, { signal: AbortSignal.timeout(2500) });
      service = `HTTP ${response.status}`;
    } catch {
      service = "DOWN";
    }
  }
  const dirty = Boolean(porcelain);
  const blockers = [];
  if (!exists) blockers.push("Project directory tidak ditemukan");
  if (dirty) blockers.push(`${porcelain.split("\n").filter(Boolean).length} perubahan lokal belum di-commit`);
  const status = !exists || service === "DOWN" ? "blocked" : dirty ? "working" : "online";
  const commitList = commits ? commits.split("\n").map((line) => {
    const [sha, subject, date] = line.split("|");
    return { commit: sha, subject, date };
  }) : [];
  const message = service === "N/A"
    ? `${target.projectName}: repository terpantau${dirty ? ", ada perubahan lokal" : ""}.`
    : `${target.projectName}: ${service}${dirty ? ", ada perubahan lokal" : ", clean"}.`;
  return normalizeReport({
    projectId: target.projectId,
    projectName: target.projectName,
    status,
    agent: target.projectId === "th-blog" ? "writer" : "coder",
    task: dirty ? "Meninjau perubahan terbaru" : "Monitoring project dan service",
    branch: branch || "-",
    commit: commit || "-",
    build: service === "N/A" ? "not-applicable" : service.startsWith("HTTP") ? "online" : "unknown",
    test: "not-run",
    deploy: service.startsWith("HTTP") ? "live" : service === "N/A" ? "not-applicable" : "down",
    message,
    summary: message,
    blockers,
    metrics: { changedFiles: porcelain ? porcelain.split("\n").filter(Boolean).length : 0, port: target.port || null },
    source: "local-inspector",
  });
}

async function refreshLocalReports(store) {
  store.projects ||= {};
  store.events ||= [];
  const snapshots = await Promise.all(LOCAL_TARGETS.map(inspectLocalTarget));
  for (const report of snapshots) {
    const previous = store.projects[report.projectId];
    store.projects[report.projectId] = report;
    if (!previous || previous.commit !== report.commit || previous.status !== report.status || previous.message !== report.message) {
      store.events.push({
        id: `${Date.now()}-${report.projectId}`,
        projectId: report.projectId,
        projectName: report.projectName,
        status: report.status,
        text: report.message,
        type: "project",
        createdAt: report.updatedAt,
      });
    }
  }
  store.events = store.events.slice(-MAX_EVENTS);
  await writeStore(store);
  return store;
}

export async function saveProjectReport(input) {
  const report = normalizeReport(input);
  const store = await readStore();
  store.projects ||= {};
  store.events ||= [];
  const previous = store.projects[report.projectId];
  store.projects[report.projectId] = report;
  store.events.push({ id: `${Date.now()}-${report.projectId}`, projectId: report.projectId, projectName: report.projectName, status: report.status, text: report.message || report.task || `${report.projectName} updated`, type: "project", createdAt: report.updatedAt });
  store.activity ||= [];
  const knownActivityIds = new Set(store.activity.map((item) => `${item.projectId}:${item.id}`));
  for (const activity of report.activity || []) {
    const activityKey = `${report.projectId}:${activity.id}`;
    if (knownActivityIds.has(activityKey)) continue;
    knownActivityIds.add(activityKey);
    store.activity.push({ ...activity, projectId: report.projectId, projectName: report.projectName });
    store.events.push({ id: `activity-${activityKey}`, projectId: report.projectId, projectName: report.projectName, status: activity.status, text: activity.summary || activity.title, type: "project-activity", createdAt: activity.occurredAt });
  }
  store.events = store.events.slice(-MAX_EVENTS);
  store.activity = store.activity.slice(-MAX_ACTIVITY);
  await writeStore(store);
  const event = { type: "project-report", project: report, activities: report.activity || [], previous, receivedAt: new Date().toISOString() };
  for (const subscriber of reportSubscribers) {
    try { subscriber(event); } catch {}
  }
  return { report, previous };
}

export function subscribeProjectReports(listener) {
  reportSubscribers.add(listener);
  return () => reportSubscribers.delete(listener);
}

export async function getProjectReports() {
  const store = await refreshLocalReports(await readStore());
  return Object.values(store.projects || {}).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
}

export async function getProjectReport(projectId) {
  return (await getProjectReports()).find((item) => item.projectId === projectId) || null;
}

export async function getProjectReportEvents(limit = 20) {
  const store = await refreshLocalReports(await readStore());
  return (Array.isArray(store.events) ? store.events : []).slice(-Math.max(1, Math.min(Number(limit) || 20, 100))).reverse();
}

export async function getProjectActivity(projectId = "", date = "") {
  const store = await refreshLocalReports(await readStore());
  const targetDate = String(date || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()));
  return (Array.isArray(store.activity) ? store.activity : [])
    .filter((item) => (!projectId || item.projectId === projectId) && String(item.occurredAt || "").slice(0, 10) === targetDate)
    .sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)));
}

let reportTimer = null;

export function initDailyProjectReport() {
  if (reportTimer) clearInterval(reportTimer);
  refreshLocalReports(readStore()).catch(() => {});
  reportTimer = setInterval(() => {
    refreshLocalReports(readStore()).catch((error) => console.warn(`[ProjectReport] refresh gagal: ${error.message}`));
  }, 15 * 60 * 1000);
  reportTimer.unref?.();
}

export async function buildDailyProjectReport() {
  const reports = await getProjectReports();
  const projects = reports.filter((item) => item.projectId !== "pi-dev-agents").map((item) => ({
    name: item.projectId === "shopee-ai-caption" ? "shopee-caption-ai" : item.projectId,
    label: item.projectName,
    exists: !item.blockers?.includes("Project directory tidak ditemukan"),
    branch: item.branch,
    sha: item.commit,
    dirty: Number(item.metrics?.changedFiles || 0) > 0,
    changedFiles: Number(item.metrics?.changedFiles || 0),
    service: item.deploy === "live" ? `HTTP ${item.metrics?.port ? 200 : 200}` : "DOWN",
    port: item.metrics?.port,
  }));
  return { generatedAt: new Date().toISOString(), date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()), hostname: os.hostname(), projects, summary: { total: projects.length, online: projects.filter((p) => p.service.startsWith("HTTP")).length, dirty: projects.filter((p) => p.dirty).length, missing: projects.filter((p) => !p.exists).length } };
}

export async function getDailyProjectReport(date = new Date().toISOString().slice(0, 10)) {
  const projects = await getProjectReports();
  const blog = projects.find((item) => item.projectId === "th-blog");
  const metrics = blog?.metrics || {};
  return {
    date,
    project: blog || null,
    summary: blog?.summary || "Belum ada laporan TH Blog hari ini.",
    articlesCreated: Number(metrics.articlesCreated || 0),
    articlesPublished: Number(metrics.articlesPublished || 0),
    publishFailed: Number(metrics.publishFailed || 0),
    blockers: blog?.blockers || [],
    updatedAt: blog?.updatedAt || null,
    activity: await getProjectActivity("th-blog", date),
  };
}
