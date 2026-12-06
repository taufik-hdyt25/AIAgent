(() => {
  const KEY = "whatsappPrivacyBlurEnabled";
  const SELECTORS = [
    "[data-testid='conversation-panel-wrapper']",
    "[data-testid='conversation-list']",
    "[data-testid='chat-list']",
    "[data-testid='msg-container']",
    "[data-testid='image-thumb']",
    "[data-testid='media-viewer']",
    "header",
    "main [role='row']",
    "main [data-testid*='message']",
    "main img",
  ];

  let enabled = true;
  let observer;
  let style;

  function apply() {
    document.documentElement.classList.toggle("privacy-blur-enabled", enabled);
    document.documentElement.dataset.privacyBlur = enabled ? "on" : "off";
  }

  function scan() {
    if (!enabled) return;
    for (const selector of SELECTORS) {
      document.querySelectorAll(selector).forEach((node) => {
        if (node.closest("[data-privacy-blur-ignore='true']")) return;
        node.classList.add("privacy-blur-target");
      });
    }
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    chrome.storage.local.set({ [KEY]: enabled });
    apply();
    scan();
    window.dispatchEvent(new CustomEvent("whatsapp-privacy-blur", { detail: { enabled } }));
  }

  function installButton() {
    if (document.getElementById("privacy-blur-toggle")) return;
    const button = document.createElement("button");
    button.id = "privacy-blur-toggle";
    button.type = "button";
    button.title = "Toggle WhatsApp Privacy Blur (Alt+B)";
    button.textContent = "PB";
    button.addEventListener("click", () => setEnabled(!enabled));
    document.body.appendChild(button);
  }

  function init() {
    chrome.storage.local.get({ [KEY]: true }, (data) => {
      enabled = data[KEY] !== false;
      apply();
      scan();
      installButton();
      observer = new MutationObserver(() => {
        scan();
        installButton();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "getState") sendResponse({ enabled });
    if (message?.type === "setState") {
      setEnabled(message.enabled);
      sendResponse({ enabled });
    }
    return true;
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey && event.key.toLowerCase() === "b") {
      event.preventDefault();
      setEnabled(!enabled);
    }
  });

  init();
})();
