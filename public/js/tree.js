// ============================================================================
// tree.js — Tree View Rendering Module
// ============================================================================

const Tree = {

  /** @type {Set<string>} Tracks which email IDs are currently expanded */
  expandedNodes: new Set(),

  /** @type {HTMLElement|null} Reference to the #treeContainer DOM element */
  container: null,

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  /**
   * Initialize the tree view. Gets the container reference and renders
   * the initial state of the tree.
   */
  init() {
    this.container = document.getElementById('treeContainer');
    this.render();
  },

  // --------------------------------------------------------------------------
  // Main Render
  // --------------------------------------------------------------------------

  /**
   * Main render method. Clears the container and rebuilds the full tree.
   * @param {Array|null} emails - Optional filtered list of emails to render.
   *                              If null, renders all emails from the data store.
   */
  render(emails = null) {
    if (!this.container) return;

    // Shallow copy so we don't mutate the store
    const data = [...(emails !== null ? emails : Data.getAllEmails())];

    // Apply sort order
    const sortEl = document.getElementById('sortOrder');
    const sortOrder = sortEl ? sortEl.value : 'dateDesc';

    data.sort((a, b) => {
      if (sortOrder === 'nameAsc') {
        return (a.email || '').localeCompare(b.email || '');
      } else if (sortOrder === 'nameDesc') {
        return (b.email || '').localeCompare(a.email || '');
      } else if (sortOrder === 'dateAsc') {
        return new Date(a.dateAdded || 0) - new Date(b.dateAdded || 0);
      } else { // dateDesc
        return new Date(b.dateAdded || 0) - new Date(a.dateAdded || 0);
      }
    });

    // Clear existing content
    this.container.innerHTML = '';

    // Empty state
    if (!data || data.length === 0) {
      this.container.innerHTML = this.renderEmptyState();
      this.updateStats();
      return;
    }

    // Render each email node
    let html = '';
    data.forEach((email) => {
      html += this.renderEmailNode(email);
    });
    this.container.innerHTML = html;

    // Update dashboard statistics
    this.updateStats();
  },

  // --------------------------------------------------------------------------
  // Email Node Rendering
  // --------------------------------------------------------------------------

  /**
   * Creates and returns the HTML string for a single email node,
   * including its header, action buttons, and child accounts container.
   * @param {Object} email - The email data object.
   * @returns {string} HTML string for the email node.
   */
  renderEmailNode(email) {
    const isExpanded = this.expandedNodes.has(email.id);
    const expandedClass = isExpanded ? ' expanded' : '';
    const accountCount = email.accounts ? email.accounts.length : 0;
    const color = Utils.getCategoryColor(email.category);
    const icon = Utils.getCategoryIcon(email.category);
    const escapedEmail = Utils.escapeHtml(email.email);
    const escapedDesc = email.description
      ? Utils.escapeHtml(email.description)
      : 'No description';
    const formattedDate = Utils.formatDate(email.dateAdded);
    const escapedId = Utils.escapeHtml(email.id);

    // Build child accounts HTML
    let accountsHtml = '';
    if (email.accounts && email.accounts.length > 0) {
      email.accounts.forEach((account) => {
        accountsHtml += this.renderAccountItem(email.id, account);
      });
    }

    return `<div class="email-node" data-email-id="${escapedId}">
      <div class="email-header${expandedClass}" onclick="Tree.toggleNode('${escapedId}')">
        <div class="email-header-left">
          <span class="arrow">▶</span>
          <div class="email-info">
            <div class="email-address-row">
              <span class="email-address">${escapedEmail}</span>
              <span class="account-count">${accountCount} account${accountCount !== 1 ? 's' : ''}</span>
              <span class="category-badge" style="background: ${color}20; color: ${color}">${icon} ${Utils.escapeHtml(email.category)}</span>
            </div>
            <div class="email-meta">
              <span class="email-description">${escapedDesc}</span>
              <span class="text-muted"> · Added ${formattedDate}</span>
            </div>
          </div>
        </div>
        <div class="email-actions" onclick="event.stopPropagation()">
          <button class="btn btn-icon" title="Copy email" onclick="Tree.copyEmail('${escapedId}')">📋</button>
          <button class="btn btn-icon" title="Copy password" onclick="Tree.copyPassword('${escapedId}', null)">🔑</button>
          <button class="btn btn-icon" title="Add account" onclick="Modal.showAddAccount('${escapedId}')">➕</button>
          <button class="btn btn-icon" title="Edit" onclick="Modal.showEditEmail('${escapedId}')">✏️</button>
          <button class="btn btn-icon" title="Delete" onclick="Tree.confirmDeleteEmail('${escapedId}')">🗑️</button>
        </div>
      </div>
      <div class="accounts-container${expandedClass}">
        ${accountsHtml}
        <div class="add-account-btn-container">
          <button class="btn btn-secondary btn-sm add-account-btn" onclick="Modal.showAddAccount('${escapedId}')">
            + Add Linked Account
          </button>
        </div>
      </div>
    </div>`;
  },

  // --------------------------------------------------------------------------
  // Account Item Rendering
  // --------------------------------------------------------------------------

  /**
   * Returns the HTML string for a single linked account item within an email node.
   * @param {string} emailId  - The parent email's ID.
   * @param {Object} account  - The account data object.
   * @returns {string} HTML string for the account item.
   */
  renderAccountItem(emailId, account) {
    const color = Utils.getCategoryColor(account.category);
    const icon = Utils.getCategoryIcon(account.category);
    const escapedEmailId = Utils.escapeHtml(emailId);
    const escapedAccountId = Utils.escapeHtml(account.id);
    const escapedName = Utils.escapeHtml(account.name);
    const escapedUsername = Utils.escapeHtml(account.username || '');
    const escapedPassword = Utils.escapeHtml(account.password || '');
    const maskedPassword = Utils.maskPassword(account.password || '');
    const escapedCategory = Utils.escapeHtml(account.category);

    // Optional URL
    let urlHtml = '';
    if (account.url) {
      const escapedUrl = Utils.escapeHtml(account.url);
      const truncatedUrl = Utils.escapeHtml(Utils.truncate(account.url, 30));
      urlHtml = `<span class="account-detail">🔗 <a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${truncatedUrl}</a></span>`;
    }

    // Optional description
    let descHtml = '';
    if (account.description) {
      descHtml = `<span class="account-detail">${Utils.escapeHtml(account.description)}</span>`;
    }

    return `<div class="account-item" data-account-id="${escapedAccountId}">
      <div class="account-info">
        <div class="account-name-row">
          <span class="account-name">${icon} ${escapedName}</span>
          <span class="category-badge" style="background: ${color}20; color: ${color}">${escapedCategory}</span>
        </div>
        <div class="account-details">
          <span class="account-detail">👤 ${escapedUsername}</span>
          <span class="account-detail">🔒 <span class="password-display masked" data-password="${escapedPassword}">${maskedPassword}</span></span>
          ${urlHtml}
          ${descHtml}
        </div>
      </div>
      <div class="account-actions">
        <button class="btn btn-icon btn-sm" title="Show/Hide password" onclick="Tree.togglePassword(this)">👁️</button>
        <button class="btn btn-icon btn-sm" title="Copy password" onclick="Tree.copyPassword('${escapedEmailId}', '${escapedAccountId}')">🔑</button>
        <button class="btn btn-icon btn-sm" title="Edit" onclick="Modal.showEditAccount('${escapedEmailId}', '${escapedAccountId}')">✏️</button>
        <button class="btn btn-icon btn-sm" title="Delete" onclick="Tree.confirmDeleteAccount('${escapedEmailId}', '${escapedAccountId}')">🗑️</button>
      </div>
    </div>`;
  },

  // --------------------------------------------------------------------------
  // Expand / Collapse
  // --------------------------------------------------------------------------

  /**
   * Toggle expand/collapse for a single email node.
   * @param {string} emailId - The email ID to toggle.
   */
  toggleNode(emailId) {
    const node = document.querySelector(`.email-node[data-email-id="${emailId}"]`);
    if (!node) return;

    const header = node.querySelector('.email-header');
    const accountsContainer = node.querySelector('.accounts-container');

    if (this.expandedNodes.has(emailId)) {
      this.expandedNodes.delete(emailId);
      if (header) header.classList.remove('expanded');
      if (accountsContainer) accountsContainer.classList.remove('expanded');
    } else {
      this.expandedNodes.add(emailId);
      if (header) header.classList.add('expanded');
      if (accountsContainer) accountsContainer.classList.add('expanded');
    }
  },

  /**
   * Expand all email nodes in the tree.
   */
  expandAll() {
    const emails = Data.getAllEmails();
    emails.forEach((email) => {
      this.expandedNodes.add(email.id);
    });
    this.render();
  },

  /**
   * Collapse all email nodes in the tree.
   */
  collapseAll() {
    this.expandedNodes.clear();
    this.render();
  },

  // --------------------------------------------------------------------------
  // Password Toggle
  // --------------------------------------------------------------------------

  /**
   * Toggle the visibility of a password field.
   * Finds the sibling .password-display span and switches between
   * masked and plain-text views.
   * @param {HTMLElement} buttonEl - The toggle button that was clicked.
   */
  togglePassword(buttonEl) {
    // Navigate to the sibling account-info to find the password display
    const accountItem = buttonEl.closest('.account-item');
    if (!accountItem) return;

    const passwordSpan = accountItem.querySelector('.password-display');
    if (!passwordSpan) return;

    const realPassword = passwordSpan.getAttribute('data-password');

    if (passwordSpan.classList.contains('masked')) {
      // Show real password
      passwordSpan.textContent = realPassword;
      passwordSpan.classList.remove('masked');
    } else {
      // Mask it again
      passwordSpan.textContent = Utils.maskPassword(realPassword);
      passwordSpan.classList.add('masked');
    }
  },

  // --------------------------------------------------------------------------
  // Clipboard Actions
  // --------------------------------------------------------------------------

  /**
   * Copy an email address to the clipboard.
   * @param {string} emailId - The email ID whose address to copy.
   */
  async copyEmail(emailId) {
    const email = Data.getEmail(emailId);
    if (!email) {
      Toast.error('Email not found.');
      return;
    }

    const success = await Utils.copyToClipboard(email.email);
    if (success) {
      Toast.success('Email address copied to clipboard.');
      // Auto-clear clipboard after 30 seconds
      setTimeout(() => {
        Utils.copyToClipboard('').catch(() => {});
      }, 30000);
    } else {
      Toast.error('Failed to copy email address.');
    }
  },

  /**
   * Copy a password to the clipboard.
   * @param {string} emailId   - The parent email ID.
   * @param {string|null} accountId - The account ID, or null to copy the email password.
   */
  async copyPassword(emailId, accountId) {
    let password = '';

    if (accountId === null || accountId === 'null') {
      // Copy the email's own password
      const email = Data.getEmail(emailId);
      if (!email) {
        Toast.error('Email not found.');
        return;
      }
      password = email.password;
    } else {
      // Copy the linked account's password
      const account = Data.getAccount(emailId, accountId);
      if (!account) {
        Toast.error('Account not found.');
        return;
      }
      password = account.password;
    }

    const success = await Utils.copyToClipboard(password);
    if (success) {
      Toast.success('Password copied to clipboard.');
      // Auto-clear clipboard after 30 seconds
      setTimeout(() => {
        Utils.copyToClipboard('').catch(() => {});
      }, 30000);
    } else {
      Toast.error('Failed to copy password.');
    }
  },

  // --------------------------------------------------------------------------
  // Delete Confirmations
  // --------------------------------------------------------------------------

  /**
   * Show a confirmation dialog before deleting an email and all its accounts.
   * @param {string} emailId - The email ID to delete.
   */
  async confirmDeleteEmail(emailId) {
    const email = Data.getEmail(emailId);
    if (!email) {
      Toast.error('Email not found.');
      return;
    }

    const accountCount = email.accounts ? email.accounts.length : 0;
    const message = `Delete this email and all ${accountCount} linked account${accountCount !== 1 ? 's' : ''}? This cannot be undone.`;

    // Use App.confirm if available, otherwise fall back to native confirm
    let confirmed = false;
    if (typeof App !== 'undefined' && App.confirm) {
      confirmed = await App.confirm(message, 'Delete', 'Cancel', true);
    } else {
      confirmed = confirm(message);
    }

    if (confirmed === true) {
      await Data.deleteEmail(emailId);
      this.expandedNodes.delete(emailId);
      this.render();
      Toast.success('Email and linked accounts deleted.');
    }
  },

  /**
   * Show a confirmation dialog before deleting a linked account.
   * @param {string} emailId   - The parent email ID.
   * @param {string} accountId - The account ID to delete.
   */
  async confirmDeleteAccount(emailId, accountId) {
    const message = 'Delete this linked account? This cannot be undone.';

    // Use App.confirm if available, otherwise fall back to native confirm
    let confirmed = false;
    if (typeof App !== 'undefined' && App.confirm) {
      confirmed = await App.confirm(message, 'Delete', 'Cancel', true);
    } else {
      confirmed = confirm(message);
    }

    if (confirmed === true) {
      await Data.deleteAccount(emailId, accountId);
      this.render();
      Toast.success('Linked account deleted.');
    }
  },

  // --------------------------------------------------------------------------
  // Dashboard Stats
  // --------------------------------------------------------------------------

  /**
   * Update the dashboard stat counters from the data store.
   * Targets #statTotalEmails, #statTotalAccounts, and #statTotalCategories.
   */
  updateStats() {
    const stats = Data.getStats();

    const emailsEl = document.getElementById('statTotalEmails');
    const accountsEl = document.getElementById('statTotalAccounts');
    const categoriesEl = document.getElementById('statTotalCategories');

    if (emailsEl) emailsEl.innerHTML = stats.totalEmails;
    if (accountsEl) accountsEl.innerHTML = stats.totalAccounts;
    if (categoriesEl) categoriesEl.innerHTML = Object.keys(stats.categoryCounts).length;
  },

  // --------------------------------------------------------------------------
  // Empty State
  // --------------------------------------------------------------------------

  /**
   * Returns the HTML string for the empty state message shown when no emails exist.
   * @returns {string} HTML string for the empty state.
   */
  renderEmptyState() {
    return `<div class="empty-state">
      <div class="empty-icon">📧</div>
      <h3 class="empty-title">No emails added yet</h3>
      <p class="empty-subtitle">Click "Add Email" to start organizing your accounts</p>
      <button class="btn btn-primary" onclick="Modal.showAddEmail()">+ Add Your First Email</button>
    </div>`;
  }
};
