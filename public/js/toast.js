/**
 * Toast - Global toast notification system for the Account Management App
 * Provides non-intrusive, auto-dismissing notifications with type-based styling.
 */
const Toast = {

  /** @type {HTMLElement|null} The container element that holds all active toasts. */
  container: null,

  /** @type {number} Maximum number of toasts visible at one time. */
  maxVisible: 3,

  /**
   * Initializes the toast system by creating the container element
   * and appending it to the document body.
   * Should be called once when the application starts.
   */
  init() {
    // Avoid creating duplicate containers
    if (this.container) return;

    this.container = document.createElement('div');
    this.container.className = 'toast-container';
    document.body.appendChild(this.container);
  },

  /**
   * Displays a toast notification.
   * @param {string} message - The message text to display.
   * @param {string} [type='info'] - The toast type: 'success', 'error', 'info', or 'warning'.
   * @param {number} [duration=3000] - Auto-dismiss delay in milliseconds.
   * @returns {HTMLElement} The created toast element.
   */
  show(message, type = 'info', duration = 3000) {
    // Ensure the container exists
    if (!this.container) this.init();

    // Map toast types to their corresponding icon characters
    const icons = {
      success: '✓',
      error:   '✕',
      info:    'ℹ',
      warning: '⚠'
    };

    // Create the toast element
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + type;

    // Build inner HTML: icon + message + close button
    toast.innerHTML =
      '<span class="toast-icon">' + (icons[type] || icons.info) + '</span>' +
      '<span class="toast-message">' + message + '</span>' +
      '<button class="toast-close" aria-label="Dismiss notification">&times;</button>';

    // Attach close button click handler
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      this.dismiss(toast);
    });

    // Append the toast to the container
    this.container.appendChild(toast);

    // Enforce maximum visible toasts — remove oldest if limit exceeded
    const toasts = this.container.querySelectorAll('.toast:not(.toast-dismiss)');
    if (toasts.length > this.maxVisible) {
      this.dismiss(toasts[0]);
    }

    // Set auto-dismiss timer
    const timer = setTimeout(() => {
      this.dismiss(toast);
    }, duration);

    // Store timer reference so it can be cleared if manually dismissed
    toast._dismissTimer = timer;

    return toast;
  },

  /**
   * Shows a success toast.
   * @param {string} message - The success message.
   */
  success(message) {
    return this.show(message, 'success');
  },

  /**
   * Shows an error toast.
   * @param {string} message - The error message.
   */
  error(message) {
    return this.show(message, 'error');
  },

  /**
   * Shows an info toast.
   * @param {string} message - The informational message.
   */
  info(message) {
    return this.show(message, 'info');
  },

  /**
   * Shows a warning toast.
   * @param {string} message - The warning message.
   */
  warning(message) {
    return this.show(message, 'warning');
  },

  /**
   * Dismisses a toast with an exit animation, then removes it from the DOM.
   * @param {HTMLElement} toastEl - The toast element to dismiss.
   */
  dismiss(toastEl) {
    // Guard against dismissing an already-dismissed or removed toast
    if (!toastEl || !toastEl.parentNode) return;

    // Clear the auto-dismiss timer if it's still pending
    if (toastEl._dismissTimer) {
      clearTimeout(toastEl._dismissTimer);
      toastEl._dismissTimer = null;
    }

    // Add dismiss class to trigger the CSS exit animation
    toastEl.classList.add('toast-dismiss');

    // Remove the element from the DOM after the animation completes (300ms)
    setTimeout(() => {
      if (toastEl.parentNode) {
        toastEl.parentNode.removeChild(toastEl);
      }
    }, 300);
  }
};
