// Session Web Settings
const btnLogout = document.getElementById("btnLogout");
if (btnLogout) {
  btnLogout.addEventListener("click", async () => {
    btnLogout.disabled = true;
    try {
      await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
    } finally {
      window.location.replace("/login.html");
    }
  });
}

// State aplikasi
let currentSettings = {};
let availableOptions = { piModels: [] };
let currentCustomModels = {};

// DOM Elements
const form = document.getElementById("settingsForm");
const botTokenInput = document.getElementById("botToken");
const toggleTokenBtn = document.getElementById("toggleTokenVisibility");
const eyeIcon = document.getElementById("eyeIcon");
const btnTestToken = document.getElementById("btnTestToken");
const tokenTestResult = document.getElementById("tokenTestResult");
const botResultName = document.getElementById("botResultName");
const botResultUser = document.getElementById("botResultUser");
const botTelegramLink = document.getElementById("botTelegramLink");

const allowedIdsInput = document.getElementById("allowedIds");
const idChipsContainer = document.getElementById("idChipsContainer");

const cliEngineSelect = document.getElementById("cliEngine");
const cmdMaxTurnsInput = document.getElementById("cmdMaxTurns");
const piModelSelect = document.getElementById("piModel");
const piAutoSpecialistCheckbox = document.getElementById("piAutoSpecialist");
const piCoderProviderInput = document.getElementById("piCoderProvider");
const piCoderModelInput = document.getElementById("piCoderModel");
const piWriterProviderInput = document.getElementById("piWriterProvider");
const piWriterModelInput = document.getElementById("piWriterModel");
const specialistStatusBadge = document.getElementById("specialistStatusBadge");

function refreshSpecialistBadge() {
  if (!specialistStatusBadge) return;
  const active = piAutoSpecialistCheckbox ? piAutoSpecialistCheckbox.checked : true;
  const c = `${piCoderProviderInput?.value || "openai-codex"}/${piCoderModelInput?.value || "gpt-5.6-luna"}`;
  const w = `${piWriterProviderInput?.value || "openai-codex"}/${piWriterModelInput?.value || "gpt-5.6-luna"}`;
  specialistStatusBadge.textContent = active ? `Coder: ${c} | Writer: ${w}` : "Nonaktif (pakai model utama)";
}
const btnGetPiModels = document.getElementById("btnGetPiModels");
const groupPiModel = document.getElementById("groupPiModel");
const scopeRoleRootRadio = document.getElementById("scopeRoleRoot");
const scopeRoleCustomRadio = document.getElementById("scopeRoleCustom");
const scopeRoleBadge = document.getElementById("scopeRoleBadge");
const customFoldersContainer = document.getElementById("customFoldersContainer");
const customFoldersInput = document.getElementById("customFoldersInput");
const piSandboxToggle = document.getElementById("piSandboxToggle");
const piSandboxBadge = document.getElementById("piSandboxBadge");
const timeoutInput = document.getElementById("timeoutMs");
const timeoutFormatted = document.getElementById("timeoutFormatted");
const maxTimeoutInput = document.getElementById("maxTimeoutMs");
const maxTimeoutFormatted = document.getElementById("maxTimeoutFormatted");
const autonomyModeOrchestrator = document.getElementById("autonomyModeOrchestrator");
const autonomyModeBalanced = document.getElementById("autonomyModeBalanced");
const autonomyModeStrict = document.getElementById("autonomyModeStrict");
const autonomyBadge = document.getElementById("autonomyBadge");

const badgeEngine = document.getElementById("badgeEngine");
const badgeModel = document.getElementById("badgeModel");
const badgeToken = document.getElementById("badgeToken");
const badgeHost = document.getElementById("badgeHost");


// Automation & GitHub Elements
const githubTokenInput = document.getElementById("githubToken");
const toggleGithubKeyBtn = document.getElementById("toggleGithubKey");
const eyeGithubIcon = document.getElementById("eyeGithubIcon");
const watcherEnabledCheckbox = document.getElementById("watcherEnabled");
const autoAnalyzeCheckbox = document.getElementById("autoAnalyze");
const autoFixCheckbox = document.getElementById("autoFix");
const deployCommandInput = document.getElementById("deployCommand");
const btnTestDeploy = document.getElementById("btnTestDeploy");
const btnCheckUpdate = document.getElementById("btnCheckUpdate");
const btnApplyUpdate = document.getElementById("btnApplyUpdate");
const btnRestartService = document.getElementById("btnRestartService");
const updateStatus = document.getElementById("updateStatus");
const projectDeploySelect = document.getElementById("projectDeploySelect");
const projectsList = document.getElementById("projectsList");
const btnRefreshProjects = document.getElementById("btnRefreshProjects");

// Sentry & Server Health Elements
const sentryEnabledCheckbox = document.getElementById("sentryEnabled");
const sentryAutoHealCheckbox = document.getElementById("sentryAutoHeal");
const sentryIntervalSelect = document.getElementById("sentryInterval");
const sentryDiskThresholdInput = document.getElementById("sentryDiskThreshold");
const btnAuditSentry = document.getElementById("btnAuditSentry");
const sentryAuditResult = document.getElementById("sentryAuditResult");
const sentryAuditText = document.getElementById("sentryAuditText");

// Voice / Whisper Elements
const voiceProviderSelect = document.getElementById("voiceProvider");
const voiceLanguageSelect = document.getElementById("voiceLanguage");
const groqApiKeyInput = document.getElementById("groqApiKey");
const openaiApiKeyInput = document.getElementById("openaiApiKey");
const toggleGroqKeyBtn = document.getElementById("toggleGroqKey");
const toggleOpenaiKeyBtn = document.getElementById("toggleOpenaiKey");
const badgeGroqKey = document.getElementById("badgeGroqKey");
const badgeOpenaiKey = document.getElementById("badgeOpenaiKey");

const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const btnReload = document.getElementById("btnReload");
const btnSubmit = document.getElementById("btnSubmit");
const saveSpinner = document.getElementById("saveSpinner");
const saveBtnText = document.getElementById("saveBtnText");
const toastContainer = document.getElementById("toastContainer");

// Toast Notification
function showToast(message, type = "success", duration = 4000) {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  const icon = type === "success" ? "✓" : type === "error" ? "✕" : "ℹ";
  toast.innerHTML = `<span><strong>${icon}</strong></span><span>${message}</span>`;

  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";
    toast.style.transition = "all 0.3s ease";
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Format milliseconds to human readable
function formatMs(ms) {
  const minutes = Math.round(Number(ms) / 60000);
  if (minutes >= 60) {
    const hours = (minutes / 60).toFixed(1);
    return `${hours} Jam (${ms} ms)`;
  }
  return `${minutes} Menit (${ms} ms)`;
}

// Render User ID Chips
function renderIdChips(rawString) {
  idChipsContainer.innerHTML = "";
  if (!rawString) return;

  const ids = rawString
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const id of ids) {
    const chip = document.createElement("span");
    chip.className = "id-chip";
    chip.innerHTML = `👤 ID: ${id}`;
    idChipsContainer.appendChild(chip);
  }
}

// Toggle Token Visibility
toggleTokenBtn.addEventListener("click", () => {
  const isPassword = botTokenInput.type === "password";
  botTokenInput.type = isPassword ? "text" : "password";
  eyeIcon.innerHTML = isPassword
    ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`
    : `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>`;
});

if (toggleGithubKeyBtn && githubTokenInput) {
  toggleGithubKeyBtn.addEventListener("click", () => {
    const isPass = githubTokenInput.type === "password";
    githubTokenInput.type = isPass ? "text" : "password";
    eyeGithubIcon.innerHTML = isPass
      ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`
      : `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>`;
  });
}

// Update Live Badges
function updateBadges(settings, system) {
  badgeEngine.textContent = "Pi Coding Agent";
  badgeModel.textContent = settings.PI_MODEL || "openai/gpt-oss-120b";

  if (settings.BOT_TOKEN && settings.BOT_TOKEN.length > 20) {
    badgeToken.innerHTML = `<span style="color: #34d399;">✓ Terkonfigurasi</span>`;
  } else {
    badgeToken.innerHTML = `<span style="color: #f87171;">Belum Diisi</span>`;
  }

  if (system) {
    badgeHost.textContent = `${system.platform} (${system.nodeVersion})`;
  }

  statusPill.className = "status-pill online";
  statusText.textContent = "Server Online & Siap";
}

