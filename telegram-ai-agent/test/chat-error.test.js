import test from 'node:test';
import assert from 'node:assert/strict';
import { shortChatError, getPiChatText } from '../src/services/chat-error.js';
import { createPiEventParser } from '../src/services/pi-event-parser.js';

for (const [detail, expected] of [
  ['503 MODEL_CAPACITY_EXHAUSTED ' + 'private upstream diagnostics '.repeat(100), 'Model sedang sibuk. Coba lagi nanti atau ganti model.'],
  ['429 RESOURCE_EXHAUSTED', 'Kuota model sedang terbatas. Coba lagi nanti atau ganti model.'],
  ['Generation timed out', 'Model terlalu lama merespons. Coba lagi.'],
  ['secret internal failure', 'Model gagal merespons. Coba lagi atau ganti model.'],
]) {
  test('short chat error: ' + detail.slice(0, 30), () => {
    assert.equal(shortChatError(new Error(detail)), expected);
    assert.ok(expected.length < 100);
  });
}

test('Pi error with exit code zero never becomes a raw NDJSON chat response', () => {
  const parser = createPiEventParser();
  const stdout = JSON.stringify({ type: 'message_end', message: {
    role: 'assistant', content: [], stopReason: 'error', errorMessage: '503 MODEL_CAPACITY_EXHAUSTED',
  } }) + '\n';
  parser.push(stdout);
  assert.throws(() => getPiChatText({ code: 0, stdout }, parser), /MODEL_CAPACITY_EXHAUSTED/);
});

test('successful assistant text is preserved and empty NDJSON is rejected', () => {
  const parser = createPiEventParser();
  assert.throws(() => getPiChatText({ code: 0, stdout: '{"type":"agent_end"}' }, parser), /no text/);
  parser.push(JSON.stringify({ type: 'message_end', message: {
    role: 'assistant', content: [{ type: 'text', text: 'OK' }], stopReason: 'stop',
  } }) + '\n');
  assert.equal(getPiChatText({ code: 0 }, parser), 'OK');
});
