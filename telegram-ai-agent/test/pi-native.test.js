import test from 'node:test';
import assert from 'node:assert/strict';
import { createPiAuthService } from '../src/services/pi-auth-service.js';
import { isLegacyGatewayProvider, sanitizePiModelSelection } from '../src/services/model-catalog.js';

const makeRuntime = (login) => ({
  getProviders: () => [
    { id: 'openai-codex', name: 'OpenAI Codex', auth: { oauth: { login() {} } } },
    { id: 'anthropic', name: 'Anthropic', auth: { oauth: { login() {} } } },
  ],
  getModels: () => [
    { provider: 'openai-codex', id: 'gpt-5.6-luna', name: 'GPT Luna', type: 'chat' },
    { provider: 'anthropic', id: 'claude-test', name: 'Claude Test', type: 'chat' },
  ],
  checkAuth: async (id) => id === 'openai-codex' ? { type: 'oauth', source: 'OAuth' } : null,
  login,
});

test('gateway IDs and saved selections cannot route a request back through AI Connect', () => {
  assert.equal(isLegacyGatewayProvider('aiconnect'), true);
  assert.equal(isLegacyGatewayProvider('a2-codex'), true);
  assert.equal(isLegacyGatewayProvider('cliproxy'), true);
  assert.equal(isLegacyGatewayProvider('local-pi', 'http://127.0.0.1:3013/auto/v1'), true);
  assert.equal(isLegacyGatewayProvider('openai-codex'), false);
  assert.equal(sanitizePiModelSelection('aiconnect/openai-codex-oauth:gpt-5.6-luna'), 'openai-codex/gpt-5.6-luna');
  assert.equal(sanitizePiModelSelection('openai-codex/gpt-5.6-luna'), 'openai-codex/gpt-5.6-luna');
});

test('Pi auth returns catalog and status without credential data', async () => {
  const service = createPiAuthService(makeRuntime(async () => ({ type: 'oauth', access: 'private-token', refresh: 'private-refresh' })));
  const data = await service.status();
  assert.deepEqual(data.providers.map(({ id, authType, configured }) => ({ id, authType, configured })),
    [{ id: 'openai-codex', authType: 'oauth', configured: true }, { id: 'anthropic', authType: 'oauth', configured: false }]);
  assert.deepEqual(data.models.map(m => m.id), ['openai-codex/gpt-5.6-luna']);
  assert.doesNotMatch(JSON.stringify(data), /private-token|private-refresh|access|refresh/);
});

test('Pi OAuth login uses the SDK, never echoes the credential, and accepts one callback', async () => {
  let answer;
  const runtime = makeRuntime(async (id, type, interaction) => {
    assert.equal(id, 'openai-codex');
    assert.equal(type, 'oauth');
    interaction.notify({ type: 'auth_url', url: 'https://auth.example/authorize', instructions: 'Buka URL' });
    answer = await interaction.prompt({ type: 'manual_code', message: 'Tempel URL callback' });
    return { type: 'oauth', access: 'private-token', refresh: 'private-refresh' };
  });
  const service = createPiAuthService(runtime);
  const started = await service.start('openai-codex');
  assert.equal(started.url, 'https://auth.example/authorize');
  assert.equal(started.prompt.type, 'manual_code');
  assert.doesNotMatch(JSON.stringify(started), /private-token|private-refresh/);
  await assert.rejects(service.start('openai-codex'), /berlangsung/i);
  const finished = await service.answer(started.id, 'http://localhost/callback?code=private-code');
  assert.equal(answer, 'http://localhost/callback?code=private-code');
  assert.equal(finished.state, 'complete');
  assert.doesNotMatch(JSON.stringify(finished), /private-token|private-refresh|private-code/);
  await assert.rejects(service.answer(started.id, 'again'), /tidak ada/i);
});