// Load Settings from API
async function loadSettings() {
  statusPill.className = "status-pill";
  statusText.textContent = "Memuat data...";

  try {
    const res = await fetch("/api/settings");
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const data = await res.json();

    if (!data.ok) throw new Error(data.error || "Gagal memuat");

    currentSettings = data.settings;
    availableOptions = data.options || {};
    currentCustomModels = data.customModels || {};
    renderModelCatalog(availableOptions.piModelCatalog || []);

    // Populate inputs
    botTokenInput.value = currentSettings.BOT_TOKEN || "";
    if (piAutoSpecialistCheckbox) piAutoSpecialistCheckbox.checked = String(currentSettings.PI_AUTO_SPECIALIST ?? "true") !== "false";
    if (piCoderProviderInput) piCoderProviderInput.value = currentSettings.PI_CODER_PROVIDER || "openai-codex";
    if (piCoderModelInput) piCoderModelInput.value = currentSettings.PI_CODER_MODEL || "gpt-5.6-luna";
    if (piWriterProviderInput) piWriterProviderInput.value = currentSettings.PI_WRITER_PROVIDER || "openai-codex";
    if (piWriterModelInput) piWriterModelInput.value = currentSettings.PI_WRITER_MODEL || "gpt-5.6-luna";
    refreshSpecialistBadge();
    allowedIdsInput.value = currentSettings.ALLOWED_TELEGRAM_IDS || "";
    renderIdChips(currentSettings.ALLOWED_TELEGRAM_IDS);

    renderAllowedModelsChips();
    loadPiProviders();

    // Populate Engine Select
    if (cliEngineSelect) {
      cliEngineSelect.value = currentSettings.CLI_ENGINE === "commandcode" ? "commandcode" : "pi";
    }
    if (cmdMaxTurnsInput) {
      cmdMaxTurnsInput.value = currentSettings.CMD_MAX_TURNS || "300";
    }

    // Populate Pi Models Select
    if (piModelSelect) {
      piModelSelect.innerHTML = "";
      for (const m of (availableOptions.piAllModels || availableOptions.piModels || [])) {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = `${m.name} ${m.badge ? `[${m.badge}]` : ""}`;
        opt.selected = m.id === currentSettings.PI_MODEL;
        piModelSelect.appendChild(opt);
      }
    }

    // Populate Workspace Access Role & Scope
    if (data.sandboxConfig) {
      const isCustom = data.sandboxConfig.role === "custom" || Boolean(data.sandboxConfig.piSandbox);
      if (scopeRoleCustomRadio && scopeRoleRootRadio) {
        scopeRoleCustomRadio.checked = isCustom;
        scopeRoleRootRadio.checked = !isCustom;
      }
      if (customFoldersInput) {
        customFoldersInput.value = data.sandboxConfig.customFolders || data.sandboxConfig.restrictedDir || "";
      }
      if (customFoldersContainer) {
        customFoldersContainer.style.display = isCustom ? "block" : "none";
      }
      if (scopeRoleBadge) {
        scopeRoleBadge.textContent = isCustom ? "Custom (Dibatasi)" : "Auto-Key (Otomatis via Key)";
        scopeRoleBadge.style.color = isCustom ? "#f59e0b" : "#34d399";
      }
    }

    // Populate Autonomy Mode
    if (data.autonomyConfig) {
      const mode = data.autonomyConfig.mode || "orchestrator";
      if (autonomyModeOrchestrator) autonomyModeOrchestrator.checked = mode === "orchestrator";
      if (autonomyModeBalanced) autonomyModeBalanced.checked = mode === "balanced";
      if (autonomyModeStrict) autonomyModeStrict.checked = mode === "strict";
      if (autonomyBadge) {
        autonomyBadge.textContent =
          mode === "strict" ? "Ketat" : (mode === "balanced" ? "Seimbang" : "Orkestrator");
        autonomyBadge.style.color = mode === "strict" ? "#f59e0b" : "#34d399";
      }
    }

    // Populate Timeout (idle & maksimal)
    timeoutInput.value = currentSettings.TASK_TIMEOUT_MS || "900000";
    timeoutFormatted.textContent = formatMs(timeoutInput.value);
    if (maxTimeoutInput) {
      maxTimeoutInput.value = currentSettings.TASK_MAX_TIMEOUT_MS || "14400000";
      if (maxTimeoutFormatted) maxTimeoutFormatted.textContent = formatMs(maxTimeoutInput.value);
    }

    // Populate GitHub Token & Deploy Command
    if (githubTokenInput) {
      githubTokenInput.value = currentSettings.GITHUB_TOKEN || "";
    }
    if (deployCommandInput) {
      deployCommandInput.value = currentSettings.DEPLOY_COMMAND || "";
    }

    // Populate Sentry Config
    if (data.sentryConfig) {
      if (sentryEnabledCheckbox) sentryEnabledCheckbox.checked = data.sentryConfig.enabled !== false;
      if (sentryAutoHealCheckbox) sentryAutoHealCheckbox.checked = data.sentryConfig.autoHeal !== false;
      if (sentryIntervalSelect) sentryIntervalSelect.value = String(data.sentryConfig.checkIntervalMinutes || 5);
      if (sentryDiskThresholdInput) sentryDiskThresholdInput.value = String(data.sentryConfig.diskThresholdPercent || 88);
      if (Array.isArray(data.sentryConfig.targetContainers)) {
        monitoredContainers = [...data.sentryConfig.targetContainers];
      }
    }

    if (data.dockerStatus) {
      isDockerHostAvailable = data.dockerStatus.available !== false;
      if (Array.isArray(data.dockerStatus.containers)) {
        liveContainerStatusMap.clear();
        for (const c of data.dockerStatus.containers) {
          liveContainerStatusMap.set(c.name, c);
        }
      }
    }

    renderContainerGrid();

    // Populate Voice Config
    if (data.voiceConfig) {
      if (voiceProviderSelect) voiceProviderSelect.value = data.voiceConfig.provider || "groq";
      if (voiceLanguageSelect) voiceLanguageSelect.value = data.voiceConfig.language || "id";
      if (groqApiKeyInput) groqApiKeyInput.value = currentSettings.GROQ_API_KEY || data.voiceConfig.groqApiKey || "";
      if (openaiApiKeyInput) openaiApiKeyInput.value = currentSettings.OPENAI_API_KEY || data.voiceConfig.openaiApiKey || "";
    }

    if (badgeGroqKey) {
      badgeGroqKey.style.display = (currentSettings.GROQ_API_KEY || data.voiceConfig?.groqApiKey) ? "inline-block" : "none";
    }
    if (badgeOpenaiKey) {
      badgeOpenaiKey.style.display = (currentSettings.OPENAI_API_KEY || data.voiceConfig?.openaiApiKey) ? "inline-block" : "none";
    }

    // Ambil data status otomasi
    try {
      const autoRes = await fetch("/api/automation");
      if (autoRes.ok) {
        const autoData = await autoRes.json();
        if (autoData.ok) {
          if (watcherEnabledCheckbox) {
            watcherEnabledCheckbox.checked = autoData.watchConfig?.enabled !== false;
          }
          if (autoAnalyzeCheckbox) {
            autoAnalyzeCheckbox.checked = autoData.watchConfig?.autoAnalyze !== false;
          }
          if (autoFixCheckbox) {
            autoFixCheckbox.checked = Boolean(autoData.watchConfig?.autoFix);
          }
          if (deployCommandInput && autoData.deployConfig?.defaultCommand) {
            deployCommandInput.value = autoData.deployConfig.defaultCommand;
          }
        }
      }
    } catch (_) {}

    // Update Badges
    updateBadges(currentSettings, data.system);
    updateToggleBadges();

    if (badgeVoice) {
      const hasVoice = Boolean(
        currentSettings.GROQ_API_KEY ||
        data.voiceConfig?.groqApiKey ||
        currentSettings.OPENAI_API_KEY ||
        data.voiceConfig?.openaiApiKey
      );
      badgeVoice.textContent = hasVoice
        ? `${(data.voiceConfig?.provider || "groq").toUpperCase()} Siap`
        : "Belum Ada Key";
      badgeVoice.style.color = hasVoice ? "var(--accent-emerald)" : "var(--accent-amber)";
    }

    // Otomatis test token jika sudah ada
    if (currentSettings.BOT_TOKEN && currentSettings.BOT_TOKEN.length > 25) {
      testBotToken(currentSettings.BOT_TOKEN, true);
    }
  } catch (err) {
    statusPill.className = "status-pill offline";
    statusText.textContent = "Koneksi Terputus";
    showToast(`Gagal memuat pengaturan: ${err.message}`, "error");
  }
}

