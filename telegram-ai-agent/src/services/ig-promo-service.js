import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { runProcess } from "./cli-runner.js";
import { createPiEventParser } from "./pi-event-parser.js";
import { resolvePiCliTarget } from "./model-catalog.js";

const TIMEZONE = "Asia/Jakarta";
const PROMO_MEDIA_DIR = path.join(os.homedir(), ".th-agent", "data", "promo-media");
const STATE_FILE = path.join(os.homedir(), ".th-agent", "data", "ig-promo-state.json");
const GRAPH_API_VERSION = "v21.0";

let dailyTimer = null;

export const APP_PROMO_CATALOG = [
  {
    id: "th-digital",
    name: "TH Digital",
    projectDir: "th-digital",
    url: "https://digital-product.thstudio.web.id/",
    accentColor: "#7C3AED",
    palette: "violet (#6D4AFF), soft lavender, crisp white",
    visualConcept: "3D floating mockups of a sleek digital tablet displaying a clean productivity planner, a modern hardcover e-book cover, and floating PDF checklist sheets on a clean soft lavender studio backdrop",
    summary: "Toko produk digital Indonesia berisi e-book, workbook, planner, dan checklist PDF praktis. Bayar instan via QRIS, langsung unduh & terkirim otomatis ke email.",
    audience: "Pekerja, mahasiswa, kreator, dan pelaku UMKM Indonesia yang butuh panduan/template praktis.",
  },
  {
    id: "kataku",
    name: "Kataku",
    projectDir: "kataku",
    url: "Google Play Store (Kataku - TH Studio)",
    accentColor: "#10B981",
    palette: "emerald green, warm amber, clean tactile 3D",
    visualConcept: "3D smartphone screen showing a cozy crossword puzzle grid and circular letter wheel with tactile wooden/amber letter tiles floating around in warm studio lighting",
    summary: "Game teka-teki susun kata bahasa Indonesia di Android untuk mengasah otak dan kosakata dengan ratusan level dan chapter menantang.",
    audience: "Pengguna Android Indonesia yang suka game santai, teka-teki kata, dan asah otak.",
  },
  {
    id: "my-weton",
    name: "My Weton (Kalender Jawa)",
    projectDir: "my-weton",
    url: "Google Play Store (My Weton - Kalender Jawa)",
    accentColor: "#F59E0B",
    palette: "royal Javanese gold, deep batik navy, warm cream",
    visualConcept: "3D smartphone displaying a refined Javanese calendar interface with subtle golden batik ornament motifs, crescent moon, and traditional geometric accents on a deep navy and cream background",
    summary: "Aplikasi Android Kalender Jawa lengkap untuk cek weton lahir, perhitungan neptu, kecocokan jodoh menurut Primbon, serta hari baik.",
    audience: "Masyarakat Indonesia yang mencari kalender Jawa, weton, dan primbon praktis di HP.",
  },
  {
    id: "th-quiz",
    name: "TH Quiz",
    projectDir: "th-quiz",
    url: "Google Play Store (TH Quiz - TH Studio)",
    accentColor: "#3B82F6",
    palette: "electric blue, vibrant orange, playful modern UI",
    visualConcept: "3D smartphone displaying a colorful multiple-choice quiz card interface surrounded by floating 3D golden trophy, question mark badges, and glowing checkmark icons",
    summary: "Game kuis edukasi dan pengetahuan umum interaktif di Android dengan beragam kategori soal, skor, dan tantangan seru.",
    audience: "Pelajar, mahasiswa, dan penggemar kuis trivia di Indonesia.",
  },
  {
    id: "th-blog",
    name: "TH Blog",
    projectDir: "th-blog",
    url: "https://blog.thstudio.web.id/",
    accentColor: "#06B6D4",
    palette: "indigo, cyan, clean editorial minimal",
    visualConcept: "Modern smartphone and minimalist floating article cards showing clean blog layouts, tech illustrations, and glowing reward coin icons on an indigo-cyan editorial background",
    summary: "Platform artikel teknologi, tips produktivitas, dan aplikasi Android baca artikel yang memberi poin reward untuk pembaca.",
    audience: "Pembaca artikel teknologi, tutorial AI, dan tips digital di Indonesia.",
  },
  {
    id: "artosku",
    name: "Artosku",
    projectDir: "Artosku",
    url: "Google Play Store (Artosku)",
    accentColor: "#14B8A6",
    palette: "fresh mint green, slate navy, clean finance UI",
    visualConcept: "3D smartphone showing a clean personal finance tracker with donut expense chart and wallet balance card, surrounded by floating minimalist coins and upward savings graph",
    summary: "Aplikasi pencatat keuangan pribadi dan anggaran harian/bulanan di Android yang simpel, cepat, dan membantu kontrol pengeluaran.",
    audience: "Pekerja dan anak muda Indonesia yang ingin mengatur cashflow dan tabungan.",
  },
  {
    id: "th-ai-prompt",
    name: "TH AI Prompt",
    projectDir: "th-ai-prompt",
    url: "Google Play Store (TH AI Prompt)",
    accentColor: "#A855F7",
    palette: "neon purple, dark slate, futuristic glow",
    visualConcept: "3D smartphone showing glowing AI prompt cards and magic sparkle icons floating over a sleek dark-slate futuristic desk setup with soft purple rim lighting",
    summary: "Aplikasi kumpulan prompt AI siap pakai dan generator ide untuk ChatGPT, Gemini, serta kebutuhan konten & kerja harian.",
    audience: "Konten kreator, marketer, pelajar, dan pengguna AI di Indonesia.",
  },
];

