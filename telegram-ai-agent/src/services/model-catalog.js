export const DEFAULT_NATIVE_PI_MODEL = 'openai-codex/gpt-5.6-luna';

export function isLegacyGatewayProvider(id, baseUrl = '') {
  if (['aiconnect', 'a2-codex', 'cliproxy', 'local-pi'].includes(String(id || '').toLowerCase())) return true;
  try {
    const url = new URL(baseUrl);
    const legacyUrl = process.env.AICONNECT_URL || '';
    return ['3013', '8317'].includes(url.port) || /\/pi-api(?:\/|$)/i.test(url.pathname)
      || Boolean(legacyUrl && url.origin === new URL(legacyUrl).origin);
  } catch {
    return false;
  }
}

export function sanitizePiModelSelection(model) {
  const id = String(model || '').trim();
  const provider = id.split('/')[0];
  return !id || isLegacyGatewayProvider(provider) || /^(?:openai-codex-oauth|gemini-antigravity):/.test(id)
    ? DEFAULT_NATIVE_PI_MODEL : id;
}

export function resolvePiCliTarget(provider, model) {
  if (isLegacyGatewayProvider(provider)) return { provider: 'openai-codex', model: 'gpt-5.6-luna' };
  const selected = sanitizePiModelSelection(model);
  const slash = selected.indexOf('/');
  if (slash > 0) return { provider: selected.slice(0, slash), model: selected.slice(slash + 1) };
  return { provider: provider || 'openai-codex', model: selected };
}

export const modelId = (model) => typeof model === 'string' ? model : model?.id || '';

export function hasCustomSelection(custom, providerId, previousCatalog = []) {
  if (custom?.piProvider !== providerId || !Array.isArray(custom.piModels)) return false;
  if (custom.piModelSelection) return custom.piModelSelection === 'custom';
  const ids = (list) => list.map(modelId).sort().join('\n');
  return ids(custom.piModels) !== ids(previousCatalog);
}

export function resolveCatalogId(id, catalog) {
  if (catalog.some((m) => modelId(m) === id)) return id;
  if (id && !id.includes(':')) {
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