// Test Bot Token via Telegram API
async function testBotToken(token, silent = false) {
  if (!token) {
    if (!silent) showToast("Silakan masukkan token bot terlebih dahulu.", "error");
    return;
  }

  btnTestToken.disabled = true;
  const originalHtml = btnTestToken.innerHTML;
  btnTestToken.innerHTML = `<span>Memeriksa...</span>`;

  try {
    const res = await fetch("/api/test-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });

    const data = await res.json();
    if (data.ok && data.bot) {
      tokenTestResult.classList.remove("hidden");
      botResultName.textContent = `${data.bot.name} (ID: ${data.bot.id})`;
      botResultUser.textContent = `@${data.bot.username}`;
      botTelegramLink.href = `https://t.me/${data.bot.username}`;
      botTelegramLink.style.display = "inline-flex";

      if (!silent) {
        showToast(`Token Valid! Terhubung ke bot @${data.bot.username}`, "success");
      }
    } else {
      tokenTestResult.classList.remove("hidden");
      botResultName.textContent = "Token Tidak Valid";
      botResultUser.textContent = data.error || "Gagal verifikasi ke Telegram";
      botTelegramLink.style.display = "none";
      if (!silent) {
        showToast(data.error || "Token bot tidak valid", "error");
      }
    }
  } catch (err) {
    if (!silent) {
      showToast(`Gagal menghubungkan ke Telegram: ${err.message}`, "error");
    }
  } finally {
    btnTestToken.disabled = false;
    btnTestToken.innerHTML = originalHtml;
  }
}

// Event Listeners
btnTestToken.addEventListener("click", () => {
  testBotToken(botTokenInput.value.trim());
});

allowedIdsInput.addEventListener("input", (e) => {
  renderIdChips(e.target.value);
});

timeoutInput.addEventListener("input", (e) => {
  timeoutFormatted.textContent = formatMs(e.target.value);
});

if (maxTimeoutInput) {
  maxTimeoutInput.addEventListener("input", (e) => {
    if (maxTimeoutFormatted) maxTimeoutFormatted.textContent = formatMs(e.target.value);
  });
}

function updateScopeView() {
  const isCustom = scopeRoleCustomRadio?.checked;
  if (customFoldersContainer) {
    customFoldersContainer.style.display = isCustom ? "block" : "none";
  }
  if (scopeRoleBadge) {
    scopeRoleBadge.textContent = isCustom ? "Custom (Dibatasi)" : "Auto-Key (Otomatis via Key)";
    scopeRoleBadge.style.color = isCustom ? "#f59e0b" : "#34d399";
  }
}

if (scopeRoleRootRadio) scopeRoleRootRadio.addEventListener("change", updateScopeView);
if (scopeRoleCustomRadio) scopeRoleCustomRadio.addEventListener("change", updateScopeView);

if (piSandboxToggle) {
  piSandboxToggle.addEventListener("change", () => {
    const isPi = piSandboxToggle.checked;
    if (piSandboxBadge) {
      piSandboxBadge.textContent = isPi ? "Aktif (Hanya intiva)" : "Nonaktif (Full Access)";
      piSandboxBadge.className = `switch-status-text ${isPi ? "on" : "off"}`;
    }
  });
}

// Preset buttons
document.querySelectorAll(".btn-preset").forEach((btn) => {
  btn.addEventListener("click", () => {
    const ms = btn.getAttribute("data-ms");
    timeoutInput.value = ms;
    timeoutFormatted.textContent = formatMs(ms);
  });
});

document.querySelectorAll(".btn-preset-max").forEach((btn) => {
  btn.addEventListener("click", () => {
    const ms = btn.getAttribute("data-ms");
    if (!maxTimeoutInput) return;
    maxTimeoutInput.value = ms;
    if (maxTimeoutFormatted) maxTimeoutFormatted.textContent = formatMs(ms);
  });
});

// Allowed Models Manager Elements
const allowedEngineLabel = document.getElementById("allowedEngineLabel");
const btnResetDefaultModels = document.getElementById("btnResetDefaultModels");
const allowedModelsChips = document.getElementById("allowedModelsChips");
const inputNewModelId = document.getElementById("inputNewModelId");
const btnAddAllowedModel = document.getElementById("btnAddAllowedModel");

function renderModelCatalog(models) {
  const list = document.getElementById("piModelCatalog");
  if (!list) return;
  list.replaceChildren();
  for (const model of models) {
    const option = document.createElement("option");
    option.value = model.id || model;
    option.label = model.name || option.value;
    list.appendChild(option);
  }
}

function getActiveEngineKey() {
  return { engine: "pi", key: "piModels", label: "PI CODING AGENT", select: piModelSelect };
}

function applyPiModelOptions(models, selectedId) {
  availableOptions.piModels = Array.isArray(models) ? models : [];
  if (currentCustomModels) currentCustomModels.piModels = availableOptions.piModels;

  if (!piModelSelect) return;
  piModelSelect.innerHTML = "";
  for (const m of availableOptions.piModels) {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = `${m.providerName ? `[${m.providerName}] ` : ""}${m.name}${m.badge ? ` [${m.badge}]` : ""}`;
    piModelSelect.appendChild(opt);
  }

  const selected = selectedId && availableOptions.piModels.some((m) => m.id === selectedId)
    ? selectedId
    : availableOptions.piModels[0]?.id;
  if (selected) {
    piModelSelect.value = selected;
    if (badgeModel) badgeModel.textContent = selected;
  }

  renderAllowedModelsChips();
}

function renderAllowedModelsChips() {
  if (!allowedModelsChips) return;
  const { engine, key, label } = getActiveEngineKey();
  if (allowedEngineLabel) allowedEngineLabel.textContent = label;

  const customList = currentCustomModels && Array.isArray(currentCustomModels[key]) ? currentCustomModels[key] : null;
  const optList = availableOptions && Array.isArray(availableOptions[key]) ? availableOptions[key] : [];
  const currentModels = customList !== null ? customList : optList;
  allowedModelsChips.innerHTML = "";

  if (currentModels.length === 0) {
    allowedModelsChips.innerHTML = `<span style="font-size: 0.8rem; color: #64748b; font-style: italic;">Belum ada model yang diizinkan untuk engine ini. Silakan tambahkan model baru di bawah.</span>`;
    return;
  }

  for (const m of currentModels) {
    const chip = document.createElement("span");
    chip.style.cssText = "display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; background: rgba(59,130,246,0.12); border: 1px solid rgba(59,130,246,0.25); border-radius: 6px; font-size: 0.8rem; color: #93c5fd; font-family: monospace;";

    const modelId = typeof m === "object" ? (m.id || m.name || "") : String(m);
    const modelName = typeof m === "object" ? (m.name || m.id || "") : String(m);

    const textSpan = document.createElement("span");
    textSpan.textContent = modelName || modelId;
    chip.appendChild(textSpan);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.innerHTML = "&times;";
    delBtn.title = `Hapus model ${modelId} dari daftar yang diizinkan`;
    delBtn.style.cssText = "background: none; border: none; color: #f87171; font-size: 1.1rem; cursor: pointer; padding: 0 2px; line-height: 1; font-weight: bold;";
    delBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      await removeAllowedModel(engine, modelId);
    });

    chip.appendChild(delBtn);
    allowedModelsChips.appendChild(chip);
  }
}

async function addAllowedModel(engine, modelId, name) {
  if (!modelId) return;
  try {
    const res = await fetch("/api/custom-models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", engine, modelId, name }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menambah model");
    currentCustomModels = data.customModels || {};
    const { key } = getActiveEngineKey();
    if (data.options) {
      if (!availableOptions) availableOptions = {};
      availableOptions[key] = data.options;
    }
    renderAllowedModelsChips();
    await loadSettings();
    showToast(data.message || "Model berhasil ditambahkan!", "success");
  } catch (err) {
    showToast(`Gagal: ${err.message}`, "error");
  }
}

async function removeAllowedModel(engine, modelId) {
  if (!modelId) return;
  try {
    const res = await fetch("/api/custom-models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove", engine, modelId }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menghapus model");
    currentCustomModels = data.customModels || {};
    const { key } = getActiveEngineKey();
    if (data.options) {
      if (!availableOptions) availableOptions = {};
      availableOptions[key] = data.options;
    }

    if (piModelSelect && piModelSelect.value === modelId) {
      piModelSelect.selectedIndex = 0;
      if (badgeModel) badgeModel.textContent = piModelSelect.value;
    }

    renderAllowedModelsChips();
    await loadSettings();
    showToast(data.message || "Model berhasil dihapus!", "info");
  } catch (err) {
    showToast(`Gagal: ${err.message}`, "error");
  }
}

async function resetAllowedModels(engine) {
  try {
    const res = await fetch("/api/custom-models", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset", engine }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal mereset model");
    currentCustomModels = data.customModels || {};
    const { key } = getActiveEngineKey();
    if (data.options) {
      if (!availableOptions) availableOptions = {};
      availableOptions[key] = data.options;
    }
    renderAllowedModelsChips();
    await loadSettings();
    showToast("Daftar model dikembalikan ke default!", "success");
  } catch (err) {
    showToast(`Gagal reset: ${err.message}`, "error");
  }
}

if (btnAddAllowedModel && inputNewModelId) {
  btnAddAllowedModel.addEventListener("click", async () => {
    const val = inputNewModelId.value.trim();
    if (!val) {
      showToast("Ketik ID model terlebih dahulu!", "warning");
      return;
    }
    const { engine } = getActiveEngineKey();
    await addAllowedModel(engine, val);
    inputNewModelId.value = "";
  });

  inputNewModelId.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      btnAddAllowedModel.click();
    }
  });
}

const confirmModal = document.getElementById('confirmModal');
const confirmModalTitle = document.getElementById('confirmModalTitle');
const confirmModalMessage = document.getElementById('confirmModalMessage');
const confirmModalOk = document.getElementById('confirmModalOk');
const confirmModalCancel = document.getElementById('confirmModalCancel');
const confirmModalClose = document.getElementById('confirmModalClose');