const CONTENT_ANGLES = [
  { id: "feature", label: "Highlight Fitur Utama" },
  { id: "problem-solution", label: "Masalah & Solusi Harian" },
  { id: "tips", label: "Tips Praktis + Soft Selling" },
  { id: "curiosity", label: "Hook Penasaran / Fakta Singkat" },
  { id: "cta", label: "Ajakan Coba Langsung" },
];

export function getPromoMediaDir() {
  fs.mkdirSync(PROMO_MEDIA_DIR, { recursive: true });
  return PROMO_MEDIA_DIR;
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return { lastAppIndex: -1, lastAngleIndex: -1, history: [] };
  }
}

function saveState(state) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch {}
}

function readExtraProjectContext(projectDir) {
  if (!projectDir) return "";
  const candidates = [
    path.join("/home/th-agent/projects", projectDir, "PROJECT_INFO.md"),
    path.join("/home/th-agent/projects", projectDir, "README.md"),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath, "utf8").slice(0, 700).trim();
      }
    } catch {}
  }
  return "";
}

function selectNextAppAndAngle(appId) {
  const state = loadState();
  let appIndex = appId ? APP_PROMO_CATALOG.findIndex((a) => a.id === appId) : -1;
  if (appIndex < 0) {
    appIndex = ((Number(state.lastAppIndex) || -1) + 1) % APP_PROMO_CATALOG.length;
  }
  const angleIndex = ((Number(state.lastAngleIndex) || -1) + 1) % CONTENT_ANGLES.length;
  return {
    state,
    appIndex,
    angleIndex,
    app: APP_PROMO_CATALOG[appIndex],
    angle: CONTENT_ANGLES[angleIndex],
  };
}

async function runPiWriterJson(prompt) {
  const { provider, model } = resolvePiCliTarget(
    process.env.PI_WRITER_PROVIDER || process.env.PI_PROVIDER,
    process.env.PI_WRITER_MODEL || process.env.PI_MODEL,
  );
  console.log(`[SpecialistRouter] role=writer provider=${provider} model=${model}`);
  const parser = createPiEventParser();
  const res = await runProcess({
    command: process.env.PI_BIN || "pi",
    args: [
      "--mode", "json", "--print", prompt,
      "--no-session", "--no-tools", "--no-mcp", "--no-extensions",
      "--no-skills", "--no-prompt-templates", "--no-context-files",
      "--thinking", "off",
      "--provider", provider, "--model", model,
    ],
    cwd: os.homedir(),
    timeoutMs: 60_000,
    maxTimeoutMs: 60_000,
    maxOutput: 24_000,
    env: { ...process.env, CI: "true", NONINTERACTIVE: "1" },
    onStdout: (c) => parser.push(c),
  });
  if (res.error || res.code !== 0) {
    throw new Error(String(res.stderr || res.error || "Writer AI gagal").slice(0, 220));
  }
  const raw = (parser.getText?.() || res.stdout || "").trim();
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Output Writer AI bukan JSON valid.");
  return JSON.parse(match[0]);
}

function resolveCloudflareConfig() {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  const model = (process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-1-schnell").trim();
  return { accountId, apiToken, model };
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text, maxChars = 26, maxLines = 3) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.slice(0, maxLines);
}

