/**
 * Theme - Global theme management for the Account Management App
 * Handles light/dark mode toggling with localStorage persistence.
 */
const Theme = {

  /** @type {string} The currently active theme ('light' or 'dark'). */
  currentTheme: 'light',

  /**
   * Initializes the theme system.
   * Loads the saved theme from localStorage (defaults to 'light'),
   * applies it to the document, and sets up the toggle button click listener.
   * Should be called once when the application starts.
   */
  init() {
    // Load saved theme preference, defaulting to 'dark'
    const savedTheme = MemoryStorage.getItem('theme') || 'dark';
    this.apply(savedTheme);

    // Bind click listener to all theme toggle buttons
    const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
    toggleBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.toggle();
      });
    });
  },

  /**
   * Toggles between light and dark themes.
   * Saves the new preference to MemoryStorage and shows a toast notification.
   */
  toggle() {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';

    // Persist the preference
    MemoryStorage.setItem('theme', newTheme);

    // Apply the new theme to the document
    this.apply(newTheme);

    // Notify the user via toast (if Toast system is available)
    if (typeof Toast !== 'undefined' && Toast.info) {
      const label = newTheme.charAt(0).toUpperCase() + newTheme.slice(1);
      Toast.info(label + ' mode activated');
    }
  },

  /**
   * Applies the given theme to the document.
   * Sets the `data-theme` attribute on the root element, updates the
   * toggle button icon, and stores the current theme.
   * @param {string} theme - The theme to apply ('light' or 'dark').
   */
  apply(theme) {
    // Set the data-theme attribute for CSS variable switching
    document.documentElement.setAttribute('data-theme', theme);

    // Update all toggle button icons
    const toggleBtns = document.querySelectorAll('.theme-toggle-btn');
    toggleBtns.forEach((btn) => {
      btn.innerHTML = theme === 'dark' ? '☀️' : '🌙';
    });

    // Track the current theme
    this.currentTheme = theme;
  },

  /**
   * Returns the currently active theme.
   * @returns {string} 'light' or 'dark'.
   */
  getCurrent() {
    return this.currentTheme;
  }
};
