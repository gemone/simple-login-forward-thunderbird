/**
 * SimpleLogin Forward - Options Page
 */

// Default configuration values
const DEFAULTS = {
  apiKey: "",
  apiBaseUrl: "https://app.simplelogin.io",
  hostname: "",
  mailboxId: null,
  enabled: true
};

// DOM elements
const elements = {
  apiKey: document.getElementById("apiKey"),
  apiBaseUrl: document.getElementById("apiBaseUrl"),
  hostname: document.getElementById("hostname"),
  mailboxId: document.getElementById("mailboxId"),
  enabled: document.getElementById("enabled"),
  save: document.getElementById("save"),
  saveStatus: document.getElementById("saveStatus"),
  testConnection: document.getElementById("testConnection"),
  connectionStatus: document.getElementById("connectionStatus"),
  clearCache: document.getElementById("clearCache")
};

/**
 * Load saved settings
 */
async function loadSettings() {
  try {
    const settings = await browser.storage.local.get(DEFAULTS);

    elements.apiKey.value = settings.apiKey || "";
    elements.apiBaseUrl.value = settings.apiBaseUrl || DEFAULTS.apiBaseUrl;
    elements.hostname.value = settings.hostname || "";
    elements.mailboxId.value = settings.mailboxId || "";
    elements.enabled.checked = settings.enabled !== false;

    console.log("Settings loaded:", settings);
  } catch (error) {
    console.error("Error loading settings:", error);
    showSaveStatus("Error loading settings", "error");
  }
}

/**
 * Save settings
 */
async function saveSettings() {
  try {
    showSaveStatus("Saving...", "saving");

    const settings = {
      apiKey: elements.apiKey.value.trim(),
      apiBaseUrl: elements.apiBaseUrl.value.trim() || DEFAULTS.apiBaseUrl,
      hostname: elements.hostname.value.trim() || "",
      mailboxId: elements.mailboxId.value ? parseInt(elements.mailboxId.value, 10) : null,
      enabled: elements.enabled.checked
    };

    await browser.storage.local.set(settings);

    console.log("Settings saved:", settings);
    showSaveStatus("Settings saved!", "saved");

    // Clear success message after 2 seconds
    setTimeout(() => {
      if (elements.saveStatus.classList.contains("saved")) {
        elements.saveStatus.textContent = "";
      }
    }, 2000);

  } catch (error) {
    console.error("Error saving settings:", error);
    showSaveStatus("Error saving settings", "error");
  }
}

/**
 * Show save status
 */
function showSaveStatus(message, type) {
  elements.saveStatus.textContent = message;
  elements.saveStatus.className = "save-status " + type;

  if (type === "saving") {
    elements.save.disabled = true;
  } else {
    elements.save.disabled = false;
  }
}

/**
 * Test connection to SimpleLogin API
 */
async function testConnection() {
  const config = {
    apiKey: elements.apiKey.value.trim(),
    apiBaseUrl: elements.apiBaseUrl.value.trim() || DEFAULTS.apiBaseUrl,
    mailboxId: elements.mailboxId.value ? parseInt(elements.mailboxId.value, 10) : null
  };

  if (!config.apiKey) {
    showConnectionStatus("Please enter an API key first", "error");
    return;
  }

  // Show loading state
  elements.testConnection.classList.add("btn-loading");
  elements.testConnection.disabled = true;
  showConnectionStatus("Testing connection...", "info");

  try {
    const response = await browser.runtime.sendMessage({
      action: "testConnection",
      config: config
    });

    if (response.success) {
      showConnectionStatus(
        `Connected! Found ${response.result.aliasCount} aliases.`,
        "success"
      );
    } else {
      showConnectionStatus(
        `Connection failed: ${response.error?.message || "Unknown error"}`,
        "error"
      );
    }
  } catch (error) {
    console.error("Test connection error:", error);
    showConnectionStatus(`Connection failed: ${error.message}`, "error");
  } finally {
    elements.testConnection.classList.remove("btn-loading");
    elements.testConnection.disabled = false;
  }
}

/**
 * Show connection status
 */
function showConnectionStatus(message, type) {
  elements.connectionStatus.textContent = message;
  elements.connectionStatus.className = "status-message " + type;
  elements.connectionStatus.classList.remove("hidden");
}

/**
 * Clear cache
 */
async function clearCache() {
  try {
    await browser.runtime.sendMessage({ action: "clearCache" });
    alert("Cache cleared successfully!");
  } catch (error) {
    console.error("Error clearing cache:", error);
    alert("Error clearing cache: " + error.message);
  }
}

/**
 * Initialize the options page
 */
function init() {
  // Load settings on page load
  loadSettings();

  // Event listeners
  elements.save.addEventListener("click", saveSettings);
  elements.testConnection.addEventListener("click", testConnection);
  elements.clearCache.addEventListener("click", clearCache);

  // Save on Enter key in input fields (but not in password field to avoid accidental saves)
  const inputs = [elements.apiBaseUrl, elements.hostname, elements.mailboxId];
  inputs.forEach(input => {
    input.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        saveSettings();
      }
    });
  });

  // Hide connection status when changing inputs
  [elements.apiKey, elements.apiBaseUrl].forEach(input => {
    input.addEventListener("input", () => {
      if (!elements.connectionStatus.classList.contains("hidden")) {
        elements.connectionStatus.classList.add("hidden");
      }
    });
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