async function compositeSlideGraphic({ buffer, app, slide, slideIndex, totalSlides }) {
  let sharp;
  try {
    sharp = (await import("sharp")).default;
  } catch {
    return buffer;
  }

  const accent = app.accentColor || "#7C3AED";
  const badgeText = escapeXml(app.name.toUpperCase());
  const slidePill = `${slideIndex + 1} / ${totalSlides}`;

  let overlayBody = "";
  if (slideIndex === 0) {
    const headLines = wrapLines(slide.headline || app.name, 22, 3);
    const subLines = wrapLines(slide.subheadline || app.summary, 42, 2);
    const headYStart = 760 - (headLines.length - 1) * 60;
    const headSvg = headLines
      .map((ln, i) => `<text x="64" y="${headYStart + i * 62}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="54" font-weight="800" fill="#FFFFFF" letter-spacing="-0.5">${escapeXml(ln)}</text>`)
      .join("");
    const subSvg = subLines
      .map((ln, i) => `<text x="64" y="${headYStart + headLines.length * 62 + 12 + i * 34}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="25" font-weight="500" fill="#E2E8F0">${escapeXml(ln)}</text>`)
      .join("");

    overlayBody = `
      <defs>
        <linearGradient id="topGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#090D16" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#090D16" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="botGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#090D16" stop-opacity="0"/>
          <stop offset="45%" stop-color="#090D16" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#090D16" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1080" height="240" fill="url(#topGrad)"/>
      <rect x="0" y="540" width="1080" height="540" fill="url(#botGrad)"/>
      <rect x="60" y="56" width="${Math.min(460, 80 + badgeText.length * 16)}" height="48" rx="24" fill="${accent}"/>
      <text x="86" y="88" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="21" font-weight="800" fill="#FFFFFF" letter-spacing="1.2">${badgeText}</text>
      <rect x="910" y="56" width="110" height="44" rx="22" fill="#0F172A" fill-opacity="0.75" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="1.5"/>
      <text x="965" y="85" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="20" font-weight="700" fill="#F8FAFC">${slidePill}</text>
      ${headSvg}
      ${subSvg}
      <rect x="64" y="968" width="410" height="54" rx="27" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="1.5"/>
      <text x="92" y="1002" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">Geser untuk lihat detail  →</text>
      <text x="1016" y="1002" text-anchor="end" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="21" font-weight="600" fill="#CBD5E1">@thofficial.id</text>
    `;
  } else {
    const headLines = wrapLines(slide.headline || `Kenapa ${app.name}?`, 24, 2);
    const bullets = (Array.isArray(slide.bullets) && slide.bullets.length ? slide.bullets : [app.summary]).slice(0, 3);
    const cta = escapeXml(slide.ctaText || `Coba ${app.name} Sekarang`);
    const headSvg = headLines
      .map((ln, i) => `<text x="104" y="${238 + i * 56}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="44" font-weight="800" fill="#FFFFFF">${escapeXml(ln)}</text>`)
      .join("");
    const bulletsSvg = bullets
      .map((b, idx) => {
        const by = 395 + idx * 142;
        const bLines = wrapLines(b, 38, 2);
        const textSvg = bLines
          .map((bl, li) => `<text x="182" y="${by + (bLines.length === 1 ? 63 : 48 + li * 32)}" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="26" font-weight="600" fill="#F1F5F9">${escapeXml(bl)}</text>`)
          .join("");
        return `
          <rect x="104" y="${by}" width="872" height="112" rx="20" fill="#1E293B" fill-opacity="0.72" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5"/>
          <circle cx="144" cy="${by + 56}" r="18" fill="${accent}"/>
          <text x="144" y="${by + 63}" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="22" font-weight="800" fill="#FFFFFF">✓</text>
          ${textSvg}
        `;
      })
      .join("");

    overlayBody = `
      <rect x="0" y="0" width="1080" height="1080" fill="#090D16" fill-opacity="0.62"/>
      <rect x="64" y="96" width="952" height="888" rx="34" fill="#0F172A" fill-opacity="0.82" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2"/>
      <rect x="104" y="136" width="${Math.min(460, 80 + badgeText.length * 15)}" height="42" rx="21" fill="${accent}"/>
      <text x="128" y="164" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="19" font-weight="800" fill="#FFFFFF" letter-spacing="1">${badgeText}</text>
      <text x="972" y="164" text-anchor="end" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="20" font-weight="700" fill="#94A3B8">${slidePill}</text>
      ${headSvg}
      ${bulletsSvg}
      <rect x="104" y="848" width="872" height="82" rx="22" fill="${accent}"/>
      <text x="540" y="898" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="27" font-weight="800" fill="#FFFFFF">${cta}</text>
      <text x="540" y="962" text-anchor="middle" font-family="Liberation Sans, DejaVu Sans, sans-serif" font-size="19" font-weight="600" fill="#94A3B8">@thofficial.id  •  ${escapeXml(app.url)}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">${overlayBody}</svg>`;
  return sharp(buffer)
    .resize(1080, 1080, { fit: "cover" })
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 92 })
    .toBuffer();
}

