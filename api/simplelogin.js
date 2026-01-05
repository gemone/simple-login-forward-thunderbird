/**
 * SimpleLogin API Wrapper
 *
 * Provides methods to interact with the SimpleLogin API for managing
 * aliases and reverse aliases (contacts).
 */

const SimpleLoginAPI = (function () {
  // Cache for aliases and contacts
  let aliasesCache = [];
  let contactsCache = {}; // { aliasId: { contactEmail: contactData } }
  let suffixesCache = [];

  /**
   * Get the stored configuration
   */
  async function getConfig() {
    return await browser.storage.local.get({
      apiKey: "",
      apiBaseUrl: "https://app.simplelogin.io",
      mailboxId: null,
      enabled: true,
      hostname: null
    });
  }

  /**
   * Fetch alias suffixes from SimpleLogin
   */
  async function fetchSuffixes() {
    const config = await getConfig();
    if (!config.apiKey) {
      throw new Error("API key not configured");
    }

    const response = await fetch(`${config.apiBaseUrl}/api/v5/alias/options`, {
      method: "GET",
      headers: {
        "Authentication": config.apiKey,
        "Content-Type": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch alias options: ${response.statusText}`);
    }

    const data = await response.json();
    suffixesCache = data.suffixes || [];
    return suffixesCache;
  }

  /**
   * Get all aliases from SimpleLogin
   */
  async function getAliases() {
    const config = await getConfig();
    if (!config.apiKey) {
      throw new Error("API key not configured");
    }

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
        throw new Error(`Failed to fetch aliases: ${response.statusText}`);
      }

      const data = await response.json();
      const pageAliases = data.aliases || [];
      aliases = aliases.concat(pageAliases);

      if (pageAliases.length === 0 || pageAliases.length < 20) {
        break;
      }
      pageId++;
    }

    aliasesCache = aliases;
    return aliases;
  }

  /**
   * Get alias ID by email address
   * @param {string} email - The alias email address
   * @returns {number|null} - The alias ID or null if not found
   */
  async function getAliasId(email) {
    if (!email) return null;

    // Normalize email (lowercase, trim)
    const normalizedEmail = email.toLowerCase().trim();

    // Check cache first
    let cachedAlias = aliasesCache.find(a => a.email.toLowerCase() === normalizedEmail);
    if (cachedAlias) {
      return cachedAlias.id;
    }

    // Fetch aliases if cache is empty
    if (aliasesCache.length === 0) {
      await getAliases();
      cachedAlias = aliasesCache.find(a => a.email.toLowerCase() === normalizedEmail);
      if (cachedAlias) {
        return cachedAlias.id;
      }
    }

    // Check if the email matches a known suffix
    const suffixes = suffixesCache.length > 0 ? suffixesCache : await fetchSuffixes();
    const matchedSuffix = suffixes.find(s => normalizedEmail.endsWith(s.suffix));

    if (!matchedSuffix) {
      return null; // Not a SimpleLogin alias
    }

    // Try to create a new alias (custom alias)
    try {
      const newAlias = await createCustomAlias(normalizedEmail, matchedSuffix);
      if (newAlias) {
        aliasesCache.push(newAlias);
        return newAlias.id;
      }
    } catch (error) {
      console.warn("Failed to create custom alias:", error);
    }

    return null;
  }

  /**
   * Create a new custom alias
   * @param {string} email - The full alias email
   * @param {object} suffix - The suffix object with signed_suffix
   * @returns {object|null} - The created alias or null
   */
  async function createCustomAlias(email, suffix) {
    const config = await getConfig();
    if (!config.apiKey) {
      throw new Error("API key not configured");
    }

    const prefix = email.replace(suffix.suffix, "");

    const response = await fetch(`${config.apiBaseUrl}/api/v3/alias/custom/new`, {
      method: "POST",
      headers: {
        "Authentication": config.apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        alias_prefix: prefix,
        signed_suffix: suffix.signed_suffix,
        mailbox_ids: config.mailboxId ? [config.mailboxId] : null
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      // If alias already exists, clear cache and retry
      if (errorData.error && errorData.error.includes("already exists")) {
        aliasesCache = [];
        const aliasId = await getAliasId(email);
        return aliasesCache.find(a => a.id === aliasId);
      }
      throw new Error(`Failed to create alias: ${errorData.error || response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get contacts for an alias
   * @param {number} aliasId - The alias ID
   * @returns {object} - Map of contact email to contact data
   */
  async function getContacts(aliasId) {
    const config = await getConfig();
    if (!config.apiKey) {
      throw new Error("API key not configured");
    }

    // Check cache
    if (contactsCache[aliasId]) {
      return contactsCache[aliasId];
    }

    let pageId = 0;
    let contacts = [];

    while (true) {
      const response = await fetch(
        `${config.apiBaseUrl}/api/aliases/${aliasId}/contacts?page_id=${pageId}`,
        {
          method: "GET",
          headers: {
            "Authentication": config.apiKey,
            "Content-Type": "application/json"
          }
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch contacts: ${response.statusText}`);
      }

      const data = await response.json();
      const pageContacts = data.contacts || [];
      contacts = contacts.concat(pageContacts);

      if (pageContacts.length === 0 || pageContacts.length < 20) {
        break;
      }
      pageId++;
    }

    // Convert to map for easy lookup
    const contactsMap = {};
    for (const contact of contacts) {
      contactsMap[contact.contact] = contact;
    }

    contactsCache[aliasId] = contactsMap;
    return contactsMap;
  }

  /**
   * Create a new contact (get reverse alias)
   * @param {number} aliasId - The alias ID
   * @param {string} contactEmail - The contact email address
   * @returns {object|null} - The created contact with reverse_alias
   */
  async function createContact(aliasId, contactEmail) {
    const config = await getConfig();
    if (!config.apiKey) {
      throw new Error("API key not configured");
    }

    const response = await fetch(`${config.apiBaseUrl}/api/aliases/${aliasId}/contacts`, {
      method: "POST",
      headers: {
        "Authentication": config.apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contact: contactEmail
      })
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(`Failed to create contact: ${errorData.error || response.statusText}`);
    }

    const contact = await response.json();

    // Update cache
    if (!contactsCache[aliasId]) {
      contactsCache[aliasId] = {};
    }
    contactsCache[aliasId][contact.contact] = contact;

    return contact;
  }

  /**
   * Get or create a contact and return the reverse alias
   * @param {number} aliasId - The alias ID
   * @param {string} contactEmail - The contact email address
   * @returns {string|null} - The reverse alias email
   */
  async function getOrCreateContact(aliasId, contactEmail) {
    try {
      // First, try to get existing contacts
      const contacts = await getContacts(aliasId);

      // Normalize contact email for comparison
      const normalizedContact = contactEmail.toLowerCase().trim();

      // Check if contact already exists
      // The contact field in the response may include display name
      for (const [key, contact] of Object.entries(contacts)) {
        const contactEmailOnly = extractEmail(key);
        if (contactEmailOnly && contactEmailOnly.toLowerCase() === normalizedContact) {
          return contact.reverse_alias;
        }
      }

      // Create new contact
      const newContact = await createContact(aliasId, contactEmail);
      return newContact.reverse_alias;
    } catch (error) {
      console.error("Error getting/creating contact:", error);
      return null;
    }
  }

  /**
   * Extract email address from a string that may include display name
   * @param {string} str - The string to parse
   * @returns {string|null} - The email address or null
   */
  function extractEmail(str) {
    if (!str) return null;

    // Check if it's already a simple email
    if (str.includes("@") && !str.includes("<")) {
      return str.trim();
    }

    // Extract email from "Display Name <email@domain.com>" format
    const match = str.match(/<([^>]+)>/);
    if (match) {
      return match[1].trim();
    }

    return str.trim();
  }

  /**
   * Clear all caches
   */
  function clearCache() {
    aliasesCache = [];
    contactsCache = {};
    suffixesCache = [];
  }

  // Public API
  return {
    getConfig,
    getAliases,
    getAliasId,
    getContacts,
    createContact,
    getOrCreateContact,
    clearCache,
    extractEmail
  };
})();

// Export for use in other files
if (typeof module !== "undefined" && module.exports) {
  module.exports = SimpleLoginAPI;
}
