import test from 'node:test';
import assert from 'node:assert/strict';
import { hasCustomSelection, visibleCatalog, resolveCatalogId, resolvePiCliTarget, isLegacyGatewayProvider } from '../src/services/model-catalog.js';

const catalog = [{ id: 'openai-codex/gpt-5.6-luna' }, { id: 'openai-codex/gpt-5.6-sol' }];

test('display preferences remain scoped to the selected Pi provider', () => {
  assert.equal(hasCustomSelection({ piProvider: 'openai-codex', piModels: catalog }, 'openai-codex', catalog), false);
  assert.deepEqual(visibleCatalog({ piProvider: 'openai-codex', piModels: [], piModelSelection: 'custom' }, 'openai-codex', catalog), []);
  assert.deepEqual(visibleCatalog({ piProvider: 'other', piModels: [] }, 'openai-codex', catalog), catalog);
  assert.deepEqual(visibleCatalog({ piProvider: 'openai-codex', piModels: [catalog[1]] }, 'openai-codex', catalog), [catalog[1]]);
  assert.equal(resolveCatalogId('missing', catalog), null);
});

test('old gateway providers and selections cannot route Pi CLI', () => {
  assert.equal(isLegacyGatewayProvider('local-pi'), true);
  assert.equal(isLegacyGatewayProvider('custom', 'http://127.0.0.1:3013/auto/v1'), true);
  assert.equal(isLegacyGatewayProvider('custom', 'http://127.0.0.1:8317/v1'), true);
  assert.equal(isLegacyGatewayProvider('custom', 'https://thstudio.id/pi-api/v1'), true);
  assert.equal(isLegacyGatewayProvider('custom', 'https://api.deepseek.com/v1'), false);
  assert.deepEqual(resolvePiCliTarget('a2-codex', 'gemini-3-flash'), { provider: 'openai-codex', model: 'gpt-5.6-luna' });
  assert.deepEqual(resolvePiCliTarget('openai-codex', 'local-pi/gemini-3-flash'), { provider: 'openai-codex', model: 'gpt-5.6-luna' });
  assert.deepEqual(resolvePiCliTarget('deepseek', 'deepseek/deepseek-chat'), { provider: 'deepseek', model: 'deepseek-chat' });
});
