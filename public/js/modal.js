// ============================================================================
// modal.js — Modal & Form Handling
// ============================================================================

const Modal = {

    /** @type {HTMLElement|null} Reference to #modalOverlay */
    overlay: null,

    /** @type {string|null} Current mode: 'addEmail', 'editEmail', 'addAccount', 'editAccount' */
    currentMode: null,

    /** @type {string|null} Email ID for editing/adding accounts */
    currentEmailId: null,

    /** @type {string|null} Account ID for editing accounts */
    currentAccountId: null,

    // ------------------------------------------------------------------------
    // Initialization
    // ------------------------------------------------------------------------

    /**
     * Initialize the modal module.
     * Gets reference to the overlay and sets up close handlers.
     */
    init() {
        this.overlay = document.getElementById('modalOverlay');

        if (!this.overlay) {
            console.error('Modal.init — #modalOverlay not found.');
            return;
        }

        // Close on overlay background click (not on modal content itself)
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) {
                this.hide();
            }
        });

        // Close on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.overlay.classList.contains('active')) {
                this.hide();
            }
        });

        // Close button inside modal
        const closeBtn = this.overlay.querySelector('.modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', () => {
                this.hide();
            });
        }
    },

    // ------------------------------------------------------------------------
    // Show / Hide
    // ------------------------------------------------------------------------

    /**
     * Display the modal with the given title, body HTML, and save callback.
     * @param {string} title   - Modal title text
     * @param {string} bodyHtml - HTML string for the modal body
     * @param {Function} onSave - Callback invoked when Save button is clicked
     */
    show(title, bodyHtml, onSave) {
        if (!this.overlay) return;

        // Set title
        const titleEl = this.overlay.querySelector('.modal-title');
        if (titleEl) titleEl.textContent = title;

        // Set body
        const bodyEl = this.overlay.querySelector('.modal-body');
        if (bodyEl) bodyEl.innerHTML = bodyHtml;

        // Wire up save button
        const saveBtn = document.getElementById('modalSaveBtn');
        if (saveBtn) {
            saveBtn.onclick = () => {
                if (typeof onSave === 'function') onSave();
            };
        }

        // Show the overlay
        this.overlay.classList.add('active');

        // Focus first input after a short delay to allow DOM render
        setTimeout(() => {
            const firstInput = this.overlay.querySelector(
                'input:not([type="hidden"]), select, textarea'
            );
            if (firstInput) firstInput.focus();
        }, 50);

        // Set up password toggle buttons
        this.setupPasswordToggles();
    },

    /**
     * Hide the modal and clear state.
     */
    hide() {
        if (this.overlay) {
            this.overlay.classList.remove('active');
        }

        this.currentMode = null;
        this.currentEmailId = null;
        this.currentAccountId = null;
    },

    // ------------------------------------------------------------------------
    // Email Forms
    // ------------------------------------------------------------------------

    /**
     * Open the "Add Email" form.
     */
    showAddEmail() {
        this.currentMode = 'addEmail';

        const html = `
            <div class="form-group">
                <label class="form-label" for="formEmail">Email Address *</label>
                <input class="form-input" type="email" id="formEmail" required
                       placeholder="example@email.com" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formPassword">Password</label>
                <div class="password-input-wrapper">
                    <input class="form-input" type="password" id="formPassword"
                           placeholder="Enter password (optional)" />
                    <button type="button" class="password-toggle" aria-label="Toggle password visibility">👁️</button>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="formDescription">Description</label>
                <input class="form-input" type="text" id="formDescription"
                       placeholder="e.g. Main work email" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formCategory">Category</label>
                <select class="form-input" id="formCategory" onchange="Modal.handleCategoryChange(this)">
                    ${this.buildCategoryOptions('Personal')}
                </select>
                <input class="form-input mt-1 hidden custom-category-input" type="text" id="formCategoryCustom" placeholder="Enter custom category name" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formNotes">Notes</label>
                <textarea class="form-input" id="formNotes" rows="3"
                          placeholder="Any additional notes..."></textarea>
            </div>
        `;

        this.show('Add Email', html, () => this.saveEmail());
    },

    /**
     * Open the "Edit Email" form pre-filled with existing data.
     * @param {string} emailId - ID of the email to edit
     */
    showEditEmail(emailId) {
        this.currentMode = 'editEmail';
        this.currentEmailId = emailId;

        const email = Data.getEmail(emailId);
        if (!email) {
            Toast.error('Email not found.');
            return;
        }

        const html = `
            <div class="form-group">
                <label class="form-label" for="formEmail">Email Address *</label>
                <input class="form-input" type="email" id="formEmail" required
                       value="${Utils.escapeHtml(email.email)}" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formPassword">Password</label>
                <div class="password-input-wrapper">
                    <input class="form-input" type="password" id="formPassword"
                           value="${Utils.escapeHtml(email.password || '')}" />
                    <button type="button" class="password-toggle" aria-label="Toggle password visibility">👁️</button>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="formDescription">Description</label>
                <input class="form-input" type="text" id="formDescription"
                       value="${Utils.escapeHtml(email.description || '')}" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formCategory">Category</label>
                <select class="form-input" id="formCategory" onchange="Modal.handleCategoryChange(this)">
                    ${this.buildCategoryOptions(email.category || 'Personal')}
                </select>
                <input class="form-input mt-1 hidden custom-category-input" type="text" id="formCategoryCustom" placeholder="Enter custom category name" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formNotes">Notes</label>
                <textarea class="form-input" id="formNotes" rows="3">${Utils.escapeHtml(email.notes || '')}</textarea>
            </div>
        `;

        this.show('Edit Email', html, () => this.saveEmail());
    },

    // ------------------------------------------------------------------------
    // Account Forms
    // ------------------------------------------------------------------------

    /**
     * Open the "Add Linked Account" form.
     * @param {string} emailId - ID of the parent email
     */
    showAddAccount(emailId) {
        this.currentMode = 'addAccount';
        this.currentEmailId = emailId;

        const html = `
            <div class="form-group">
                <label class="form-label" for="formAccountName">Service / Account Name *</label>
                <input class="form-input" type="text" id="formAccountName" required
                       placeholder="e.g. Netflix, GitHub, Instagram" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formUsername">Username</label>
                <input class="form-input" type="text" id="formUsername"
                       placeholder="Same as email if left blank" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountPassword">Password</label>
                <div class="password-input-wrapper">
                    <input class="form-input" type="password" id="formAccountPassword"
                           placeholder="Enter password (optional)" />
                    <button type="button" class="password-toggle" aria-label="Toggle password visibility">👁️</button>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="formUrl">Website URL</label>
                <input class="form-input" type="url" id="formUrl"
                       placeholder="https://" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountCategory">Category</label>
                <select class="form-input" id="formAccountCategory" onchange="Modal.handleCategoryChange(this)">
                    ${this.buildCategoryOptions('Personal')}
                </select>
                <input class="form-input mt-1 hidden custom-category-input" type="text" id="formAccountCategoryCustom" placeholder="Enter custom category name" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountDescription">Description</label>
                <input class="form-input" type="text" id="formAccountDescription"
                       placeholder="Brief description" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountNotes">Notes</label>
                <textarea class="form-input" id="formAccountNotes" rows="3"
                          placeholder="Any additional notes..."></textarea>
            </div>
        `;

        this.show('Add Linked Account', html, () => this.saveAccount());
    },

    /**
     * Open the "Edit Account" form pre-filled with existing data.
     * @param {string} emailId   - ID of the parent email
     * @param {string} accountId - ID of the account to edit
     */
    showEditAccount(emailId, accountId) {
        this.currentMode = 'editAccount';
        this.currentEmailId = emailId;
        this.currentAccountId = accountId;

        const account = Data.getAccount(emailId, accountId);
        if (!account) {
            Toast.error('Account not found.');
            return;
        }

        const html = `
            <div class="form-group">
                <label class="form-label" for="formAccountName">Service / Account Name *</label>
                <input class="form-input" type="text" id="formAccountName" required
                       value="${Utils.escapeHtml(account.name)}" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formUsername">Username</label>
                <input class="form-input" type="text" id="formUsername"
                       value="${Utils.escapeHtml(account.username || '')}"
                       placeholder="Same as email if left blank" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountPassword">Password</label>
                <div class="password-input-wrapper">
                    <input class="form-input" type="password" id="formAccountPassword"
                           value="${Utils.escapeHtml(account.password || '')}" />
                    <button type="button" class="password-toggle" aria-label="Toggle password visibility">👁️</button>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="formUrl">Website URL</label>
                <input class="form-input" type="url" id="formUrl"
                       value="${Utils.escapeHtml(account.url || '')}"
                       placeholder="https://" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountCategory">Category</label>
                <select class="form-input" id="formAccountCategory" onchange="Modal.handleCategoryChange(this)">
                    ${this.buildCategoryOptions(account.category || 'Personal')}
                </select>
                <input class="form-input mt-1 hidden custom-category-input" type="text" id="formAccountCategoryCustom" placeholder="Enter custom category name" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountDescription">Description</label>
                <input class="form-input" type="text" id="formAccountDescription"
                       value="${Utils.escapeHtml(account.description || '')}" />
            </div>
            <div class="form-group">
                <label class="form-label" for="formAccountNotes">Notes</label>
                <textarea class="form-input" id="formAccountNotes" rows="3">${Utils.escapeHtml(account.notes || '')}</textarea>
            </div>
        `;

        this.show('Edit Account', html, () => this.saveAccount());
    },

    // ------------------------------------------------------------------------
    // Save Handlers
    // ------------------------------------------------------------------------

    /**
     * Gather email form values, validate, and save (add or update).
     */
    async saveEmail() {
        try {
            const email       = (document.getElementById('formEmail')?.value || '').trim();
            const password    = (document.getElementById('formPassword')?.value || '');
            const description = (document.getElementById('formDescription')?.value || '').trim();
            let category      = (document.getElementById('formCategory')?.value || 'Personal');
            const notes       = (document.getElementById('formNotes')?.value || '').trim();

            if (category === 'Custom') {
                const customVal = (document.getElementById('formCategoryCustom')?.value || '').trim();
                category = customVal || 'Personal';
            }

            // Validation
            if (!email) {
                Toast.error('Email address is required.');
                return;
            }
            if (!Utils.isValidEmail(email)) {
                Toast.error('Please enter a valid email address.');
                return;
            }

            const emailData = {
                email: email,
                password: password,
                description: description,
                category: category,
                notes: notes
            };

            if (this.currentMode === 'addEmail') {
                await Data.addEmail(emailData);
                Toast.success('Email added successfully!');
            } else if (this.currentMode === 'editEmail') {
                await Data.updateEmail(this.currentEmailId, emailData);
                Toast.success('Email updated successfully!');
            }

            // Refresh tree and close modal
            if (typeof Tree !== 'undefined' && Tree.render) {
                Tree.render();
            }
            this.hide();

        } catch (err) {
            Toast.error(err.message || 'Failed to save email.');
            console.error('Modal.saveEmail — error:', err);
        }
    },

    /**
     * Gather account form values, validate, and save (add or update).
     */
    async saveAccount() {
        try {
            const name        = (document.getElementById('formAccountName')?.value || '').trim();
            const username    = (document.getElementById('formUsername')?.value || '').trim();
            const password    = (document.getElementById('formAccountPassword')?.value || '');
            const url         = (document.getElementById('formUrl')?.value || '').trim();
            let category      = (document.getElementById('formAccountCategory')?.value || 'Personal');
            const description = (document.getElementById('formAccountDescription')?.value || '').trim();
            const notes       = (document.getElementById('formAccountNotes')?.value || '').trim();

            if (category === 'Custom') {
                const customVal = (document.getElementById('formAccountCategoryCustom')?.value || '').trim();
                category = customVal || 'Personal';
            }

            // Validation
            if (!name) {
                Toast.error('Account name is required.');
                return;
            }

            const accountData = {
                name: name,
                username: username,
                password: password,
                url: url,
                category: category,
                description: description,
                notes: notes
            };

            if (this.currentMode === 'addAccount') {
                await Data.addAccount(this.currentEmailId, accountData);
                Toast.success('Account added successfully!');
            } else if (this.currentMode === 'editAccount') {
                await Data.updateAccount(this.currentEmailId, this.currentAccountId, accountData);
                Toast.success('Account updated successfully!');
            }

            // Refresh tree and close modal
            if (typeof Tree !== 'undefined' && Tree.render) {
                Tree.render();
            }
            this.hide();

        } catch (err) {
            Toast.error(err.message || 'Failed to save account.');
            console.error('Modal.saveAccount — error:', err);
        }
    },

    // ------------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------------

    /**
     * Handle category select value changes. Displays the custom text input
     * field if "Custom" option is selected.
     * @param {HTMLSelectElement} selectEl
     */
    handleCategoryChange(selectEl) {
        const parent = selectEl.closest('.form-group');
        if (!parent) return;
        const customInput = parent.querySelector('.custom-category-input');
        if (!customInput) return;

        if (selectEl.value === 'Custom') {
            customInput.classList.remove('hidden');
            customInput.focus();
        } else {
            customInput.classList.add('hidden');
        }
    },

    /**
     * Build HTML <option> elements for default categories and custom active ones.
     * @param {string} [selectedCategory='Personal'] - The category to mark as selected
     * @returns {string} HTML string of <option> elements
     */
    buildCategoryOptions(selectedCategory = 'Personal') {
        const categories = [...Utils.getDefaultCategories()];

        // Collect any custom categories in use to keep them listable
        if (typeof Data !== 'undefined' && Data.getAllEmails) {
            const emails = Data.getAllEmails();
            emails.forEach((email) => {
                if (email.category && !categories.includes(email.category)) {
                    categories.push(email.category);
                }
                if (email.accounts) {
                    email.accounts.forEach((account) => {
                        if (account.category && !categories.includes(account.category)) {
                            categories.push(account.category);
                        }
                    });
                }
            });
        }

        // Ensure the selected category itself is in the list
        if (selectedCategory && !categories.includes(selectedCategory) && selectedCategory !== 'Custom') {
            categories.push(selectedCategory);
        }

        let html = categories.map((cat) => {
            const icon = Utils.getCategoryIcon(cat);
            const selected = cat === selectedCategory ? ' selected' : '';
            return `<option value="${Utils.escapeHtml(cat)}"${selected}>${icon} ${Utils.escapeHtml(cat)}</option>`;
        }).join('\n');

        // Add the custom trigger option
        html += `\n<option value="Custom">➕ Custom / New Category...</option>`;
        return html;
    },

    /**
     * Set up password visibility toggle buttons within the current modal.
     * Toggles input type between 'password' and 'text'.
     */
    setupPasswordToggles() {
        if (!this.overlay) return;

        const toggleBtns = this.overlay.querySelectorAll('.password-toggle');
        toggleBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const wrapper = btn.closest('.password-input-wrapper');
                if (!wrapper) return;

                const input = wrapper.querySelector('input');
                if (!input) return;

                if (input.type === 'password') {
                    input.type = 'text';
                    btn.textContent = '👁️‍🗨️';
                    btn.setAttribute('aria-label', 'Hide password');
                } else {
                    input.type = 'password';
                    btn.textContent = '👁️';
                    btn.setAttribute('aria-label', 'Show password');
                }
            });
        });
    }
};
