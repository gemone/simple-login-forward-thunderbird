/**
 * SimpleLogin Forward - Compose Popup
 *
 * Allows selecting a SimpleLogin alias to use as Reply-To.
 * The From address stays as your real email for SMTP authentication.
 */

// DOM elements
const elements = {
  loading: document.getElementById("loading"),
  error: document.getElementById("error"),
  errorMessage: document.getElementById("errorMessage"),
  empty: document.getElementById("empty"),
  aliasList: document.getElementById("aliasList"),
  aliases: document.getElementById("aliases"),
  searchInput: document.getElementById("searchInput"),
  noResults: document.getElementById("noResults"),
  openSettings: document.getElementById("openSettings"),
  retry: document.getElementById("retry")
};

// State
let allAliases = [];
let composeTabId = null;

/**
 * Show a specific state and hide others
 */
function showState(stateName) {
  const states = ["loading", "error", "empty", "aliasList"];
  states.forEach(name => {
    const el = elements[name];
    if (name === stateName) {
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  });
}

/**
 * Show error message
 */
function showError(message, showRetry = false) {
  elements.errorMessage.textContent = message;
  if (showRetry) {
    elements.retry.classList.remove("hidden");
  } else {
    elements.retry.classList.add("hidden");
  }
  showState("error");
}

/**
 * Get the current compose window tab
 */
async function getComposeTab() {
  try {
    // Get the window that opened this popup (should be the compose window)
    const window = await messenger.windows.getCurrent();

    // Query tabs in this window
    const tabs = await messenger.tabs.query({
      windowId: window.id
    });

    // Find the compose tab
    const composeTab = tabs.find(tab => tab.type === "messageCompose");

    if (!composeTab) {
      throw new Error("Could not find compose window");
    }

    return composeTab;
  } catch (error) {
    console.error("Error getting compose tab:", error);
    throw error;
  }
}

/**
 * Fetch SimpleLogin aliases
 * Note: Since we can't import the API module directly in a popup,
 * we need to send a message to background or fetch directly
 */
async function fetchAliases(config) {
  // Try to use cached aliases from storage first
  const cached = await messenger.storage.local.get("aliasesCache");
  const cacheTime = cached.aliasesCacheTime || 0;
  const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  if (cached.aliasesCache && (Date.now() - cacheTime < CACHE_DURATION)) {
    return cached.aliasesCache;
  }

  // Fetch from API
  let pageId = 0;
  let aliases = [];

  while (true) {
    const response = await fetch(
      `${config.apiBaseUrl}/api/v2/aliases?page_id=${pageId}`,
      {
        method: "GET",
        headers: {
          "Authentication": config.apiKey,
          "Content-Type": "application/json"
        }
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to fetch aliases: ${response.statusText}`);
    }

    const data = await response.json();
    const pageAliases = data.aliases || [];
    aliases = aliases.concat(pageAliases);

    if (pageAliases.length === 0 || pageAliases.length < 20) {
      break;
    }
    pageId++;
  }

  // Cache the results
  await messenger.storage.local.set({
    aliasesCache: aliases,
    aliasesCacheTime: Date.now()
  });

  return aliases;
}

/**
 * Render the alias list
 */
function renderAliases(aliases) {
  elements.aliases.innerHTML = "";

  aliases.forEach(alias => {
    const li = document.createElement("li");
    li.className = "alias-item";

    const enabledClass = alias.enabled ? "alias-enabled" : "alias-disabled";

    let html = `<span class="${enabledClass}"></span>`;
    html += `<span class="alias-email">${escapeHtml(alias.email)}</span>`;

    if (alias.note) {
      html += `<div class="alias-note">${escapeHtml(alias.note)}</div>`;
    }

    // Show creation date if no note
    if (!alias.note && alias.creation_timestamp) {
      const date = new Date(alias.creation_timestamp * 1000);
      html += `<div class="alias-note">Created ${date.toLocaleDateString()}</div>`;
    }

    li.innerHTML = html;
    li.dataset.email = alias.email;

    li.addEventListener("click", () => selectAlias(alias.email));

    elements.aliases.appendChild(li);
  });
}

/**
 * Filter aliases based on search query
 */
function filterAliases(query) {
  const q = query.toLowerCase().trim();

  if (!q) {
    return allAliases;
  }

  return allAliases.filter(alias => {
    const emailMatch = alias.email.toLowerCase().includes(q);
    const noteMatch = alias.note && alias.note.toLowerCase().includes(q);
    return emailMatch || noteMatch;
  });
}

/**
 * Handle search input
 */
function handleSearch() {
  const query = elements.searchInput.value;
  const filtered = filterAliases(query);

  if (filtered.length === 0) {
    elements.aliases.innerHTML = "";
    elements.noResults.classList.remove("hidden");
  } else {
    elements.noResults.classList.add("hidden");
    renderAliases(filtered);
  }
}

/**
 * Select an alias and set it as Reply-To
 * Note: We keep the original From address (for SMTP authentication)
 * and set the SimpleLogin alias as Reply-To so replies use reverse aliases
 */
async function selectAlias(email) {
  try {
    // Get current compose details to preserve the original From address
    const details = await messenger.compose.getComposeDetails(composeTabId);

    // Set Reply-To to the selected alias, keep From unchanged
    await messenger.compose.setComposeDetails(composeTabId, {
      replyTo: email,
      from: details.from  // Preserve original From for SMTP authentication
    });

    // Close popup on success
    window.close();
  } catch (error) {
    console.error("Error setting Reply-To:", error);
    showError(`Failed to set Reply-To: ${error.message}`, true);
  }
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Initialize the popup
 */
async function init() {
  showState("loading");

  try {
    // 1. Get compose tab
    const composeTab = await getComposeTab();
    composeTabId = composeTab.id;

    // 2. Get configuration
    const config = await messenger.storage.local.get({
      apiKey: "",
      apiBaseUrl: "https://app.simplelogin.io"
    });

    if (!config.apiKey) {
      showError("API key not configured. Please configure it in settings.");
      return;
    }

    // 3. Fetch aliases
    allAliases = await fetchAliases(config);

    if (allAliases.length === 0) {
      showState("empty");
      return;
    }

    // 4. Sort aliases (enabled first, then by email)
    allAliases.sort((a, b) => {
      if (a.enabled !== b.enabled) {
        return b.enabled ? 1 : -1;
      }
      return a.email.localeCompare(b.email);
    });

    // 5. Render aliases
    renderAliases(allAliases);
    showState("aliasList");

    // 6. Setup search handler
    elements.searchInput.addEventListener("input", handleSearch);
    elements.searchInput.focus();

  } catch (error) {
    console.error("Error initializing popup:", error);
    showError(error.message, true);
  }
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Open settings button
  elements.openSettings.addEventListener("click", () => {
    messenger.runtime.openOptionsPage();
  });

  // Retry button
  elements.retry.addEventListener("click", () => {
    init();
  });
}

/**
 * Handle messages from background script
 */
function handleMessages() {
  messenger.runtime.onMessage.addListener((message) => {
    if (message.action === "refreshAliases") {
      // Clear cache and refresh
      messenger.storage.local.remove(["aliasesCache", "aliasesCacheTime"]);
      init();
    }
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    setupEventListeners();
    handleMessages();
    init();
  });
} else {
  setupEventListeners();
  handleMessages();
  init();
}
