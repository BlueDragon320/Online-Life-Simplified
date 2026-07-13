/**
 * MemoryStorage - An in-memory replacement for localStorage to ensure
 * that no sensitive data is persisted in the browser storage.
 * Wiped instantly on page refresh or when leaving the page.
 */
const MemoryStorage = {
  _data: {},
  getItem(key) {
    return this._data[key] || null;
  },
  setItem(key, value) {
    this._data[key] = String(value);
  },
  removeItem(key) {
    delete this._data[key];
  },
  clear() {
    this._data = {};
  }
};

/**
 * Utils - Global utility functions for the Account Management App
 * Provides common helpers used across the application.
 */
const Utils = {

  /**
   * Validates an email address format using a standard regex.
   * @param {string} email - The email string to validate.
   * @returns {boolean} True if the email format is valid.
   */
  isValidEmail(email) {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  },

  /**
   * Generates a unique identifier string.
   * Combines timestamp and random alphanumeric characters.
   * @returns {string} A unique ID like 'id_1700000000000_a1b2c3d4e'.
   */
  generateId() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  },

  /**
   * Formats an ISO date string into a human-readable format.
   * @param {string} dateString - An ISO 8601 date string.
   * @returns {string} Formatted date like 'Jan 15, 2024'.
   */
  formatDate(dateString) {
    const date = new Date(dateString);
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    return date.toLocaleDateString('en-US', options);
  },

  /**
   * Escapes HTML special characters to prevent XSS when inserting into the DOM.
   * @param {string} str - The raw string to escape.
   * @returns {string} The escaped string safe for HTML insertion.
   */
  escapeHtml(str) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return String(str).replace(/[&<>"']/g, (char) => map[char]);
  },

  /**
   * Creates a debounced version of the given function.
   * The function will only execute after the specified wait period
   * has elapsed since the last invocation.
   * @param {Function} func - The function to debounce.
   * @param {number} [wait=300] - Delay in milliseconds.
   * @returns {Function} The debounced function.
   */
  debounce(func, wait = 300) {
    let timeout;
    return function (...args) {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  },

  /**
   * Copies the given text to the system clipboard.
   * Uses the modern Clipboard API with a fallback to the textarea selection trick.
   * @param {string} text - The text to copy.
   * @returns {Promise<boolean>} Resolves to true on success, false on failure.
   */
  async copyToClipboard(text) {
    try {
      // Modern Clipboard API
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      // Fallback: create a temporary textarea element
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        return true;
      } catch (fallbackErr) {
        console.error('Utils.copyToClipboard: Failed to copy text.', fallbackErr);
        return false;
      }
    }
  },

  /**
   * Creates a deep clone of the given object using JSON serialization.
   * Note: This does not preserve functions, undefined, Symbols, or circular references.
   * @param {*} obj - The object to clone.
   * @returns {*} A deep clone of the object.
   */
  deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  /**
   * Returns the current date and time as an ISO 8601 string.
   * @returns {string} Current date in ISO format.
   */
  getCurrentDate() {
    return new Date().toISOString();
  },

  /**
   * Masks a password string by replacing each character with a bullet character.
   * @param {string} password - The password to mask.
   * @returns {string} A string of '●' characters matching the password length.
   */
  maskPassword(password) {
    if (!password) return '';
    return '●'.repeat(password.length);
  },

  /**
   * Truncates a string to the specified maximum length, appending '...' if truncated.
   * @param {string} str - The string to truncate.
   * @param {number} [maxLength=30] - Maximum allowed length before truncation.
   * @returns {string} The original or truncated string.
   */
  truncate(str, maxLength = 30) {
    if (str.length <= maxLength) return str;
    return str.substring(0, maxLength) + '...';
  },

  /**
   * Returns a muted hex color associated with the given category.
   * @param {string} category - The account category name.
   * @returns {string} A hex color code.
   */
  getCategoryColor(category) {
    const colors = {
      'Personal':              '#3b82f6',
      'Professional':          '#6366f1',
      'Banking / Finance':     '#10b981',
      'Social Media':          '#f59e0b',
      'Shopping':              '#8b5cf6',
      'Entertainment':         '#ec4899',
      'Education':             '#14b8a6',
      'Timepass':              '#f97316',
      'Development / Tech':    '#64748b',
      'Government / Official': '#dc2626',
      'Health / Medical':      '#22c55e',
      'Travel':                '#0ea5e9'
    };
    return colors[category] || '#6b7280';
  },

  /**
   * Returns an emoji icon associated with the given category.
   * @param {string} category - The account category name.
   * @returns {string} An emoji character.
   */
  getCategoryIcon(category) {
    const icons = {
      'Personal':              '👤',
      'Professional':          '💼',
      'Banking / Finance':     '🏦',
      'Social Media':          '💬',
      'Shopping':              '🛒',
      'Entertainment':         '🎬',
      'Education':             '📚',
      'Timepass':              '🎮',
      'Development / Tech':    '💻',
      'Government / Official': '🏛️',
      'Health / Medical':      '🏥',
      'Travel':                '✈️'
    };
    return icons[category] || '📁';
  },

  /**
   * Returns the full list of default account categories.
   * @returns {string[]} Array of category name strings.
   */
  getDefaultCategories() {
    return [
      'Personal',
      'Professional',
      'Banking / Finance',
      'Social Media',
      'Shopping',
      'Entertainment',
      'Education',
      'Timepass',
      'Development / Tech',
      'Government / Official',
      'Health / Medical',
      'Travel'
    ];
  }
};
