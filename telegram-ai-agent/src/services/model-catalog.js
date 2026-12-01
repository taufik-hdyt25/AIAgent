// The gateway owns routing; keep its provider-qualified IDs intact end to end.
export function getGatewayBaseUrl() {
  return (process.env.AICONNECT_URL || process.env.CLIPROXY_URL || "http://127.0.0.1:3013").replace(/\/+$/, "");
}

export function unifiedModelUrl(baseUrl) {
  try {
    const url = new URL(baseUrl);
    const gateway = new URL(getGatewayBaseUrl());
    if (!process.env.AICONNECT_URL && gateway.port !== "3013") return baseUrl;
    if (url.origin !== gateway.origin) return baseUrl;
    const root = gateway.pathname.replace(/\/+$/, "");
    const relative = url.pathname.slice(root.length);
    if (!url.pathname.startsWith(root) || !/^\/(?:v1|auto(?:\/v1)?|gemini-antigravity(?:\/v1)?|openai-codex(?:-oauth)?(?:\/v1)?)?\/?$/.test(relative)) return baseUrl;
    return `${gateway.origin}${root}/auto/v1`;
  } catch {
    return baseUrl;
  }
}

export const modelId = (model) => typeof model === "string" ? model : model?.id || "";

export function hasCustomSelection(custom, providerId, previousCatalog = []) {
  if (custom?.piProvider !== providerId || !Array.isArray(custom.piModels)) return false;
  if (custom.piModelSelection) return custom.piModelSelection === "custom";
  // Migrate legacy lists: an exact catalog snapshot meant 'show all'.
  const ids = (list) => list.map(modelId).sort().join("\n");
  return ids(custom.piModels) !== ids(previousCatalog);
}

export function resolveCatalogId(id, catalog) {
  if (catalog.some((m) => modelId(m) === id)) return id;
  // Old single-provider configurations used IDs without gateway prefixes.
  if (id && !id.includes(":")) {
    const matches = catalog.filter((m) => modelId(m).endsWith(`:${id}`));
    if (matches.length === 1) return modelId(matches[0]);
  }
  return null;
}

export function visibleCatalog(custom, providerId, catalog, previousCatalog = catalog) {
  if (!hasCustomSelection(custom, providerId, previousCatalog)) return catalog;
  const allowed = new Set(custom.piModels.map((m) => resolveCatalogId(modelId(m), catalog)).filter(Boolean));
  return catalog.filter((m) => allowed.has(modelId(m)));
}