function showConfirmModal({ title = "Konfirmasi", message = "", confirmText = "Lanjutkan", cancelText = "Batal", danger = false } = {}) {
  if (!confirmModal || !confirmModalOk || !confirmModalCancel || !confirmModalMessage) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    if (confirmModalTitle) confirmModalTitle.textContent = title;
    confirmModalMessage.textContent = message;
    confirmModalOk.textContent = confirmText;
    confirmModalCancel.textContent = cancelText;
    confirmModalOk.className = danger ? "btn btn-danger" : "btn btn-primary";
    confirmModal.classList.remove("hidden");

    const cleanup = (result) => {
      confirmModal.classList.add("hidden");
      confirmModalOk.removeEventListener("click", onConfirm);
      confirmModalCancel.removeEventListener("click", onCancel);
      confirmModalClose?.removeEventListener("click", onCancel);
      confirmModal.removeEventListener("click", onBackdrop);
      document.removeEventListener("keydown", onKeydown);
      resolve(result);
    };
    const onConfirm = () => cleanup(true);
    const onCancel = () => cleanup(false);
    const onBackdrop = (e) => { if (e.target === confirmModal) cleanup(false); };
    const onKeydown = (e) => { if (e.key === "Escape") cleanup(false); };

    confirmModalOk.addEventListener("click", onConfirm);
    confirmModalCancel.addEventListener("click", onCancel);
    confirmModalClose?.addEventListener("click", onCancel);
    confirmModal.addEventListener("click", onBackdrop);
    document.addEventListener("keydown", onKeydown);
    confirmModalOk.focus();
  });
}

if (btnResetDefaultModels) {
  btnResetDefaultModels.addEventListener("click", async () => {
    const { engine, label } = getActiveEngineKey();
    if (await showConfirmModal({
      title: "Reset Daftar Model",
      message: `Tampilkan semua model dari katalog provider untuk ${label}?`,
      confirmText: "Ya, Tampilkan Semua",
    })) {
      await resetAllowedModels(engine);
    }
  });
}

if (piModelSelect) {
  piModelSelect.addEventListener("change", () => {
    badgeModel.textContent = piModelSelect.value;
  });
}

// ===== Provider Pi (multi-provider models.json) =====
const piProvidersList = document.getElementById("piProvidersList");
const piProviderDefaultBadge = document.getElementById("piProviderDefaultBadge");
const piProviderId = document.getElementById("piProviderId");
const piProviderName = document.getElementById("piProviderName");
const piProviderBaseUrl = document.getElementById("piProviderBaseUrl");
const piProviderApi = document.getElementById("piProviderApi");
const piProviderApiKey = document.getElementById("piProviderApiKey");
const piProviderModels = document.getElementById("piProviderModels");
const btnSavePiProvider = document.getElementById("btnSavePiProvider");
const btnNewPiProvider = document.getElementById("btnNewPiProvider");

let piProvidersCache = [];

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function clearPiProviderForm() {
  if (piProviderId) piProviderId.value = "";
  if (piProviderName) piProviderName.value = "";
  if (piProviderBaseUrl) piProviderBaseUrl.value = "";
  if (piProviderApi) piProviderApi.value = "openai-completions";
  if (piProviderApiKey) piProviderApiKey.value = "";
  if (piProviderModels) piProviderModels.value = "";
}

function fillPiProviderForm(provider) {
  if (!provider) return;
  if (piProviderId) piProviderId.value = provider.id || "";
  if (piProviderName) piProviderName.value = provider.name || "";
  if (piProviderBaseUrl) piProviderBaseUrl.value = provider.baseUrl || "";
  if (piProviderApi) piProviderApi.value = provider.api || "openai-completions";
  if (piProviderApiKey) piProviderApiKey.value = "";
  if (piProviderModels) {
    piProviderModels.value = (provider.models || [])
      .map((m) => (m.name && m.name !== m.id ? `${m.id} | ${m.name}` : m.id))
      .join("\n");
  }
  const editor = document.getElementById("piProviderEditor");
  if (editor) editor.open = true;
  piProviderId && piProviderId.scrollIntoView({ behavior: "smooth", block: "center" });
}

function buildPiProviderRow(p) {
  const row = document.createElement("div");
  const isConnected = Boolean(p.configured || p.isDefault);
  row.style.cssText = isConnected
    ? "display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; background:rgba(59,130,246,0.08); border:1px solid rgba(59,130,246,0.22); border-radius:8px;"
    : "display:flex; align-items:center; justify-content:space-between; gap:10px; padding:8px 10px; background:rgba(15,23,42,0.45); border:1px solid rgba(148,163,184,0.14); border-radius:8px;";

  let badgeHtml = '<span style="font-size:0.65rem; color:#94a3b8; margin-left:4px;">BELUM LOGIN</span>';
  if (p.isDefault) {
    badgeHtml = '<span style="font-size:0.65rem; background:#059669; color:#fff; padding:1px 6px; border-radius:4px; margin-left:4px;">DEFAULT AKTIF</span>';
  } else if (p.configured) {
    badgeHtml = '<span style="font-size:0.65rem; background:rgba(14,165,233,0.2); color:#38bdf8; border:1px solid rgba(56,189,248,0.35); padding:1px 6px; border-radius:4px; margin-left:4px;">TERHUBUNG</span>';
  }

  const info = document.createElement("div");
  info.style.cssText = "min-width:0;";
  info.innerHTML = `
    <div style="font-family:monospace; font-size:0.85rem; color:${isConnected ? '#93c5fd' : '#cbd5e1'};">
      ${escapeHtml(p.id)} ${badgeHtml}
    </div>
    <div style="font-size:0.72rem; color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
      ${escapeHtml(p.name || p.id)} · ${p.builtin ? 'Pi native' : escapeHtml(p.baseUrl)} · ${(p.models || []).length} model${p.builtin ? ` · ${p.configured ? 'login siap' : 'perlu login'}` : ''}
    </div>`;
  row.appendChild(info);

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex; gap:6px; flex-shrink:0;";

  if (!p.builtin) {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.textContent = 'Edit';
    editBtn.style.cssText = 'font-size:0.72rem; padding:4px 8px; background:#2563eb; color:#fff; border:none; border-radius:4px; cursor:pointer;';
    editBtn.addEventListener('click', () => fillPiProviderForm(p));
    actions.appendChild(editBtn);
  }

  if (!p.isDefault) {
    const defBtn = document.createElement("button");
    defBtn.type = "button";
    defBtn.textContent = "Aktifkan";
    defBtn.style.cssText = "font-size:0.72rem; padding:4px 8px; background:#059669; color:#fff; border:none; border-radius:4px; cursor:pointer;";
    defBtn.disabled = Boolean(p.builtin && !p.configured);
    if (defBtn.disabled) defBtn.style.opacity = "0.45";
    defBtn.title = defBtn.disabled ? 'Login provider Pi terlebih dahulu' : 'Jadikan provider default';
    defBtn.addEventListener('click', () => setDefaultPiProvider(p.id));
    actions.appendChild(defBtn);
  }

  if (!p.builtin) {
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.textContent = 'Hapus';
    delBtn.style.cssText = 'font-size:0.72rem; padding:4px 8px; background:none; color:#f87171; border:1px solid rgba(248,113,113,0.4); border-radius:4px; cursor:pointer;';
    delBtn.addEventListener('click', () => deletePiProviderFromUi(p.id));
    actions.appendChild(delBtn);
  }

  row.appendChild(actions);
  return row;
}

function renderPiProviders() {
  if (!piProvidersList) return;
  piProvidersList.innerHTML = "";
  const active = piProvidersCache.find((p) => p.isDefault);
  const summary = document.getElementById("piActiveProviderSummary");
  if (summary) {
    summary.textContent = active
      ? `${active.id} (${active.builtin ? "Pi native" : (active.baseUrl || "URL belum diatur")})`
      : "belum ditemukan";
  }

  if (!piProvidersCache.length) {
    piProvidersList.innerHTML = `<span style="font-size: 0.8rem; color: #64748b; font-style: italic;">Belum ada provider di ~/.pi/agent/models.json.</span>`;
    return;
  }

  const activeProviders = piProvidersCache
    .filter((p) => p.configured || p.isDefault)
    .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
  const inactiveProviders = piProvidersCache.filter((p) => !p.configured && !p.isDefault);

  const activeGroup = document.createElement("div");
  activeGroup.className = "pi-provider-group";
  activeGroup.innerHTML = `<div class="pi-provider-group-header"><span>Terhubung &amp; Siap Dipakai (${activeProviders.length})</span><span style="font-weight:500; text-transform:none;">Sudah login / profil custom</span></div>`;
  const activeList = document.createElement("div");
  activeList.className = "pi-provider-scroll";
  if (activeProviders.length) {
    for (const p of activeProviders) activeList.appendChild(buildPiProviderRow(p));
  } else {
    activeList.innerHTML = `<span style="font-size: 0.78rem; color: #64748b; font-style: italic;">Belum ada provider yang terhubung. Silakan login atau tambah profil custom.</span>`;
  }
  activeGroup.appendChild(activeList);
  piProvidersList.appendChild(activeGroup);

  if (inactiveProviders.length) {
    const details = document.createElement("details");
    details.className = "pi-provider-details";
    const summaryEl = document.createElement("summary");
    summaryEl.innerHTML = `<span>Belum Login / Tidak Aktif (${inactiveProviders.length})</span><span style="font-size:0.7rem; color:#64748b;">Klik untuk lihat daftar</span>`;
    details.appendChild(summaryEl);

    const inactiveList = document.createElement("div");
    inactiveList.className = "pi-provider-scroll";
    for (const p of inactiveProviders) inactiveList.appendChild(buildPiProviderRow(p));
    details.appendChild(inactiveList);
    piProvidersList.appendChild(details);
  }
}

