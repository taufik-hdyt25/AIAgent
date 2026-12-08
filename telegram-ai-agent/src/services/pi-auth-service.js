import { randomUUID } from 'node:crypto';
import { isLegacyGatewayProvider } from './model-catalog.js';

const DEFAULT_MODEL = 'openai-codex/gpt-5.6-luna';
const LOGIN_TIMEOUT_MS = 5 * 60_000;
let sharedService;

async function registerExtensionProviders(runtime, { allowNetwork = false } = {}) {
  try {
    const { DefaultResourceLoader, getAgentDir } = await import('@earendil-works/pi-coding-agent');
    if (typeof DefaultResourceLoader !== 'function' || typeof getAgentDir !== 'function') return;
    const loader = new DefaultResourceLoader({ cwd: process.cwd(), agentDir: getAgentDir() });
    await loader.reload();
    const exts = loader.getExtensions();
    for (const reg of exts.runtime?.pendingProviderRegistrations || []) {
      if (reg?.name && reg?.config && typeof runtime.registerProvider === 'function') {
        runtime.registerProvider(reg.name, reg.config);
      }
    }
    if (typeof runtime.refresh === 'function') {
      await runtime.refresh({ allowNetwork })
        .catch(() => (allowNetwork ? runtime.refresh({ allowNetwork: false }) : undefined))
        .catch(() => {});
    }
  } catch (err) {
    console.warn('[PiAuth] Gagal memuat provider ekstensi Pi:', err?.message || err);
  }
}

export async function getPiAuthService() {
  if (!sharedService) {
    sharedService = import('@earendil-works/pi-coding-agent')
      .then(async ({ ModelRuntime }) => {
        const runtime = await ModelRuntime.create({ refreshOnCreate: false });
        await registerExtensionProviders(runtime);
        return runtime;
      })
      .then(createPiAuthService)
      .catch((error) => { sharedService = null; throw error; });
  }
  return sharedService;
}