async function buildGradientFallbackBuffer(accent = "#7C3AED") {
  const sharp = (await import("sharp")).default;
  const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0F172A"/>
        <stop offset="55%" stop-color="#1E1B4B"/>
        <stop offset="100%" stop-color="#0B1326"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="1080" fill="url(#g)"/>
    <circle cx="860" cy="200" r="260" fill="${accent}" fill-opacity="0.22"/>
    <circle cx="200" cy="860" r="280" fill="${accent}" fill-opacity="0.16"/>
  </svg>`;
  return sharp(Buffer.from(bgSvg)).jpeg({ quality: 92 }).toBuffer();
}

async function generateCloudflareImage({ imagePrompt, appId, overlay = null }) {
  const { accountId, apiToken, model } = resolveCloudflareConfig();
  if (!accountId || !apiToken) {
    throw new Error("CLOUDFLARE_ACCOUNT_ID atau CLOUDFLARE_API_TOKEN belum diisi di .env.");
  }
  const candidateModels = [...new Set([model, "@cf/black-forest-labs/flux-1-schnell"])];
  let imageBuffer = null;
  let lastError = null;

  for (const candModel of candidateModels) {
    try {
      const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${candModel}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt: imagePrompt }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Cloudflare image generation gagal (${res.status}): ${errText.slice(0, 180)}`);
      }
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const json = await res.json();
        const b64 = json?.result?.image;
        if (!b64) throw new Error("Cloudflare tidak mengembalikan data gambar.");
        imageBuffer = Buffer.from(b64, "base64");
      } else {
        imageBuffer = Buffer.from(await res.arrayBuffer());
      }
      break;
    } catch (err) {
      lastError = err;
      console.warn(`[IgPromo] Model gambar ${candModel} gagal (${err.message}), mencoba cadangan...`);
    }
  }

  if (!imageBuffer) {
    console.warn(`[IgPromo] Semua model Cloudflare gagal (${lastError?.message || "unknown"}), memakai gradient fallback.`);
    imageBuffer = await buildGradientFallbackBuffer(overlay?.app?.accentColor || "#7C3AED");
  }

  if (overlay) {
    imageBuffer = await compositeSlideGraphic({ buffer: imageBuffer, ...overlay });
  }

  const isPng = imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50;
  const filename = `${appId}-${Date.now()}.${isPng ? "png" : "jpg"}`;
  const filePath = path.join(getPromoMediaDir(), filename);
  fs.writeFileSync(filePath, imageBuffer);

  const baseUrl = (process.env.PUBLIC_BASE_URL || "https://ai.thstudio.web.id").replace(/\/+$/, "");
  return { filename, filePath, publicUrl: `${baseUrl}/promo-media/${filename}` };
}