async function loadPiProviders() {
  try {
    const res = await fetch("/api/pi-providers");
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Gagal memuat provider");
    piProvidersCache = data.providers || [];
    if (piProviderDefaultBadge) {
      piProviderDefaultBadge.textContent = `Default: ${data.defaultProvider || "openai-codex"}`;
    }
    renderPiProviders();
  } catch (err) {
    if (piProvidersList) {
      piProvidersList.innerHTML = `<span style="font-size:0.8rem; color:#f87171;">Gagal memuat provider: ${escapeHtml(err.message)}</span>`;
    }
  }
}

function parsePiProviderModels(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [idPart, ...rest] = line.split("|");
      const id = idPart.trim();
      if (!id) return null;
      const name = rest.join("|").trim() || id;
      return { id, name };
    })
    .filter(Boolean);
}

async function savePiProviderFromUi() {
  const id = piProviderId ? piProviderId.value.trim() : "";
  const baseUrl = piProviderBaseUrl ? piProviderBaseUrl.value.trim() : "";
  if (!id || !baseUrl) {
    showToast("ID provider dan Base URL wajib diisi.", "warning");
    return;
  }

  const payload = {
    action: "save",
    id,
    name: piProviderName ? piProviderName.value.trim() : "",
    baseUrl,
    api: piProviderApi ? piProviderApi.value : "openai-completions",
    models: parsePiProviderModels(piProviderModels ? piProviderModels.value : ""),
  };
  const key = piProviderApiKey ? piProviderApiKey.value.trim() : "";
  if (key) payload.apiKey = key;

  if (btnSavePiProvider) btnSavePiProvider.disabled = true;
  try {
    const res = await fetch("/api/pi-providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menyimpan provider");
    piProvidersCache = data.providers || [];
    if (piProviderDefaultBadge) {
      piProviderDefaultBadge.textContent = `Default: ${data.defaultProvider || "openai-codex"}`;
    }
    renderPiProviders();
    if (Array.isArray(data.piAllModels || data.piModels)) applyPiModelOptions(data.piAllModels || data.piModels, data.piModel);
    showToast(data.message || "Provider disimpan!", "success");
  } catch (err) {
    showToast(`Gagal: ${err.message}`, "error");
  } finally {
    if (btnSavePiProvider) btnSavePiProvider.disabled = false;
  }
}

async function setDefaultPiProvider(id) {
  if (!await showConfirmModal({
    title: "Aktifkan Provider Default",
    message: `Aktifkan profil '${id}'? Endpoint dan model default dapat berubah langsung, termasuk pilihan model per pengguna.`,
    confirmText: "Aktifkan",
  })) return;
  try {
    const res = await fetch("/api/pi-providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set-default", id }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal mengubah default");
    piProvidersCache = data.providers || [];
    if (piProviderDefaultBadge) {
      piProviderDefaultBadge.textContent = `Default: ${data.defaultProvider || id}`;
    }
    renderPiProviders();
    if (Array.isArray(data.piAllModels || data.piModels)) applyPiModelOptions(data.piAllModels || data.piModels, data.piModel);
    showToast(data.message || "Provider default diubah.", "success");
  } catch (err) {
    showToast(`Gagal: ${err.message}`, "error");
  }
}

async function deletePiProviderFromUi(id) {
  if (!await showConfirmModal({
    title: "Hapus Provider",
    message: `Hapus provider '${id}' dari models.json?`,
    confirmText: "Hapus",
    danger: true,
  })) return;
  try {
    const res = await fetch("/api/pi-providers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", id }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menghapus provider");
    piProvidersCache = data.providers || [];
    if (piProviderDefaultBadge) {
      piProviderDefaultBadge.textContent = `Default: ${data.defaultProvider || "openai-codex"}`;
    }
    renderPiProviders();
    if (Array.isArray(data.piModels)) applyPiModelOptions(data.piModels, data.piModel);
    showToast(data.message || "Provider dihapus.", "info");
  } catch (err) {
    showToast(`Gagal: ${err.message}`, "error");
  }
}

if (btnSavePiProvider) {
  btnSavePiProvider.addEventListener("click", savePiProviderFromUi);
}
if (btnNewPiProvider) {
  btnNewPiProvider.addEventListener("click", clearPiProviderForm);
}

// Pi manages provider credentials on the server; this page receives status only.
const piAuthSection = document.getElementById('piAuthSection');
const piAuthProvider = document.getElementById('piAuthProvider');
const piAuthProviderDropdown = document.getElementById('piAuthProviderDropdown');
const piAuthProviderTrigger = document.getElementById('piAuthProviderTrigger');
const piAuthProviderLabel = document.getElementById('piAuthProviderLabel');
const piAuthProviderMenu = document.getElementById('piAuthProviderMenu');
const piAuthAccounts = document.getElementById('piAuthAccounts');
let piAuthProvidersCache = [];

function setPiAuthDropdownOpen(open) {
  if (!piAuthProviderDropdown || !piAuthProviderTrigger || !piAuthProviderMenu) return;
  piAuthProviderDropdown.classList.toggle('open', open);
  piAuthSection?.classList.toggle('pi-auth-dropdown-open', open);
  piAuthProviderTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  piAuthProviderMenu.hidden = !open;
}

function syncPiAuthDropdownLabel() {
  if (!piAuthProviderLabel || !piAuthProvider) return;
  const current = piAuthProvidersCache.find((p) => p.id === piAuthProvider.value);
  if (!current) {
    piAuthProviderLabel.textContent = piAuthProvidersCache.length ? 'Pilih provider…' : 'Tidak ada provider';
  } else {
    const status = current.configured ? '✓ Terhubung' : '○ Belum login';
    piAuthProviderLabel.textContent = `${current.name || current.id} (${status})`;
  }
  if (piAuthProviderMenu) {
    for (const item of piAuthProviderMenu.querySelectorAll('.pi-auth-dropdown-item')) {
      const selected = item.dataset.value === piAuthProvider.value;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-selected', selected ? 'true' : 'false');
    }
  }
}

function renderPiAuthDropdown(providers) {
  if (!piAuthProviderMenu || !piAuthProvider) return;
  piAuthProviderMenu.replaceChildren();
  for (const provider of providers) {
    const item = document.createElement('button');
    item.type = 'button';
    item.role = 'option';
    item.className = 'pi-auth-dropdown-item';
    item.dataset.value = provider.id;

    const label = document.createElement('span');
    label.textContent = provider.name || provider.id;

    const status = document.createElement('span');
    status.className = `pi-auth-item-status${provider.configured ? ' connected' : ''}`;
    status.textContent = `${provider.configured ? '✓ Terhubung' : '○ Belum login'} · ${provider.authType === 'oauth' ? 'OAuth' : 'API key'}`;

    item.append(label, status);
    item.addEventListener('click', () => {
      piAuthProvider.value = provider.id;
      syncPiAuthDropdownLabel();
      setPiAuthDropdownOpen(false);
    });
    piAuthProviderMenu.appendChild(item);
  }
  syncPiAuthDropdownLabel();
}

if (piAuthProviderTrigger) {
  piAuthProviderTrigger.addEventListener('click', () => {
    const isOpen = piAuthProviderDropdown?.classList.contains('open');
    setPiAuthDropdownOpen(!isOpen);
  });
}

