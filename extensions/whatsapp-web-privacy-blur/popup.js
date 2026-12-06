const enabled = document.getElementById("enabled");

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function load() {
  const tab = await getActiveTab();
  if (!tab?.url?.startsWith("https://web.whatsapp.com/")) {
    enabled.disabled = true;
    return;
  }
  try {
    const state = await chrome.tabs.sendMessage(tab.id, { type: "getState" });
    enabled.checked = state?.enabled !== false;
  } catch {
    enabled.checked = true;
  }
}

enabled.addEventListener("change", async () => {
  const tab = await getActiveTab();
  if (tab?.id) await chrome.tabs.sendMessage(tab.id, { type: "setState", enabled: enabled.checked }).catch(() => {});
});

document.getElementById("save").addEventListener("click", () => window.close());
load();
