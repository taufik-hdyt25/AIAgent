const SETTINGS = [
  "enabled",
  "revealOnHover",
  "chatNames",
  "chatPreviews",
  "profileName",
  "messageText",
  "avatars",
  "media",
  "status",
  "hiddenChats",
];
const PIN_KEY = "whatsappPrivacyBlurPinHash";
const DEFAULTS = {
  enabled: true,
  revealOnHover: true,
  chatNames: true,
  chatPreviews: true,
  profileName: true,
  messageText: true,
  avatars: true,
  media: true,
  status: true,
  hiddenChats: [],
};

const $ = (id) => document.getElementById(id);

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function hashPin(pin) {
  const bytes = new TextEncoder().encode(pin);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function getPinHash() {
  const data = await chrome.storage.local.get(PIN_KEY);
  return data[PIN_KEY] || "";
}

function show(id) { $(id).classList.remove("hidden"); }
function hide(id) { $(id).classList.add("hidden"); }

async function loadSettings() {
  const tab = await getActiveTab();
  if (!tab?.url?.startsWith("https://web.whatsapp.com/")) {
    $("settingsPanel").classList.remove("hidden");
    $("settingsPanel").querySelectorAll("input, textarea, button").forEach((node) => { node.disabled = true; });
    return;
  }

  try {
    const state = await chrome.tabs.sendMessage(tab.id, { type: "getSettings" });
    const settings = { ...DEFAULTS, ...(state?.settings || {}) };
    for (const key of SETTINGS) {
      const input = $(key);
      if (!input) continue;
      if (key === "hiddenChats") input.value = (settings[key] || []).join("\n");
      else input.checked = settings[key] !== false;
    }
  } catch {
    for (const key of SETTINGS) {
      const input = $(key);
      if (!input) continue;
      if (key === "hiddenChats") input.value = "";
      else input.checked = true;
    }
  }
}

async function sendSettings() {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  const settings = {};
  for (const key of SETTINGS) {
    const input = $(key);
    settings[key] = key === "hiddenChats"
      ? input.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean)
      : input.checked;
  }
  await chrome.tabs.sendMessage(tab.id, { type: "setSettings", settings }).catch(() => {});
}

async function unlockOrSetup() {
  const pinHash = await getPinHash();
  if (pinHash) show("pinUnlock");
  else show("pinSetup");
}

$("setPin").addEventListener("click", async () => {
  const pin = $("newPin").value;
  const confirm = $("confirmPin").value;
  if (pin.length < 4) return ($("setupError").textContent = "PIN minimal 4 karakter.");
  if (pin !== confirm) return ($("setupError").textContent = "Konfirmasi PIN tidak cocok.");
  await chrome.storage.local.set({ [PIN_KEY]: await hashPin(pin) });
  hide("pinSetup");
  show("settingsPanel");
  await loadSettings();
});

$("unlock").addEventListener("click", async () => {
  const actual = await getPinHash();
  const entered = await hashPin($("unlockPin").value);
  if (!actual || entered !== actual) return ($("unlockError").textContent = "PIN salah.");
  hide("pinUnlock");
  show("settingsPanel");
  await loadSettings();
});

$("save").addEventListener("click", async () => {
  await sendSettings();
  window.close();
});

$("reset").addEventListener("click", async () => {
  for (const key of SETTINGS) {
    const input = $(key);
    if (key === "hiddenChats") input.value = "";
    else input.checked = DEFAULTS[key];
  }
  await sendSettings();
});

$("removePin").addEventListener("click", async () => {
  if (!confirm("Hapus PIN pengaturan?")) return;
  await chrome.storage.local.remove(PIN_KEY);
  hide("settingsPanel");
  await unlockOrSetup();
});

unlockOrSetup();