document.addEventListener('click', (event) => {
  if (piAuthProviderDropdown && !piAuthProviderDropdown.contains(event.target)) {
    setPiAuthDropdownOpen(false);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setPiAuthDropdownOpen(false);
});
const piAuthFlowBox = document.getElementById('piAuthFlowBox');
const piAuthLink = document.getElementById('piAuthLink');
const piAuthMessage = document.getElementById('piAuthMessage');
const piAuthPromptLabel = document.getElementById('piAuthPromptLabel');
const piAuthAnswer = document.getElementById('piAuthAnswer');
const btnPiLogin = document.getElementById('btnPiLogin');
const btnPiRefresh = document.getElementById('btnPiRefresh');
const btnPiSubmit = document.getElementById('btnPiSubmit');
let activePiFlowId = '';
let piPollTimer;

async function piAuthRequest(route, payload) {
  const res = await fetch(`/api/pi-auth/${route}`, payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const btnCodexUsageRefresh = document.getElementById('btnCodexUsageRefresh');
const codexResetFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const codexPercentFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

function renderCodexWindow(id, quota) {
  const node = document.getElementById(id);
  if (!quota) {
    node.textContent = 'Kuota tidak tersedia.';
    return;
  }
  const reset = document.createElement('small');
  reset.textContent = quota.resetsAt ? `Reset ${codexResetFormat.format(new Date(quota.resetsAt))} WIB` : 'Waktu reset tidak tersedia.';
  node.replaceChildren(`${codexPercentFormat.format(quota.remainingPercent)}% tersisa`, reset);
}

async function loadCodexUsage() {
  if (!btnCodexUsageRefresh || btnCodexUsageRefresh.disabled) return;
  const status = document.getElementById('codexUsageStatus');
  const windows = document.getElementById('codexUsageWindows');
  btnCodexUsageRefresh.disabled = true;
  status.textContent = 'Memuat kuota…';
  windows.hidden = true;
  try {
    const data = await piAuthRequest('codex-usage');
    if (data.state === 'available') {
      renderCodexWindow('codexUsageFiveHour', data.windows.fiveHour);
      renderCodexWindow('codexUsageWeekly', data.windows.weekly);
      windows.hidden = false;
      status.textContent = 'Kuota diperbarui.';
    } else {
      status.textContent = data.state === 'not_connected'
        ? 'Login ke OpenAI Codex di atas untuk melihat kuota akun.'
        : 'Kuota tidak tersedia. Coba perbarui lagi.';
    }
  } catch {
    status.textContent = 'Gagal memuat kuota. Coba perbarui lagi.';
  } finally {
    btnCodexUsageRefresh.disabled = false;
  }
}

btnCodexUsageRefresh?.addEventListener('click', loadCodexUsage);
loadCodexUsage();

function renderPiFlow(flow) {
  if (!flow || !piAuthFlowBox) return;
  activePiFlowId = flow.id;
  piAuthFlowBox.hidden = false;
  piAuthMessage.textContent = flow.state === 'complete' ? 'Login berhasil. Kredensial tersimpan di Pi pada server.'
    : flow.state === 'error' ? (flow.error || 'Login gagal. Coba lagi.')
    : flow.state === 'processing' ? 'Memproses login…'
    : 'Buka halaman login, lalu ikuti instruksi Pi.';
  if (flow.url && /^https?:\/\//i.test(flow.url)) {
    piAuthLink.href = flow.url;
    piAuthLink.hidden = false;
  } else {
    piAuthLink.removeAttribute('href');
    piAuthLink.hidden = true;
  }
  const prompt = flow.prompt;
  piAuthPromptLabel.textContent = prompt?.message || '';
  piAuthAnswer.hidden = !prompt || prompt.type === 'device_code';
  btnPiSubmit.hidden = piAuthAnswer.hidden;
  if (prompt) piAuthAnswer.type = prompt.type === 'secret' ? 'password' : 'text';
  if (flow.state === 'complete' || flow.state === 'error') {
    clearInterval(piPollTimer);
    piPollTimer = null;
    piAuthAnswer.value = '';
    loadPiAuthStatus();
    if (flow.state === 'complete') {
      loadPiProviders();
      loadCodexUsage();
    }
  }
}

function pollPiFlow() {
  clearInterval(piPollTimer);
  piPollTimer = setInterval(async () => {
    if (!activePiFlowId) return;
    try {
      const flow = await piAuthRequest(`flow?id=${encodeURIComponent(activePiFlowId)}`);
      renderPiFlow(flow);
    } catch (err) {
      clearInterval(piPollTimer);
      piPollTimer = null;
      piAuthMessage.textContent = err.message;
    }
  }, 2500);
}

async function loadPiAuthStatus({ refresh = false } = {}) {
  if (!piAuthAccounts) return;
  try {
    const data = await piAuthRequest(refresh ? 'status?refresh=1' : 'status');
    const selected = piAuthProvider.value;
    const sorted = [...(data.providers || [])].sort(
      (a, b) => Number(Boolean(b.configured)) - Number(Boolean(a.configured))
    );
    piAuthProvidersCache = sorted;
    piAuthProvider.replaceChildren();
    piAuthAccounts.replaceChildren();
    for (const provider of sorted) {
      const option = document.createElement('option');
      option.value = provider.id;
      option.textContent = provider.name || provider.id;
      piAuthProvider.appendChild(option);
      const row = document.createElement('p');
      row.className = 'form-help';
      row.textContent = `${provider.configured ? '✓ Terhubung' : '○ Belum login'} · ${provider.name || provider.id} (${provider.authType === 'oauth' ? 'OAuth' : 'API key'})`;
      piAuthAccounts.appendChild(row);
    }
    if (!sorted.length) piAuthAccounts.textContent = 'Tidak ada provider Pi yang mendukung login dari web.';
    if (sorted.some((p) => p.id === selected)) piAuthProvider.value = selected;
    else if (sorted.some((p) => p.id === 'openai-codex')) piAuthProvider.value = 'openai-codex';
    renderPiAuthDropdown(sorted);
    if (data.login?.id && !activePiFlowId) {
      renderPiFlow(data.login);
      if (!['complete', 'error'].includes(data.login.state)) pollPiFlow();
    }
  } catch (err) {
    piAuthAccounts.textContent = `Gagal memuat provider: ${err.message}`;
  }
}

if (btnPiLogin) btnPiLogin.addEventListener('click', async () => {
  btnPiLogin.disabled = true;
  try {
    const flow = await piAuthRequest('start', { provider: piAuthProvider.value });
    piAuthAnswer.value = '';
    renderPiFlow(flow);
    if (!['complete', 'error'].includes(flow.state)) pollPiFlow();
  } catch (err) {
    showToast(`Login Pi gagal: ${err.message}`, 'error');
  } finally {
    btnPiLogin.disabled = false;
  }
});
if (btnPiRefresh) btnPiRefresh.addEventListener('click', async () => {
  btnPiRefresh.disabled = true;
  try {
    await loadPiAuthStatus({ refresh: true });
    await loadPiProviders();
    showToast('Status & model provider Pi diperbarui.', 'info');
  } finally {
    btnPiRefresh.disabled = false;
  }
});
if (btnPiSubmit) btnPiSubmit.addEventListener('click', async () => {
  if (!piAuthAnswer.value.trim()) return;
  btnPiSubmit.disabled = true;
  try {
    const flow = await piAuthRequest('answer', { id: activePiFlowId, value: piAuthAnswer.value });
    piAuthAnswer.value = '';
    renderPiFlow(flow);
  } catch (err) {
    piAuthMessage.textContent = err.message;
  } finally {
    btnPiSubmit.disabled = false;
  }
});
loadPiAuthStatus();

btnReload.addEventListener("click", () => {
  loadSettings();
  showToast("Pengaturan disegarkan.", "info");
});

// Submit Form
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    BOT_TOKEN: botTokenInput.value.trim(),
    ALLOWED_TELEGRAM_IDS: allowedIdsInput.value.trim(),
    CLI_ENGINE: cliEngineSelect ? cliEngineSelect.value : (currentSettings.CLI_ENGINE || "pi"),
    CMD_MAX_TURNS: cmdMaxTurnsInput ? (cmdMaxTurnsInput.value.trim() || "300") : (currentSettings.CMD_MAX_TURNS || "300"),
    PI_MODEL: piModelSelect ? piModelSelect.value : (currentSettings.PI_MODEL || "openai/gpt-oss-120b"),
    PI_AUTO_SPECIALIST: piAutoSpecialistCheckbox ? (piAutoSpecialistCheckbox.checked ? "true" : "false") : "true",
    PI_CODER_PROVIDER: piCoderProviderInput ? (piCoderProviderInput.value.trim() || "openai-codex") : "openai-codex",
    PI_CODER_MODEL: piCoderModelInput ? (piCoderModelInput.value.trim() || "gpt-5.6-luna") : "gpt-5.6-luna",
    PI_WRITER_PROVIDER: piWriterProviderInput ? (piWriterProviderInput.value.trim() || "openai-codex") : "openai-codex",
    PI_WRITER_MODEL: piWriterModelInput ? (piWriterModelInput.value.trim() || "gpt-5.6-luna") : "gpt-5.6-luna",
    scopeRole: scopeRoleCustomRadio?.checked ? "custom" : "auto",
    customFolders: customFoldersInput ? customFoldersInput.value.trim() : "",
    sandboxConfig: {
      role: scopeRoleCustomRadio?.checked ? "custom" : "auto",
      customFolders: customFoldersInput ? customFoldersInput.value.trim() : "",
      piSandbox: Boolean(scopeRoleCustomRadio?.checked),
    },
    piSandbox: scopeRoleCustomRadio ? scopeRoleCustomRadio.checked : false,
    TASK_TIMEOUT_MS: timeoutInput.value.trim(),
    TASK_MAX_TIMEOUT_MS: maxTimeoutInput ? maxTimeoutInput.value.trim() : "14400000",
    autonomyConfig: {
      mode: autonomyModeStrict?.checked ? "strict" : (autonomyModeBalanced?.checked ? "balanced" : "orchestrator"),
    },
    GITHUB_TOKEN: githubTokenInput ? githubTokenInput.value.trim() : "",
    DEPLOY_COMMAND: deployCommandInput ? deployCommandInput.value.trim() : "",
    GROQ_API_KEY: groqApiKeyInput ? groqApiKeyInput.value.trim() : "",
    OPENAI_API_KEY: openaiApiKeyInput ? openaiApiKeyInput.value.trim() : "",
    voiceConfig: {
      provider: voiceProviderSelect ? voiceProviderSelect.value : "groq",
      language: voiceLanguageSelect ? voiceLanguageSelect.value : "id",
      groqApiKey: groqApiKeyInput ? groqApiKeyInput.value.trim() : "",
      openaiApiKey: openaiApiKeyInput ? openaiApiKeyInput.value.trim() : "",
      model: voiceProviderSelect?.value === "groq" ? "whisper-large-v3-turbo" : "whisper-1",
    },
    sentryConfig: {
      enabled: sentryEnabledCheckbox ? sentryEnabledCheckbox.checked : true,
      autoHeal: sentryAutoHealCheckbox ? sentryAutoHealCheckbox.checked : true,
      checkIntervalMinutes: sentryIntervalSelect ? Number(sentryIntervalSelect.value) : 5,
      diskThresholdPercent: sentryDiskThresholdInput ? Number(sentryDiskThresholdInput.value) : 88,
      targetContainers: monitoredContainers,
    },
  };

  btnSubmit.disabled = true;
  saveSpinner.classList.remove("hidden");
  saveBtnText.textContent = "Menyimpan...";

  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Gagal menyimpan");
    }

    // Juga perbarui pengaturan otomasi (/api/automation)
    await fetch("/api/automation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: watcherEnabledCheckbox ? watcherEnabledCheckbox.checked : true,
        autoAnalyze: autoAnalyzeCheckbox ? autoAnalyzeCheckbox.checked : true,
        autoFix: autoFixCheckbox ? autoFixCheckbox.checked : false,
        deployCommand: deployCommandInput ? deployCommandInput.value.trim() : undefined,
      }),
    }).catch(() => {});

    currentSettings = { ...currentSettings, ...payload };
    updateBadges(currentSettings);
    showToast("Pengaturan & Otomasi berhasil disimpan!", "success");
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  } finally {
    btnSubmit.disabled = false;
    saveSpinner.classList.add("hidden");
    saveBtnText.textContent = "Simpan Pengaturan";
  }
});

