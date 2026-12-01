import { getGatewayBaseUrl, unifiedModelUrl } from "./model-catalog.js";

const baseUrl = getGatewayBaseUrl;

function aiconnectLoginUrl() {
  return `${baseUrl()}/`;
}

function mgmtKey() {
  return process.env.CLIPROXY_MGMT_KEY || process.env.CLIPROXY_MANAGEMENT_KEY || "";
}

function clientKey() {
  // A migrated AiConnect endpoint must not reuse a stale legacy CLIProxy key.
  if (process.env.AICONNECT_API_KEY) return process.env.AICONNECT_API_KEY;
  if (process.env.AICONNECT_URL) return process.env.PI_SERVER_API_KEY || process.env.CLIPROXY_CLIENT_KEY || "";
  return process.env.CLIPROXY_CLIENT_KEY || process.env.PI_SERVER_API_KEY || "";
}

async function request(path, { method = "GET", headers = {}, body, key = "mgmt", timeoutMs = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const h = { Accept: "application/json", ...headers };
    if (key === "mgmt" && mgmtKey()) h.Authorization = `Bearer ${mgmtKey()}`;
    if (key === "client" && clientKey()) h.Authorization = `Bearer ${clientKey()}`;
    if (body !== undefined) h["Content-Type"] = "application/json";

    const res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { raw: text };
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err.name === "AbortError" ? "Timeout menghubungi CLIProxyAPI" : err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getCpaStatus() {
  const modelPath = new URL(unifiedModelUrl(`${baseUrl()}/v1`)).pathname + "/models";
  const basePath = new URL(baseUrl()).pathname.replace(/\/+$/, "");
  const modelsRes = await request(modelPath.slice(basePath.length), { key: "client", timeoutMs: 6000 });
  const credsRes = await request("/v8/management/credentials", { key: "mgmt", timeoutMs: 6000 });

  const models = Array.isArray(modelsRes.data?.data)
    ? modelsRes.data.data
    : Array.isArray(modelsRes.data?.models)
    ? modelsRes.data.models
    : [];
  const credentials = Array.isArray(credsRes.data?.data)
    ? credsRes.data.data
    : Array.isArray(credsRes.data?.credentials)
    ? credsRes.data.credentials
    : Array.isArray(credsRes.data)
    ? credsRes.data
    : [];

  return {
    ok: true,
    url: baseUrl(),
    reachable: modelsRes.ok || credsRes.ok || modelsRes.status > 0,
    modelsOk: modelsRes.ok,
    managementOk: credsRes.ok,
    modelCount: models.length,
    models: models.map((m) => ({ id: m.id || m.name, name: m.name || m.id })),
    credentials: credentials.map((c) => ({
      id: c.id || c.ID || c.file_name || c.FileName || "",
      provider: c.provider || c.Provider || c.type || "",
      label: c.label || c.Label || c.email || "",
      status: c.status || c.Status || "",
    })),
    errors: {
      models: modelsRes.ok ? null : modelsRes.error || `HTTP ${modelsRes.status}`,
      management: credsRes.ok ? null : credsRes.error || `HTTP ${credsRes.status}`,
    },
  };
}

export async function listCpaCredentials() {
  const res = await request("/v8/management/credentials", { key: "mgmt" });
  if (!res.ok) {
    throw new Error(res.error || res.data?.error || `Gagal memuat kredensial (HTTP ${res.status})`);
  }
  const files = Array.isArray(res.data?.files)
    ? res.data.files
    : Array.isArray(res.data?.data)
    ? res.data.data
    : Array.isArray(res.data)
    ? res.data
    : [];

  return files.map((c) => ({
    name: c.name || c.id || c.file_name || "",
    id: c.id || c.name || "",
    email: c.email || c.account || "",
    label: c.label || c.email || c.account || "",
    provider: c.provider || "",
    disabled: Boolean(c.disabled),
    failed: Number(c.failed || 0),
    cooling: Array.isArray(c.cooldowns) && c.cooldowns.length > 0,
    expired: c.access_token_expires_at || c.expired || "",
    inferenceVerified: Boolean(c.inference_verified),
  }));
}

export async function setCpaCredentialDisabled(name, disabled) {
  if (!name) throw new Error("Nama kredensial wajib diisi.");
  const res = await request("/v8/management/credentials/status", {
    method: "PATCH",
    key: "mgmt",
    body: { name, disabled: Boolean(disabled) },
  });
  if (!res.ok || (res.data && res.data.status === "error")) {
    throw new Error(res.error || res.data?.error || `Gagal mengubah status (HTTP ${res.status})`);
  }
  return res.data || { status: "ok" };
}

export async function deleteCpaCredential(name) {
  if (!name) throw new Error("Nama kredensial wajib diisi.");
  const res = await request("/v8/management/credentials", {
    method: "DELETE",
    key: "mgmt",
    body: { name },
  });
  if (!res.ok || (res.data && res.data.status === "error")) {
    throw new Error(res.error || res.data?.error || `Gagal menghapus kredensial (HTTP ${res.status})`);
  }
  return res.data || { status: "ok" };
}

export async function refreshCpaCredentials() {
  const res = await request("/v8/management/credentials/refresh", {
    method: "POST",
    key: "mgmt",
    body: { all: true },
    timeoutMs: 30000,
  });
  if (!res.ok || (res.data && res.data.status === "error")) {
    throw new Error(res.error || res.data?.error || `Gagal refresh kredensial (HTTP ${res.status})`);
  }
  return res.data || { status: "ok" };
}

export async function startCpaOAuth(provider = "antigravity") {
  // AIconnect/AIClient2API mengelola OAuth melalui dashboard webnya sendiri.
  // Jangan memanggil endpoint management CLIProxy lama yang tidak tersedia di port 3013.
  if (baseUrl().includes(":3013")) return { provider, url: aiconnectLoginUrl(), state: "aiconnect-dashboard" };
  const allowed = ["antigravity", "claude", "codex", "kimi", "kimi-ai", "xai", "devin", "meta"];
  const p = String(provider || "").toLowerCase();
  if (!allowed.includes(p)) throw new Error(`Provider OAuth tidak didukung: ${provider}`);

  const res = await request(`/v8/management/oauth/auth-url?provider=${encodeURIComponent(p)}`, {
    key: "mgmt",
  });
  if (!res.ok || res.data?.status === "error" || !res.data?.url) {
    throw new Error(res.error || res.data?.error || `Gagal membuat URL login (HTTP ${res.status})`);
  }
  return { provider: p, url: res.data.url, state: res.data.state || "" };
}

export async function getCpaOAuthStatus(state) {
  if (!state) throw new Error("state wajib diisi.");
  const res = await request(`/v8/management/oauth/status?state=${encodeURIComponent(state)}`, {
    key: "mgmt",
  });
  if (!res.ok) {
    throw new Error(res.error || res.data?.error || `Gagal cek status (HTTP ${res.status})`);
  }
  return res.data || {};
}

export async function submitCpaOAuthCallback({ provider, redirectUrl, state, code, error }) {
  const payload = {};
  if (provider) payload.provider = provider;
  if (redirectUrl) payload.redirect_url = redirectUrl;
  if (state) payload.state = state;
  if (code) payload.code = code;
  if (error) payload.error = error;

  if (!redirectUrl && !(state && (code || error))) {
    throw new Error("Masukkan URL callback lengkap (mengandung code & state).");
  }

  const res = await request("/v8/management/oauth/callback", {
    method: "POST",
    key: "mgmt",
    body: payload,
    timeoutMs: 20000,
  });
  if (!res.ok || (res.data && res.data.status === "error")) {
    throw new Error(res.error || res.data?.error || `Callback gagal (HTTP ${res.status})`);
  }
  return res.data || { status: "ok" };
}
