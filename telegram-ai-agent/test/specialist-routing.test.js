import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSpecialist } from '../src/services/specialist-router.js';

function withRoutingEnv(run) {
  const settings = {
    PI_PROVIDER: 'aiconnect', PI_MODEL: 'openai-codex-oauth:default',
    PI_AUTO_SPECIALIST: 'true', PI_CODER_PROVIDER: 'coder-alias',
    PI_CODER_MODEL: 'openai-codex-oauth:coder',
    PI_WRITER_PROVIDER: 'writer-alias', PI_WRITER_MODEL: 'gemini-antigravity:writer',
  };
  const before = Object.fromEntries(Object.keys(settings).map(k => [k, process.env[k]]));
  Object.assign(process.env, settings);
  try { run(); } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
}

for (const selectedModel of [
  'openai-codex-oauth:gpt-5.6-sol',
  'gemini-antigravity:gemini-4-hydrogen-high',
  'gemini-antigravity:gemini-claude-sonnet-4-6',
]) {
  test(`manual selection preserves provider-qualified routing: ${selectedModel}`, () => {
    withRoutingEnv(() => {
      for (const [userMessage, role] of [['perbaiki bug API', 'coder'], ['buat caption produk', 'writer'], ['halo', 'coder']]) {
        const result = resolveSpecialist({ userMessage, selectedModel });
        assert.equal(result.model, selectedModel);
        assert.equal(result.provider, 'aiconnect');
        assert.equal(result.role, role);
      }
    });
  });
}

test('automatic jobs without a manual choice retain specialist defaults', () => {
  withRoutingEnv(() => {
    assert.equal(resolveSpecialist({ userMessage: 'perbaiki bug' }).model, 'openai-codex-oauth:coder');
    assert.equal(resolveSpecialist({ userMessage: 'buat caption' }).model, 'gemini-antigravity:writer');
    assert.equal(resolveSpecialist({ userMessage: 'buat caption' }).provider, 'writer-alias');
  });
});

test('explicit retry override takes precedence over the saved manual choice', () => {
  withRoutingEnv(() => {
    const result = resolveSpecialist({ selectedModel: 'gemini-antigravity:old', modelOverride: 'openai-codex-oauth:fallback' });
    assert.equal(result.model, 'openai-codex-oauth:fallback');
    assert.equal(result.provider, 'aiconnect');
    assert.equal(result.role, 'default');
  });
});

test('manual choice is respected with automatic specialists disabled', () => {
  withRoutingEnv(() => {
    process.env.PI_AUTO_SPECIALIST = 'false';
    assert.equal(resolveSpecialist({ selectedModel: 'gemini-antigravity:chosen' }).model, 'gemini-antigravity:chosen');
  });
});