async function createIgMediaContainer({ igUserId, token, payload }) {
  const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(igUserId)}/media`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, access_token: token }),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.id) {
    throw new Error(`IG media container gagal: ${json?.error?.message || res.status}`);
  }
  return json.id;
}

async function publishToInstagram({ imageUrls, caption }) {
  const token = (process.env.META_ACCESS_TOKEN || process.env.IG_ACCESS_TOKEN || "").trim();
  const igUserId = (process.env.IG_USER_ID || "").trim();
  if (!token || !igUserId) {
    return { published: false, status: "pending_token", reason: "META_ACCESS_TOKEN atau IG_USER_ID belum diatur di .env." };
  }

  let creationId;
  if (imageUrls.length > 1) {
    const childIds = await Promise.all(
      imageUrls.map((imageUrl) =>
        createIgMediaContainer({ igUserId, token, payload: { image_url: imageUrl, is_carousel_item: true } })
      )
    );
    await new Promise((r) => setTimeout(r, 2500));
    creationId = await createIgMediaContainer({
      igUserId,
      token,
      payload: { media_type: "CAROUSEL", children: childIds.join(","), caption },
    });
  } else {
    creationId = await createIgMediaContainer({
      igUserId,
      token,
      payload: { image_url: imageUrls[0], caption },
    });
  }

  // Wait briefly for Meta to process media before publishing
  await new Promise((r) => setTimeout(r, 2500));

  const pubRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creation_id: creationId, access_token: token }),
    signal: AbortSignal.timeout(30_000),
  });
  const pubJson = await pubRes.json().catch(() => ({}));
  if (!pubRes.ok || !pubJson.id) {
    throw new Error(`IG media_publish gagal: ${pubJson?.error?.message || pubRes.status}`);
  }
  return { published: true, status: "published", igMediaId: pubJson.id, creationId, slideCount: imageUrls.length };
}

export async function runIgPromoPipeline({ appId = "", bot = null, skipPublish = false } = {}) {
  const { state, appIndex, angleIndex, app, angle } = selectNextAppAndAngle(appId);
  const extraContext = readExtraProjectContext(app.projectDir);

  const writerPrompt = [
    `Kamu adalah Social Media Strategist untuk TH Studio (Instagram @thofficial.id).`,
    `Buat 1 konten Instagram Carousel (2 slide) untuk aplikasi berikut:`,
    `- Nama App: ${app.name}`,
    `- Deskripsi: ${app.summary}`,
    `- Target Audiens: ${app.audience}`,
    `- Link/Sumber: ${app.url}`,
    `- Palet Visual Brand: ${app.palette}`,
    `- Konsep Visual Wajib: ${app.visualConcept}`,
    `- Angle Hari Ini: ${angle.label}`,
    extraContext ? `- Context Tambahan Project:\n${extraContext}` : "",
    ``,
    `Balas HANYA JSON valid dengan format:`,
    `{`,
    `  "caption": "Caption Bahasa Indonesia yang natural, menarik, tidak kaku, ada hook di baris pertama, ajakan geser slide, CTA jelas, dan 5-7 hashtag relevan di akhir (maks 950 karakter).",`,
    `  "slides": [`,
    `    {`,
    `      "headline": "Headline Slide 1 Bahasa Indonesia yang kuat (4-7 kata)",`,
    `      "subheadline": "Subjudul singkat 1 kalimat (maks 12 kata)",`,
    `      "imagePrompt": "Slide 1 English prompt (Hero hook visual) for a 1:1 square modern social media graphic grounded directly in: ${app.visualConcept}. Brand palette: ${app.palette}. Clean studio lighting, sharp focus, strictly NO text, NO letters, NO numbers, NO watermarks."`,
    `    },`,
    `    {`,
    `      "headline": "Judul Slide 2 Bahasa Indonesia (3-6 kata, misal Keunggulan Utama)",`,
    `      "bullets": ["Manfaat 1 singkat (maks 7 kata)", "Manfaat 2 singkat (maks 7 kata)", "Manfaat 3 singkat (maks 7 kata)"],`,
    `      "ctaText": "CTA singkat Bahasa Indonesia (misal Coba Gratis Sekarang)",`,
    `      "imagePrompt": "Slide 2 English prompt (Feature/benefit close-up visual, different camera angle from Slide 1) for a 1:1 square graphic grounded directly in: ${app.visualConcept}. Brand palette: ${app.palette}. Clean studio lighting, sharp focus, strictly NO text, NO letters, NO numbers, NO watermarks."`,
    `    }`,
    `  ]`,
    `}`,
  ].filter(Boolean).join("\n");

  const draft = await runPiWriterJson(writerPrompt);
  const caption = String(draft.caption || "").trim();
  const rawSlides = Array.isArray(draft.slides) ? draft.slides.filter((s) => s && s.imagePrompt) : [];
  const slides = rawSlides.length >= 2
    ? rawSlides.slice(0, 3)
    : [
        { headline: app.name, subheadline: app.summary, imagePrompt: rawSlides[0]?.imagePrompt || `${app.visualConcept}, ${app.palette}, studio lighting, no text` },
        { headline: `Fitur Unggulan ${app.name}`, bullets: [app.summary], ctaText: `Coba ${app.name} Sekarang`, imagePrompt: `${app.visualConcept}, isometric close-up view, ${app.palette}, studio lighting, no text` },
      ];
  if (!caption) throw new Error("Caption kosong.");

  const mediaList = await Promise.all(
    slides.map((slide, idx) =>
      generateCloudflareImage({
        imagePrompt: String(slide.imagePrompt).trim(),
        appId: `${app.id}-s${idx + 1}`,
        overlay: { app, slide, slideIndex: idx, totalSlides: slides.length },
      })
    )
  );
  const imagePrompts = slides.map((s) => String(s.imagePrompt).trim());
  const imageUrls = mediaList.map((m) => m.publicUrl);
  const igResult = skipPublish
    ? { published: false, status: "draft_only", reason: "skipPublish=true", slideCount: imageUrls.length }
    : await publishToInstagram({ imageUrls, caption });

  state.lastAppIndex = appIndex;
  state.lastAngleIndex = angleIndex;
  state.history = [
    {
      appId: app.id,
      appName: app.name,
      angle: angle.label,
      caption,
      imagePrompts,
      imageUrl: imageUrls[0],
      imageUrls,
      igStatus: igResult.status,
      igMediaId: igResult.igMediaId || null,
      createdAt: new Date().toISOString(),
    },
    ...(Array.isArray(state.history) ? state.history : []),
  ].slice(0, 20);
  saveState(state);

  console.log(`[Agent] Dispatch selesai ig-promo app=${app.id} slides=${imageUrls.length} status=${igResult.status}`);

  if (bot) {
    const targetId =
      process.env.TELEGRAM_BACKUP_CHAT_ID?.trim() ||
      String(process.env.ALLOWED_TELEGRAM_IDS || "").split(",")[0]?.trim();
    if (targetId) {
      const statusBadge = igResult.published
        ? `✅ Terbit Carousel (${imageUrls.length} slide) ke Instagram (@thofficial.id) · ID: ${igResult.igMediaId}`
        : `⏳ Preview Carousel (${imageUrls.length} slide) Siap (${igResult.reason || igResult.status})`;
      const msg = `📸 *Auto-Promo Instagram (${app.name})*\nAngle: _${angle.label}_\nStatus: ${statusBadge}\n\n${caption}`;
      try {
        const { InputFile } = await import("grammy");
        const mediaGroup = mediaList.map((m, idx) => ({
          type: "photo",
          media: new InputFile(m.filePath),
          ...(idx === 0 ? { caption: msg.slice(0, 1020), parse_mode: "Markdown" } : {}),
        }));
        await bot.api.sendMediaGroup(targetId, mediaGroup).catch(async () => {
          await bot.api.sendPhoto(targetId, new InputFile(mediaList[0].filePath), { caption: msg.slice(0, 1020) });
        });
      } catch {
        await bot.api.sendMessage(targetId, `${msg}\n\n🖼️ ${imageUrls.join("\n🖼️ ")}`).catch(() => {});
      }
    }
  }

  return { ok: true, appId: app.id, appName: app.name, angle: angle.label, caption, imagePrompts, imageUrl: imageUrls[0], imageUrls, ig: igResult };
}

function getMsUntilNext10AM() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const secsToday = (Number(parts.hour) % 24) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  const targetSecs = 10 * 3600;
  let diffSecs = targetSecs - secsToday;
  if (diffSecs <= 60) diffSecs += 24 * 3600;
  return diffSecs * 1000;
}

export function initIgPromoScheduler(bot) {
  if (process.env.IG_PROMO_ENABLED === "false") return;
  if (dailyTimer) clearTimeout(dailyTimer);

  const scheduleNext = () => {
    const ms = getMsUntilNext10AM();
    const hrs = (ms / (1000 * 3600)).toFixed(2);
    console.log(`[IgPromo] Terjadwal dalam ${hrs} jam (10:00 ${TIMEZONE}).`);
    dailyTimer = setTimeout(async () => {
      console.log(`[IgPromo] Menjalankan jadwal harian 10:00 ${TIMEZONE}...`);
      await runIgPromoPipeline({ bot }).catch(async (err) => {
        const msg = err?.message || String(err);
        console.error("[IgPromo] Gagal menjalankan jadwal harian:", msg);
        const adminId = String(process.env.ALLOWED_USER_ID || "").split(",")[0]?.trim();
        if (bot && adminId) {
          await bot.api.sendMessage(adminId, `⚠️ Jadwal Promo IG 10:00 WIB gagal: ${msg}`).catch(() => {});
        }
      });
      scheduleNext();
    }, ms);
  };

  scheduleNext();
}
