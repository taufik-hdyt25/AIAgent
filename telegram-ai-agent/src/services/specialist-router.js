import { isLegacyGatewayProvider, sanitizePiModelSelection } from './model-catalog.js';

const WRITER_RE = /\b(caption|copywriting|artikel|blog|seo|konten|promosi|promo|iklan|marketing|play\s*store|deskripsi\s*(app|aplikasi|produk)?|release\s*notes|headline|hashtag|ide\s*(topik|konten)|judul|script\s*video|terjemah|translate|storytelling|tagline|slogan)\b/gi;
const CODER_RE = /\b(code|kode|coding|bug|error|fix|perbaiki|debug|build|compile|deploy|server|vps|nginx|pm2|systemd|docker|sql|postgres|psql|prisma|git|commit|push|pull|rebase|api|endpoint|kotlin|gradle|android|apk|aab|next\.?js|react|typescript|javascript|node|python|bash|shell|log|ssh|port|crash|exception|401|404|500|502|503|oom|heap)\b/gi;

function countMatches(text, regex) {
  const matches = text.match(regex);
  return matches ? matches.length : 0;
}

export function resolveSpecialist({ userMessage = "", targetProject = null, modelOverride = null, selectedModel = null } = {}) {
  const enabled = process.env.PI_AUTO_SPECIALIST !== "false";
  const defaultModel = sanitizePiModelSelection(process.env.PI_MODEL);
  const rawProvider = process.env.PI_PROVIDER || 'openai-codex';
  const activeProvider = isLegacyGatewayProvider(rawProvider) ? 'openai-codex' : rawProvider;
  const coderProvider = isLegacyGatewayProvider(process.env.PI_CODER_PROVIDER) ? activeProvider : (process.env.PI_CODER_PROVIDER || activeProvider);
  const writerProvider = isLegacyGatewayProvider(process.env.PI_WRITER_PROVIDER) ? activeProvider : (process.env.PI_WRITER_PROVIDER || activeProvider);
  const coderModel = isLegacyGatewayProvider(process.env.PI_CODER_PROVIDER || rawProvider) ? defaultModel : sanitizePiModelSelection(process.env.PI_CODER_MODEL || defaultModel);
  const writerModel = isLegacyGatewayProvider(process.env.PI_WRITER_PROVIDER || rawProvider) ? defaultModel : sanitizePiModelSelection(process.env.PI_WRITER_MODEL || defaultModel);
  const selectedProvider = activeProvider;
  const manualModel = selectedModel ? sanitizePiModelSelection(selectedModel) : null;
  const override = modelOverride ? sanitizePiModelSelection(modelOverride) : null;

  if (!enabled || override) {
    return {
      role: 'default',
      provider: activeProvider,
      model: override || manualModel || defaultModel,
      systemHint: "",
    };
  }

  const text = String(userMessage || "");
  const writerHits = countMatches(text, WRITER_RE);
  const coderHits = countMatches(text, CODER_RE);

  if (writerHits > 0 && coderHits === 0) {
    return {
      role: "writer",
      provider: selectedModel ? selectedProvider : writerProvider,
      model: manualModel || writerModel,
      systemHint:
        "[Specialist Mode: Content & Marketing Writer] Fokus pada copywriting, SEO, caption, dan komunikasi natural berbahasa Indonesia. Jangan mengubah file kode kecuali diminta.",
    };
  }

  if (coderHits > 0 || targetProject) {
    return {
      role: "coder",
      provider: selectedModel ? selectedProvider : coderProvider,
      model: manualModel || coderModel,
      systemHint: "",
    };
  }

  return {
    role: "coder",
    provider: selectedModel ? selectedProvider : coderProvider,
    model: manualModel || coderModel,
    systemHint: "",
  };
}