async function loadDeployProjects() {
  if (!projectDeploySelect && !projectsList) return;
  try {
    const res = await fetch("/api/projects", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal membaca project");
    if (projectsList) {
      projectsList.innerHTML = "";
      if (!data.projects?.length) {
        projectsList.innerHTML = '<div class="form-help">Belum ada repository Git di folder /projects.</div>';
      }
      for (const project of data.projects || []) {
        const row = document.createElement("div");
        row.className = "project-row";
        row.innerHTML = `<div><strong>${escapeHtml(project.name)}</strong><small>${project.hasCompose ? "Docker Compose" : project.hasPackage ? "Node.js" : "Git project"} · ${escapeHtml(project.path)}</small></div><button type="button" class="btn btn-primary btn-project-update" data-project="${escapeHtml(project.name)}">Update / Build</button>`;
        row.querySelector("button").addEventListener("click", () => updateProjectFromList(project.name, row.querySelector("button")));
        projectsList.appendChild(row);
      }
    }
  } catch (err) {
    if (projectDeploySelect) projectDeploySelect.innerHTML = '<option value="">Gagal memuat project</option>';
    showToast(`Project gagal dimuat: ${err.message}`, "error");
  }
}

async function updateProjectFromList(project, button) {
  if (!await showConfirmModal({
    title: "Update / Build Project",
    message: `Update / build project ${project}?\n\nHanya project ini yang akan di-pull dari GitHub, lalu install/build jika ada perubahan.`,
    confirmText: "Update / Build",
  })) return;
  button.disabled = true;
  button.textContent = "Updating...";
  try {
    const res = await fetch("/api/projects/update", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project }) });
    const data = await res.json();
    if (!res.ok || !data.ok || !data.result?.success) throw new Error(data.error || data.result?.output || "Update gagal");
    showToast(`✅ ${project} berhasil di-update (${data.result.durationSec || 0}s).`, "success", 8000);
  } catch (err) {
    showToast(`❌ ${project}: ${err.message}`, "error", 8000);
  } finally {
    button.disabled = false;
    button.textContent = "Update / Build";
  }
}

async function runSelectedProjectUpdate(restartOnly = false) {
  const project = projectDeploySelect?.value;
  if (!project) return showToast("Pilih project di folder /projects terlebih dahulu.", "error");
  const action = restartOnly ? "restart" : "pull, build/deploy, dan restart";
  if (!await showConfirmModal({
    title: restartOnly ? "Restart Project" : "Deploy Project",
    message: `Jalankan ${action} untuk project ${project}?`,
    confirmText: restartOnly ? "Restart" : "Jalankan",
  })) return;
  const button = restartOnly ? btnRestartService : btnApplyUpdate;
  button.disabled = true;
  try {
    const res = await fetch("/api/projects/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project, restartOnly }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Operasi project gagal");
    updateStatus.textContent = `${project}: selesai`;
    showToast(`✅ ${project} berhasil diproses (${data.result?.durationSec || 0}s).`, "success", 8000);
  } catch (err) {
    showToast(`${project} gagal: ${err.message}`, "error", 8000);
  } finally {
    button.disabled = false;
  }
}

