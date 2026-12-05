// Keep provider diagnostics in server logs, never in chat bubbles.
export function shortChatError(error) {
  const detail = String(error?.message || error || '');
  if (/MODEL_CAPACITY_EXHAUSTED|No capacity|\b503\b|UNAVAILABLE/i.test(detail)) {
    return 'Model sedang sibuk. Coba lagi nanti atau ganti model.';
  }
  if (/RESOURCE_EXHAUSTED|\b429\b|rate.?limit|quota|cooldown/i.test(detail)) {
    return 'Kuota model sedang terbatas. Coba lagi nanti atau ganti model.';
  }
  if (/timed?\s*out|timeout/i.test(detail)) return 'Model terlalu lama merespons. Coba lagi.';
  return 'Model gagal merespons. Coba lagi atau ganti model.';
}

export function getPiChatText(result, parser) {
  const error = parser.getError();
  // Pi can exit successfully even when its final assistant event is an error.
  if (error || result.error || result.code !== 0) {
    throw new Error(String(error || result.error || result.stderr || 'Active model failed'));
  }
  const text = parser.getText();
  // Raw stdout is NDJSON, not an assistant response.
  if (!text) throw new Error('Model returned no text');
  return text;
}
