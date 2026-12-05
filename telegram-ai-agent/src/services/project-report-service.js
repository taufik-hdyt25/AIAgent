import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PROJECTS_DIR, DATA_DIR } from "../config/env.js";

const execFileAsync = promisify(execFile);
const TIMEZONE = "Asia/Jakarta";
const REPORT_FILE = path.join(DATA_DIR, "daily-project-report.json");
const TARGETS = [
  { name: "shopee-caption-ai", label: "Shopee Caption AI", port: 3012, healthPath: "/" },
  { name: "th-blog", label: "TH Blog", port: 3000, healthPath: "/" },
];
let reportTimer = null;
let lastReport = null;

async function git(project, args) {
  try {
    const { stdout } = await execFileAsync("git", ["-C", path.join(PROJECTS_DIR, project), ...args], {
      timeout: 12_000,
      maxBuffer: 512 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    return String(stdout || "").trim();
  } catch {
    return "";
  }
}

function nowDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

async function inspectTarget(target) {
  const projectDir = path.join(PROJECTS_DIR, target.name);
  const [branch, sha, status, commits] = await Promise.all([
    git(target.name, ["branch", "--show-current"]),
    git(target.name, ["rev-parse", "--short", "HEAD"]),
    git(target.name, ["status", "--porcelain"]),
    git(target.name, ["log", "-5", "--pretty=format:%h|%s|%ad", "--date=short"]),
  ]);
  let response = "DOWN";
  try {
    const res = await fetch(`http://127.0.0.1:${target.port}${target.healthPath}`, { signal: AbortSignal.timeout(2500) });
    response = res.ok ? `HTTP ${res.status}` : `HTTP ${res.status}`;
  } catch {}

  return {
    name: target.name,
    label: target.label,
    exists: await readFile(path.join(projectDir, "package.json"), "utf8").then(() => true).catch(() => false),
    branch: branch || "-",
    sha: sha || "-",
    dirty: Boolean(status),
    changedFiles: status ? status.split("\n").filter(Boolean).length : 0,
    service: response,
    port: target.port,
    commits: commits ? commits.split("\n").map((line) => {
      const [commit, subject, date] = line.split("|");
      return { commit, subject, date };
    }) : [],
  };
}

export async function buildDailyProjectReport() {
  const projects = await Promise.all(TARGETS.map(inspectTarget));
  const report = {
    generatedAt: new Date().toISOString(),
    date: nowDate(),
    hostname: os.hostname(),
    projects,
    summary: {
      total: projects.length,
      online: projects.filter((p) => p.service.startsWith("HTTP")).length,
      dirty: projects.filter((p) => p.dirty).length,
      missing: projects.filter((p) => !p.exists).length,
    },
  };
  lastReport = report;
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(REPORT_FILE, JSON.stringify(report, null, 2), { mode: 0o600 });
  console.log(`[ProjectReport] ${report.date} Shopee Caption AI=${projects[0].service} TH Blog=${projects[1].service}`);
  return report;
}

export async function getDailyProjectReport() {
  if (lastReport) return lastReport;
  try {
    lastReport = JSON.parse(await readFile(REPORT_FILE, "utf8"));
    return lastReport;
  } catch {
    return buildDailyProjectReport();
  }
}

function msUntilNextReport() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(now).map((p) => [p.type, Number(p.value)]));
  let seconds = 18 * 3600 - ((parts.hour % 24) * 3600 + parts.minute * 60 + parts.second);
  if (seconds <= 60) seconds += 24 * 3600;
  return seconds * 1000;
}

export function initDailyProjectReport() {
  if (reportTimer) clearTimeout(reportTimer);
  buildDailyProjectReport().catch((err) => console.warn(`[ProjectReport] Initial report gagal: ${err.message}`));
  const schedule = () => {
    reportTimer = setTimeout(async () => {
      await buildDailyProjectReport().catch((err) => console.warn(`[ProjectReport] Daily report gagal: ${err.message}`));
      schedule();
    }, msUntilNextReport());
  };
  schedule();
}
