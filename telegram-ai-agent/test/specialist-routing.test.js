import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSpecialist } from '../src/services/specialist-router.js';

function withRoutingEnv(settings, run) {
  const before = Object.fromEntries(Object.keys(settings).map(k => [k, process.env[k]]));
  Object.assign(process.env, settings);
  try { run(); } finally {
    for (const [k, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[k]; else process.env[k] = value;
    }
  }
}

const legacy = {
  PI_PROVIDER: 'aiconnect', PI_MODEL: 'openai-codex-oauth:gpt-5.6-luna', PI_AUTO_SPECIALIST: 'true',
  PI_CODER_PROVIDER: 'a2-codex', PI_CODER_MODEL: 'gemini-4-hydrogen-xhigh',
  PI_WRITER_PROVIDER: 'a2-codex', PI_WRITER_MODEL: 'gemini-3-flash',
};

test('saved gateway defaults and automatic specialists use native Codex', () => {
  withRoutingEnv(legacy, () => {
    for (const message of ['perbaiki bug API', 'buat caption produk', 'halo']) {
      const result = resolveSpecialist({ userMessage: message });
      assert.equal(result.provider, 'openai-codex');
      assert.equal(result.model, 'openai-codex/gpt-5.6-luna');
    }
  });
});

test('a stale manual gateway model is not routed back to AI Connect', () => {
  withRoutingEnv(legacy, () => {
    const result = resolveSpecialist({ selectedModel: 'aiconnect/openai-codex-oauth:gpt-5.6-luna' });
    assert.equal(result.provider, 'openai-codex');
    assert.equal(result.model, 'openai-codex/gpt-5.6-luna');
  });
});

test('explicit native selection wins and custom provider models remain selectable', () => {
  withRoutingEnv({ PI_PROVIDER: 'deepseek', PI_MODEL: 'deepseek/deepseek-chat', PI_AUTO_SPECIALIST: 'true', PI_CODER_PROVIDER: 'deepseek', PI_CODER_MODEL: 'deepseek/deepseek-chat', PI_WRITER_PROVIDER: 'deepseek', PI_WRITER_MODEL: 'deepseek/deepseek-chat' }, () => {
    assert.equal(resolveSpecialist({ selectedModel: 'deepseek/deepseek-reasoner' }).model, 'deepseek/deepseek-reasoner');
    const result = resolveSpecialist({ selectedModel: 'deepseek/deepseek-chat', modelOverride: 'openai-codex/gpt-5.6-luna' });
    assert.equal(result.model, 'openai-codex/gpt-5.6-luna');
    assert.equal(result.role, 'default');
  });
});

test('disabling specialists retains manual model but still blocks legacy provider', () => {
  withRoutingEnv({ ...legacy, PI_AUTO_SPECIALIST: 'false' }, () => {
    const result = resolveSpecialist({ selectedModel: 'aiconnect/gemini-antigravity:writer' });
    assert.equal(result.provider, 'openai-codex');
    assert.equal(result.model, 'openai-codex/gpt-5.6-luna');
  });
});
