(() => {
  const STORAGE_KEY = "whatsappPrivacyBlurSettings";
  const DEFAULTS = {
    enabled: true,
    chatNames: true,
    chatPreviews: true,
    profileName: true,
    messageText: true,
    avatars: true,
    media: true,
    status: true,
    revealOnHover: true,
    hiddenChats: [],
  };

  const SELECTORS = {
    chatNames: [
      "#pane-side [role='listitem'] span[title]",
      "#pane-side [data-testid='cell-frame-title']",
      "#pane-side [data-testid='conversation-info-header'] span[title]",
    ],
    chatPreviews: [
      "#pane-side [data-testid='cell-frame-secondary']",
      "#pane-side [data-testid='last-msg']",
      "#pane-side [data-testid='conversation-info-subtitle']",
      "#pane-side [role='listitem'] span[dir='auto']:not([title])",
    ],
    profileName: [
      "[data-testid='conversation-header'] span[title]",
      "[data-testid='conversation-header'] [data-testid='conversation-info-header']",
      "header [data-testid='conversation-info-header'] span",
      "[data-testid='drawer-right'] [data-testid='contact-info-name']",
    ],
    messageText: [
      "[data-testid='msg-container'] .copyable-text",
      "[data-testid='msg-container'] [data-pre-plain-text]",
      "[data-testid='msg-container'] span[dir='ltr']",
    ],
    avatars: [
      "#pane-side [data-testid='avatar']",
      "#pane-side img",
      "[data-testid='conversation-header'] img",
      "[data-testid='avatar']",
    ],
    media: [
      "[data-testid='msg-container'] img",
      "[data-testid='msg-container'] video",
      "[data-testid='image-thumb']",
      "[data-testid='media-viewer']",
      "[data-testid='media-viewer'] img",
    ],
    status: [
      "[data-testid='status-v3-panel']",
      "[data-testid='status-list']",
      "[data-testid='status-v3-unread']",
    ],
  };

  let settings = { ...DEFAULTS };
  let observer;
  let scanQueued = false;

  function applyRootState() {
    const root = document.documentElement;
    root.classList.toggle("privacy-blur-enabled", settings.enabled);
    root.dataset.privacyBlur = settings.enabled ? "on" : "off";
    for (const key of Object.keys(DEFAULTS)) {
      root.classList.toggle(`privacy-blur-${key}`, settings.enabled && settings[key]);
    }
  }

  function normalize(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  }

  function chatMatchesHiddenName(item) {
    const hidden = (settings.hiddenChats || []).map(normalize).filter(Boolean);
    if (!hidden.length) return false;
    const candidates = [
      item.querySelector("span[title]")?.getAttribute("title"),
      item.querySelector("[data-testid='cell-frame-title']")?.textContent,
      item.querySelector("span[dir='auto']")?.textContent,
    ].map(normalize).filter(Boolean);
    return hidden.some((name) => candidates.some((candidate) => candidate === name || candidate.includes(name)));
  }

  function clearTargets() {
    document.querySelectorAll(".privacy-blur-target").forEach((node) => {
      node.classList.remove("privacy-blur-target");
      node.removeAttribute("data-privacy-blur-type");
    });
    document.querySelectorAll(".privacy-hidden-chat").forEach((node) => node.classList.remove("privacy-hidden-chat"));
  }

  function applyHiddenChats() {
    const items = document.querySelectorAll(
      "#pane-side [role='listitem'], #pane-side [data-testid='cell-frame-container'], #pane-side > div > div"
    );
    items.forEach((item) => {
      if (chatMatchesHiddenName(item)) item.classList.add("privacy-hidden-chat");
    });
  }

  function scan() {
    scanQueued = false;
    clearTargets();
    applyHiddenChats();
    if (!settings.enabled) return;

    for (const [type, selectors] of Object.entries(SELECTORS)) {
      if (!settings[type]) continue;
      for (const selector of selectors) {
        document.querySelectorAll(selector).forEach((node) => {
          if (node.closest("[data-privacy-blur-ignore='true']")) return;
          node.classList.add("privacy-blur-target");
          node.dataset.privacyBlurType = type;
        });
      }
    }
  }

  function scheduleScan() {
    if (scanQueued) return;
    scanQueued = true;
    requestAnimationFrame(scan);
  }

  function saveAndApply(next) {
    settings = { ...DEFAULTS, ...settings, ...next };
    chrome.storage.local.set({ [STORAGE_KEY]: settings });
    applyRootState();
    scheduleScan();
  }

  function init() {
    chrome.storage.local.get({ [STORAGE_KEY]: DEFAULTS }, (data) => {
      settings = { ...DEFAULTS, ...(data[STORAGE_KEY] || {}) };
      applyRootState();
      scan();
      observer = new MutationObserver(() => {
        scheduleScan();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "getSettings") sendResponse({ settings });
    if (message?.type === "setSettings") {
      saveAndApply(message.settings || {});
      sendResponse({ settings });
    }
    return true;
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.key.toLowerCase() === "b") {
      event.preventDefault();
      saveAndApply({ enabled: !settings.enabled });
    }
  });

  init();
})();
