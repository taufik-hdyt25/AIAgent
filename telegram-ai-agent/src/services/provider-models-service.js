const TTL_MS = 5 * 60_000;
const cache = new Map();
const inFlight = new Map();

export function clearProviderModelCache() {
  cache.clear();
  inFlight.clear();
}

// Ask the provider which models this account may use. Returns null when the
// answer is unknown (no key, network error, non-JSON), so callers keep the Pi
// catalog instead of hiding models on a failed check.
export async function fetchProviderModelIds({ providerId, baseUrl, apiKey, timeoutMs = 4000 } = {}) {
  if (!providerId || !baseUrl || !apiKey) return null;
  const key = `${providerId}|${baseUrl}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.ids;
  if (inFlight.has(key)) return inFlight.get(key);

  const task = (async () => {
    try {
      const response = await fetch(`${String(baseUrl).replace(/\/+$/, "")}/models`, {
        headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) return null;
      const data = await response.json();
      const list = Array.isArray(data?.data) ? data.data : Array.isArray(data?.models) ? data.models : [];
      const ids = new Set(list.map((m) => (typeof m === "string" ? m : m?.id)).filter(Boolean));
      if (!ids.size) return null;
      cache.set(key, { ids, expiresAt: Date.now() + TTL_MS });
      return ids;
    } catch {
      return null;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, task);
  return task;
}

export function providerModelIdsForEnv(source) {
  const name = String(source || "");
  if (!/^[A-Z][A-Z0-9_]*$/.test(name)) return null;
  return process.env[name] || null;
}