// Update dan restart project dari Web UI
async function checkProjectUpdate() {
  if (!btnCheckUpdate) return;
  const project = projectDeploySelect?.value;
  if (project) {
    btnCheckUpdate.disabled = true;
    try {
      const res = await fetch("/api/projects/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Gagal mengecek project");
      const result = data.result;
      updateStatus.textContent = result.hasUpdate ? `${project}: ${result.currentCommit} → ${result.latestCommit}` : `${project}: sudah terbaru (${result.currentCommit})`;
      showToast(result.hasUpdate ? `Update tersedia untuk ${project}.` : `${project} sudah versi terbaru.`, result.hasUpdate ? "info" : "success");
    } catch (err) {
      updateStatus.textContent = "Gagal mengecek";
      showToast(`Error: ${err.message}`, "error");
    } finally {
      btnCheckUpdate.disabled = false;
    }
    return;
  }
  btnCheckUpdate.disabled = true;
  try {
    const res = await fetch("/api/update/check", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Gagal mengecek update");
    updateStatus.textContent = data.hasUpdate
      ? `Update tersedia: ${data.currentCommit} → ${data.latestCommit}`
      : `Sudah terbaru (${data.currentCommit})`;
    showToast(data.hasUpdate ? "Update tersedia di GitHub." : "Project sudah versi terbaru.", data.hasUpdate ? "info" : "success");
  } catch (err) {
    updateStatus.textContent = "Gagal mengecek";
    showToast(`Error: ${err.message}`, "error");
  } finally {
    btnCheckUpdate.disabled = false;
  }
}

async function applyProjectUpdate() {
  if (!btnApplyUpdate) return;
  if (!await showConfirmModal({
    title: "Apply Update",
    message: "Pull kode terbaru, install/build, lalu restart service sekarang?",
    confirmText: "Update & Restart",
  })) return;
  btnApplyUpdate.disabled = true;
  try {
    const project = projectDeploySelect?.value;
    if (project) return runSelectedProjectUpdate(false);
    const res = await fetch("/api/update/apply", { method: "POST" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Update gagal");
    showToast(data.result?.updated ? "Update berhasil. Service sedang restart..." : (data.result?.reason || "Tidak ada update."), "success", 8000);
    updateStatus.textContent = data.result?.newCommit ? `Diterapkan: ${data.result.newCommit}` : "Tidak ada update";
  } catch (err) {
    showToast(`Update gagal: ${err.message}`, "error", 8000);
  } finally {
    btnApplyUpdate.disabled = false;
  }
}

async function restartProjectService() {
  if (!btnRestartService || !await showConfirmModal({
    title: "Restart Service",
    message: "Restart service project sekarang?",
    confirmText: "Restart",
    danger: true,
  })) return;
  btnRestartService.disabled = true;
  try {
    const project = projectDeploySelect?.value;
    if (project) return runSelectedProjectUpdate(true);
    const res = await fetch("/api/service/restart", { method: "POST" });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || "Restart gagal");
    showToast("Service sedang direstart...", "success");
  } catch (err) {
    showToast(`Restart gagal: ${err.message}`, "error");
    btnRestartService.disabled = false;
  }
}
btnCheckUpdate?.addEventListener("click", checkProjectUpdate);
btnApplyUpdate?.addEventListener("click", applyProjectUpdate);
btnRestartService?.addEventListener("click", restartProjectService);
btnRefreshProjects?.addEventListener("click", loadDeployProjects);
loadDeployProjects();

// Listener untuk Test Deploy via Web UI
if (btnTestDeploy) {
  btnTestDeploy.addEventListener("click", async () => {
    btnTestDeploy.disabled = true;
    const origHtml = btnTestDeploy.innerHTML;
    btnTestDeploy.innerHTML = `<span>Menjalankan...</span>`;

    try {
      showToast("Memulai eksekusi deployment di server...", "info");
      const res = await fetch("/api/deploy/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customCommand: deployCommandInput ? deployCommandInput.value.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (data.ok && data.result?.success) {
        showToast(`✅ Deploy Berhasil (${data.result.durationSec}s)! Perintah: ${data.result.command}`, "success", 6000);
      } else {
        showToast(`❌ Deploy Gagal (Exit ${data.result?.code}): ${data.result?.output || data.error}`, "error", 8000);
      }
    } catch (err) {
      showToast(`Error menghubungi server: ${err.message}`, "error");
    } finally {
      btnTestDeploy.disabled = false;
      btnTestDeploy.innerHTML = origHtml;
    }
  });
}

// Toggle visibility password untuk Groq & OpenAI
if (toggleGroqKeyBtn && groqApiKeyInput) {
  toggleGroqKeyBtn.addEventListener("click", () => {
    groqApiKeyInput.type = groqApiKeyInput.type === "password" ? "text" : "password";
  });
}
if (toggleOpenaiKeyBtn && openaiApiKeyInput) {
  toggleOpenaiKeyBtn.addEventListener("click", () => {
    openaiApiKeyInput.type = openaiApiKeyInput.type === "password" ? "text" : "password";
  });
}

// Sentry Dynamic Containers State
let monitoredContainers = [];
let isDockerHostAvailable = true;
const liveContainerStatusMap = new Map();

const localDockerNotice = document.getElementById("localDockerNotice");
const dockerEnvBadge = document.getElementById("dockerEnvBadge");
const containerConfigControls = document.getElementById("containerConfigControls");
const newContainerInput = document.getElementById("newContainerInput");
const btnAddContainer = document.getElementById("btnAddContainer");
const containerHealthGrid = document.getElementById("containerHealthGrid");

// Render Grid Kontainer secara dinamis
function renderContainerGrid() {
  if (!containerHealthGrid) return;

  if (!isDockerHostAvailable) {
    if (localDockerNotice) localDockerNotice.style.display = "flex";
    if (dockerEnvBadge) {
      dockerEnvBadge.textContent = "💻 Mode Lokal";
      dockerEnvBadge.className = "switch-status-text off";
    }
    if (containerConfigControls) containerConfigControls.style.display = "none";
    return;
  }

  if (localDockerNotice) localDockerNotice.style.display = "none";
  if (containerConfigControls) containerConfigControls.style.display = "block";
  if (dockerEnvBadge) {
    dockerEnvBadge.textContent = "🟢 VPS Docker Aktif";
    dockerEnvBadge.className = "switch-status-text on";
  }

  containerHealthGrid.innerHTML = "";

  if (monitoredContainers.length === 0) {
    containerHealthGrid.innerHTML = `
      <div style="grid-column: 1 / -1; padding: 1.25rem; text-align: center; color: var(--text-muted); font-size: 0.85rem; border: 1px dashed var(--border-subtle); border-radius: var(--radius-md);">
        Belum ada kontainer yang dipantau. Tambahkan nama kontainer di atas untuk memantau.
      </div>
    `;
    return;
  }

  for (const name of monitoredContainers) {
    const card = document.createElement("div");
    card.className = "container-health-card";

    const statusInfo = liveContainerStatusMap.get(name);
    const isExited = statusInfo ? !statusInfo.running : false;
    const statusText = statusInfo ? (statusInfo.running ? "Running" : "Exited") : "Terdaftar";

    card.innerHTML = `
      <div class="container-health-info" style="flex: 1;">
        <span class="container-health-name font-mono">${name}</span>
        <span class="container-health-desc">${statusText}</span>
      </div>
      <div style="display: flex; align-items: center; gap: 0.6rem;">
        <span class="container-status-dot ${isExited ? "exited" : ""}" title="${statusText}"></span>
        <button type="button" class="btn-del-container" data-container="${name}" title="Hapus dari pantauan" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; font-size: 0.9rem; padding: 2px 4px; border-radius: 4px;">✕</button>
      </div>
    `;

    const delBtn = card.querySelector(".btn-del-container");
    if (delBtn) {
      delBtn.addEventListener("click", () => {
        monitoredContainers = monitoredContainers.filter((c) => c !== name);
        renderContainerGrid();
        showToast(`Kontainer ${name} dihapus dari pantauan.`, "info");
      });
    }

    containerHealthGrid.appendChild(card);
  }
}

if (btnAddContainer && newContainerInput) {
  const handleAdd = () => {
    const val = newContainerInput.value.trim();
    if (!val) return;
    if (monitoredContainers.includes(val)) {
      showToast(`Kontainer ${val} sudah ada di daftar pantauan.`, "info");
      return;
    }
    monitoredContainers.push(val);
    newContainerInput.value = "";
    renderContainerGrid();
    showToast(`Kontainer ${val} ditambahkan ke daftar pantauan!`, "success");
  };

  btnAddContainer.addEventListener("click", handleAdd);
  newContainerInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAdd();
    }
  });
}

// Listener untuk Audit Server Sentry via Web UI
if (btnAuditSentry) {
  btnAuditSentry.addEventListener("click", async () => {
    btnAuditSentry.disabled = true;
    const origHtml = btnAuditSentry.innerHTML;
    btnAuditSentry.innerHTML = `<span>Mengaudit server...</span>`;

    try {
      showToast("Menjalankan audit kesehatan server & kontainer...", "info");
      const res = await fetch("/api/sentry/check", { method: "POST" });
      const data = await res.json();
      if (data.ok && data.summary) {
        if (sentryAuditResult) sentryAuditResult.style.display = "block";
        if (sentryAuditText) sentryAuditText.textContent = data.summary;

        if (data.dockerStatus) {
          isDockerHostAvailable = data.dockerStatus.available !== false;
          if (Array.isArray(data.dockerStatus.containers)) {
            liveContainerStatusMap.clear();
            for (const c of data.dockerStatus.containers) {
              liveContainerStatusMap.set(c.name, c);
            }
          }
        }
        renderContainerGrid();

        showToast(
          data.health?.healthy ? "✅ Seluruh kontainer & disk prima!" : "⚠️ Peringatan kesehatan server terdeteksi",
          data.health?.healthy ? "success" : "warning",
          5000
        );
      } else {
        showToast(`Audit gagal: ${data.error || "Gagal memproses"}`, "error");
      }
    } catch (err) {
      showToast(`Gagal menghubungi server: ${err.message}`, "error");
    } finally {
      btnAuditSentry.disabled = false;
      btnAuditSentry.innerHTML = origHtml;
    }
  });
}

// Dynamic Switch Badges
const sentryStatusBadge = document.getElementById("sentryStatusBadge");
const healStatusBadge = document.getElementById("healStatusBadge");
const badgeSentry = document.getElementById("badgeSentry");
const badgeVoice = document.getElementById("badgeVoice");

function updateToggleBadges() {
  if (sentryStatusBadge && sentryEnabledCheckbox) {
    const isOn = sentryEnabledCheckbox.checked;
    sentryStatusBadge.textContent = isOn ? "Aktif" : "Nonaktif";
    sentryStatusBadge.className = `switch-status-text ${isOn ? "on" : "off"}`;
    if (badgeSentry) {
      badgeSentry.textContent = isOn ? "🟢 24/7 Aktif" : "🔴 Nonaktif";
      badgeSentry.style.color = isOn ? "var(--accent-emerald)" : "var(--accent-rose)";
    }
  }
  if (healStatusBadge && sentryAutoHealCheckbox) {
    const isOn = sentryAutoHealCheckbox.checked;
    healStatusBadge.textContent = isOn ? "Aktif" : "Nonaktif";
    healStatusBadge.className = `switch-status-text ${isOn ? "on" : "off"}`;
  }
}

if (sentryEnabledCheckbox) {
  sentryEnabledCheckbox.addEventListener("change", updateToggleBadges);
}
if (sentryAutoHealCheckbox) {
  sentryAutoHealCheckbox.addEventListener("change", updateToggleBadges);
}

// Tab Switching Navigation (Segmented Control)
const tabButtons = document.querySelectorAll(".tab-btn");
const cards = document.querySelectorAll(".card[data-section]");
const quickActionButtons = document.querySelectorAll("[data-jump-tab]");

function activateTab(tabId) {
  tabButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-tab") === tabId);
  });

  cards.forEach((card) => {
    const section = card.getAttribute("data-section");
    if (tabId === "all" || section === tabId) {
      card.style.display = "";
      card.classList.add("tab-content-panel");
    } else {
      card.style.display = "none";
      card.classList.remove("tab-content-panel");
    }
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tabId = btn.getAttribute("data-tab");
    activateTab(tabId);
  });
});

quickActionButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    activateTab(btn.getAttribute("data-jump-tab"));
    document.querySelector(".nav-tabs-wrapper")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

// Initialize on page load
loadSettings();