export function createPiAuthService(runtime, { fetchUsage = fetch } = {}) {
  let active = null;

  const publicFlow = (flow) => {
    if (!flow) return null;
    return {
      id: flow.id,
      provider: flow.provider,
      state: flow.state,
      url: flow.url,
      prompt: flow.prompt && { type: flow.prompt.type, message: flow.prompt.message, placeholder: flow.prompt.placeholder },
      error: flow.error,
    };
  };

  const providers = () => runtime.getProviders().filter((p) =>
    !isLegacyGatewayProvider(p.id, p.baseUrl) && (p.auth?.oauth?.login || p.auth?.apiKey?.login));

  return {
    async codexUsage() {
      try {
        const signal = AbortSignal.timeout(8000);
        const provider = 'openai-codex';
        const status = await runtime.checkAuth(provider, { signal });
        if (status?.type !== 'oauth') return { state: 'not_connected' };
        const resolved = await runtime.getAuth(provider, { signal });
        const token = resolved?.auth?.apiKey;
        const parts = typeof token === 'string' ? token.split('.') : [];
        if (parts.length !== 3) return { state: 'unavailable' };
        const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        const accountId = claims?.['https://api.openai.com/auth']?.chatgpt_account_id;
        if (typeof accountId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(accountId)) return { state: 'unavailable' };

        const response = await fetchUsage('https://chatgpt.com/backend-api/wham/usage', {
          headers: { Authorization: `Bearer ${token}`, 'chatgpt-account-id': accountId, Accept: 'application/json' },
          redirect: 'error', signal,
        });
        if (!response.ok) return { state: 'unavailable' };
        const { rate_limit: limits } = await response.json();
        const readWindow = (seconds) => {
          const window = [limits?.primary_window, limits?.secondary_window].find(w => w?.limit_window_seconds === seconds);
          const used = window?.used_percent;
          if (!Number.isFinite(used) || used < 0 || used > 100) return null;
          const reset = Number.isFinite(window.reset_at) && window.reset_at > 0 ? new Date(window.reset_at * 1000) : null;
          return { remainingPercent: 100 - used, resetsAt: reset && Number.isFinite(reset.getTime()) ? reset.toISOString() : null };
        };
        const windows = { fiveHour: readWindow(18000), weekly: readWindow(604800) };
        return windows.fiveHour || windows.weekly ? { state: 'available', windows } : { state: 'unavailable' };
      } catch {
        return { state: 'unavailable' };
      }
    },
    async status({ refresh = false } = {}) {
      if (refresh && typeof runtime.registerProvider === 'function') {
        await registerExtensionProviders(runtime, { allowNetwork: true });
      }
      const configured = await Promise.all(providers().map(async (p) => {
        const auth = await runtime.checkAuth(p.id).catch(() => null);
        return {
          id: p.id,
          name: p.name || p.id,
          authType: p.auth?.oauth?.login ? 'oauth' : 'api_key',
          configured: Boolean(auth),
          credentialSource: auth?.type === 'api_key' ? auth.source || null : null,
        };
      }));
      const allowed = new Set(configured.filter((p) => p.configured).map((p) => p.id));
      const models = runtime.getModels().filter((m) => allowed.has(m.provider) && !isLegacyGatewayProvider(m.provider, m.baseUrl))
        .map((m) => ({ id: `${m.provider}/${m.id}`, name: m.name || m.id, provider: m.provider, baseUrl: m.baseUrl || '' }));
      return { providers: configured, models, defaultModel: DEFAULT_MODEL, login: publicFlow(active) };
    },
    async start(providerId) {
      const provider = providers().find((p) => p.id === providerId);
      if (!provider) throw new Error('Provider tidak mendukung login Pi.');
      if (active && !['complete', 'error', 'cancelled'].includes(active.state)) throw new Error('Login lain sedang berlangsung.');
      const type = provider.auth?.oauth?.login ? 'oauth' : 'api_key';
      const flow = { id: randomUUID(), provider: providerId, state: 'starting', url: '', prompt: null, error: null, resolver: null };
      active = flow;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), LOGIN_TIMEOUT_MS);
      timer.unref?.();
      const changed = () => { flow.onChange?.(); flow.onChange = null; };
      flow.task = runtime.login(providerId, type, {
        signal: controller.signal,
        notify(event) {
          if (event.type === 'auth_url') {
            flow.url = event.url;
            flow.state = 'waiting';
            changed();
          } else if (event.type === 'device_code') {
            flow.url = event.verificationUri;
            flow.prompt = { type: 'device_code', message: event.userCode };
            flow.state = 'waiting';
            changed();
          }
        },
        prompt(prompt) {
          if (flow.resolver) return Promise.reject(new Error('Login sudah menunggu jawaban.'));
          flow.state = 'waiting';
          flow.prompt = prompt;
          changed();
          return new Promise((resolve, reject) => {
            flow.resolver = resolve;
            controller.signal.addEventListener('abort', () => reject(new Error('Login kedaluwarsa.')), { once: true });
          });
        },
      }).then(async () => {
        if (typeof runtime.refresh === 'function') {
          await runtime.refresh({ allowNetwork: true })
            .catch(() => runtime.refresh({ allowNetwork: false }))
            .catch(() => {});
        }
        flow.state = 'complete';
        flow.prompt = null;
        changed();
      }).catch(() => {
        flow.state = 'error';
        flow.error = 'Login Pi gagal atau kedaluwarsa. Silakan ulangi.';
        flow.prompt = null;
        changed();
      }).finally(() => clearTimeout(timer));
      if (flow.state === 'starting') {
        let startTimer;
        await Promise.race([
          new Promise((resolve) => { flow.onChange = resolve; }),
          flow.task,
          new Promise((resolve) => { startTimer = setTimeout(resolve, 8_000); }),
        ]);
        clearTimeout(startTimer);
      }
      return publicFlow(flow);
    },
    current(id) {
      if (!active || active.id !== id) throw new Error('Sesi login tidak ada.');
      return publicFlow(active);
    },
    async answer(id, value) {
      if (!active || active.id !== id || !active.resolver) throw new Error('Tidak ada pertanyaan login yang menunggu jawaban.');
      if (typeof value !== 'string' || !value.trim() || value.length > 8192) throw new Error('Jawaban login tidak valid.');
      const flow = active;
      const resolve = flow.resolver;
      flow.resolver = null;
      flow.prompt = null;
      flow.state = 'processing';
      resolve(value.trim());
      let waitTimer;
      await Promise.race([flow.task, new Promise((done) => { waitTimer = setTimeout(done, 15_000); waitTimer.unref?.(); })]);
      clearTimeout(waitTimer);
      return publicFlow(flow);
    },
  };
}
