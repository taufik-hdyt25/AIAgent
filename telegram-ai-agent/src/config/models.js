import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { DATA_DIR } from "./env.js";
import { getPiProviderRaw } from "../services/pi-provider-service.js";
import { visibleCatalog } from '../services/model-catalog.js';

const MODELS_FILE = path.join(DATA_DIR, "models.json");

export const DEFAULT_PI_MODELS = [
  { id: 'openai-codex/gpt-5.6-luna', name: 'GPT-5.6 Luna', badge: 'OpenAI Codex' },
];

export const AVAILABLE_PI_MODELS = DEFAULT_PI_MODELS;

// Helper membaca model kustom jika disimpan di data/models.json
export async function loadCustomModels() {
  try {
    const raw = await readFile(MODELS_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Helper menyimpan model kustom ke data/models.json
export async function saveCustomModels(customData) {
  try {
    await writeFile(MODELS_FILE, JSON.stringify(customData, null, 2) + "\n", "utf8");
    const altPath = path.join(os.homedir(), ".th-agent", "data", "models.json");
    if (altPath !== MODELS_FILE) {
      await writeFile(altPath, JSON.stringify(customData, null, 2) + "\n", "utf8").catch(() => {});
    }
    return true;
  } catch (err) {
    console.error("[Models] Gagal menyimpan custom models:", err.message);
    return false;
  }
}

// Helper mendapatkan daftar model berdasarkan engine aktif
// Jika pengguna mengonfigurasi daftar model kustom untuk engine ini,
// HANYA MODEL YANG DITAMBAHKAN YANG BOLEH MUNCUL!
export async function getAllPiProviderModels() {
  const { getPiAuthService } = await import('../services/pi-auth-service.js');
  const { isLegacyGatewayProvider } = await import('../services/model-catalog.js');
  const auth = await (await getPiAuthService()).status();
  const connected = new Set(auth.providers.filter((p) => p.configured).map((p) => p.id));
  const models = auth.models.map((m) => ({ ...m, badge: m.provider }));
  const seen = new Set(models.map((m) => m.id));
  const { listPiProviders } = await import('../services/pi-provider-service.js');
  for (const profile of await listPiProviders()) {
    if (isLegacyGatewayProvider(profile.id, profile.baseUrl) || (!connected.has(profile.id) && !profile.hasApiKey)) continue;
    for (const item of profile.models || []) {
      const id = typeof item === 'string' ? item : item?.id;
      const qualified = `${profile.id}/${id}`;
      if (!id || seen.has(qualified)) continue;
      seen.add(qualified);
      models.push({ id: qualified, name: item.name || id, badge: profile.name || profile.id, provider: profile.id });
    }
  }
  return models;
}

export async function getActivePiProviderModels() {
  const { isLegacyGatewayProvider } = await import('../services/model-catalog.js');
  const rawId = process.env.PI_PROVIDER || 'openai-codex';
  const activeProfile = await getPiProviderRaw(rawId).catch(() => null);
  const providerId = isLegacyGatewayProvider(rawId, activeProfile?.baseUrl) ? 'openai-codex' : rawId;
  const catalog = await getAllPiProviderModels();
  const models = catalog.filter((m) => m.provider === providerId);
  const custom = await loadCustomModels();
  return visibleCatalog(custom, providerId, models);
}

export async function getModelList() {
  try {
    return await getActivePiProviderModels();
  } catch (err) {
    console.error('[Models] Katalog Pi tidak tersedia:', err.message);
    return [];
  }
}

/**
 * Normalisasi URL server Pi / OpenAI-compatible endpoint
 */
export function normalizePiUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  let url = rawUrl.trim();
  if (!url) return "";

  // Auto-tambahkan http:// jika belum ada skema
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = (url.includes(":") || url.includes("localhost") || /^(\d{1,3}\.){3}\d{1,3}/.test(url))
      ? "http://" + url
      : "https://" + url;
  }

  // Bersihkan trailing slash
  url = url.replace(/\/+$/, "");

  // Bersihkan path endpoint spesifik jika pengguna memasukkan link lengkap
  const suffixesToStrip = [
    "/chat/completions",
    "/v1/chat/completions",
    "/models",
    "/v1/models",
    "/model_list",
    "/v1/model_list",
    "/model/info",
    "/v1/model/info",
    "/api/tags",
  ];
  for (const suffix of suffixesToStrip) {
    if (url.endsWith(suffix)) {
      url = url.slice(0, -suffix.length).replace(/\/+$/, "");
      break;
    }
  }

  return url;
}
