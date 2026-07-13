// ============================================================================
// data.js — Data Management with Encryption
// ============================================================================

const Data = {

    /** @type {{ emails: Array }} The in-memory data store */
    store: { emails: [] },

    // ------------------------------------------------------------------------
    // Initialization & Persistence
    // ------------------------------------------------------------------------

    /**
     * Load encrypted data from MemoryStorage and decrypt it into this.store.
     * Falls back to an empty store on first run or decryption failure.
     */
    async init() {
        try {
            const encrypted = MemoryStorage.getItem('encrypted_data');
            if (encrypted) {
                const decrypted = await Auth.decrypt(encrypted);
                this.store = JSON.parse(decrypted);
            } else {
                this.store = { emails: [] };
            }
        } catch (err) {
            console.error('Data.init — failed to load data:', err);
            this.store = { emails: [] };
        }

        // Trigger UI refresh if the tree module is available
        if (typeof Tree !== 'undefined' && Tree.render) {
            Tree.render();
        }
    },

    /**
     * Encrypt the current store and persist it to MemoryStorage.
     */
    async save() {
        try {
            const json = JSON.stringify(this.store);
            const encrypted = await Auth.encrypt(json);
            MemoryStorage.setItem('encrypted_data', encrypted);
        } catch (err) {
            console.error('Data.save — failed to save data:', err);
        }
    },

    // ------------------------------------------------------------------------
    // Email CRUD
    // ------------------------------------------------------------------------

    /**
     * Add a new email entry.
     * @param {Object} emailData
     * @returns {Promise<Object>} The newly created email object
     */
    async addEmail(emailData) {
        try {
            if (!emailData.email || !Utils.isValidEmail(emailData.email)) {
                throw new Error('Invalid email address.');
            }

            // Duplicate check (case-insensitive)
            const duplicate = this.store.emails.some(
                (e) => e.email.toLowerCase() === emailData.email.toLowerCase()
            );
            if (duplicate) {
                throw new Error('An entry with this email address already exists.');
            }

            const newEmail = {
                id: Utils.generateId(),
                email: emailData.email,
                password: emailData.password,
                description: emailData.description || '',
                category: emailData.category || 'Personal',
                notes: emailData.notes || '',
                dateAdded: Utils.getCurrentDate(),
                accounts: []
            };

            this.store.emails.push(newEmail);
            await this.save();
            return newEmail;
        } catch (err) {
            console.error('Data.addEmail — error:', err);
            throw err;
        }
    },

    /**
     * Update an existing email entry.
     * @param {string} emailId
     * @param {Object} updatedData
     * @returns {Promise<Object>} The updated email object
     */
    async updateEmail(emailId, updatedData) {
        try {
            const email = this.store.emails.find((e) => e.id === emailId);
            if (!email) {
                throw new Error('Email not found.');
            }

            if (updatedData.email !== undefined) email.email = updatedData.email;
            if (updatedData.password !== undefined) email.password = updatedData.password;
            if (updatedData.description !== undefined) email.description = updatedData.description;
            if (updatedData.category !== undefined) email.category = updatedData.category;
            if (updatedData.notes !== undefined) email.notes = updatedData.notes;

            await this.save();
            return email;
        } catch (err) {
            console.error('Data.updateEmail — error:', err);
            throw err;
        }
    },

    /**
     * Delete an email entry by its id.
     * @param {string} emailId
     */
    async deleteEmail(emailId) {
        try {
            this.store.emails = this.store.emails.filter((e) => e.id !== emailId);
            await this.save();
        } catch (err) {
            console.error('Data.deleteEmail — error:', err);
            throw err;
        }
    },

    /**
     * Get a single email by id.
     * @param {string} emailId
     * @returns {Object|null}
     */
    getEmail(emailId) {
        return this.store.emails.find((e) => e.id === emailId) || null;
    },

    /**
     * Get all emails.
     * @returns {Array}
     */
    getAllEmails() {
        return this.store.emails;
    },

    // ------------------------------------------------------------------------
    // Account CRUD
    // ------------------------------------------------------------------------

    /**
     * Add an account to a specific email entry.
     * @param {string} emailId
     * @param {Object} accountData
     * @returns {Promise<Object>} The newly created account
     */
    async addAccount(emailId, accountData) {
        try {
            const email = this.store.emails.find((e) => e.id === emailId);
            if (!email) {
                throw new Error('Parent email not found.');
            }

            const newAccount = {
                id: Utils.generateId(),
                name: accountData.name,
                username: accountData.username || email.email,
                password: accountData.password,
                url: accountData.url || '',
                category: accountData.category || 'Personal',
                description: accountData.description || '',
                notes: accountData.notes || '',
                dateAdded: Utils.getCurrentDate()
            };

            email.accounts.push(newAccount);
            await this.save();
            return newAccount;
        } catch (err) {
            console.error('Data.addAccount — error:', err);
            throw err;
        }
    },

    /**
     * Update an account within a specific email entry.
     * @param {string} emailId
     * @param {string} accountId
     * @param {Object} updatedData
     * @returns {Promise<Object>} The updated account
     */
    async updateAccount(emailId, accountId, updatedData) {
        try {
            const email = this.store.emails.find((e) => e.id === emailId);
            if (!email) {
                throw new Error('Parent email not found.');
            }

            const account = email.accounts.find((a) => a.id === accountId);
            if (!account) {
                throw new Error('Account not found.');
            }

            if (updatedData.name !== undefined) account.name = updatedData.name;
            if (updatedData.username !== undefined) account.username = updatedData.username;
            if (updatedData.password !== undefined) account.password = updatedData.password;
            if (updatedData.url !== undefined) account.url = updatedData.url;
            if (updatedData.category !== undefined) account.category = updatedData.category;
            if (updatedData.description !== undefined) account.description = updatedData.description;
            if (updatedData.notes !== undefined) account.notes = updatedData.notes;

            await this.save();
            return account;
        } catch (err) {
            console.error('Data.updateAccount — error:', err);
            throw err;
        }
    },

    /**
     * Delete an account from a specific email entry.
     * @param {string} emailId
     * @param {string} accountId
     */
    async deleteAccount(emailId, accountId) {
        try {
            const email = this.store.emails.find((e) => e.id === emailId);
            if (!email) {
                throw new Error('Parent email not found.');
            }

            email.accounts = email.accounts.filter((a) => a.id !== accountId);
            await this.save();
        } catch (err) {
            console.error('Data.deleteAccount — error:', err);
            throw err;
        }
    },

    /**
     * Get a single account from a specific email.
     * @param {string} emailId
     * @param {string} accountId
     * @returns {Object|null}
     */
    getAccount(emailId, accountId) {
        const email = this.store.emails.find((e) => e.id === emailId);
        if (!email) return null;
        return email.accounts.find((a) => a.id === accountId) || null;
    },

    // ------------------------------------------------------------------------
    // Search & Filter
    // ------------------------------------------------------------------------

    /**
     * Search emails and accounts by query string (case-insensitive).
     * Returns emails that match — or whose child accounts match — preserving
     * the hierarchical structure.
     * @param {string} query
     * @returns {Array}
     */
    search(query) {
        if (!query || !query.trim()) {
            return this.store.emails;
        }

        const q = query.toLowerCase();

        return this.store.emails.reduce((results, email) => {
            const emailMatches =
                (email.email && email.email.toLowerCase().includes(q)) ||
                (email.description && email.description.toLowerCase().includes(q)) ||
                (email.category && email.category.toLowerCase().includes(q)) ||
                (email.notes && email.notes.toLowerCase().includes(q));

            const matchingAccounts = email.accounts.filter((a) =>
                (a.name && a.name.toLowerCase().includes(q)) ||
                (a.username && a.username.toLowerCase().includes(q)) ||
                (a.url && a.url.toLowerCase().includes(q)) ||
                (a.category && a.category.toLowerCase().includes(q)) ||
                (a.description && a.description.toLowerCase().includes(q)) ||
                (a.notes && a.notes.toLowerCase().includes(q))
            );

            if (emailMatches) {
                // Email itself matches — include it with all its accounts
                results.push({ ...email, accounts: [...email.accounts] });
            } else if (matchingAccounts.length > 0) {
                // Only some accounts match — include the email with those accounts
                results.push({ ...email, accounts: matchingAccounts });
            }

            return results;
        }, []);
    },

    /**
     * Filter emails (and their accounts) by category.
     * @param {string} category
     * @returns {Array}
     */
    filterByCategory(category) {
        if (!category || category === 'All') {
            return this.store.emails;
        }

        return this.store.emails.reduce((results, email) => {
            const emailMatches = email.category === category;
            const matchingAccounts = email.accounts.filter(
                (a) => a.category === category
            );

            if (emailMatches) {
                results.push({ ...email, accounts: [...email.accounts] });
            } else if (matchingAccounts.length > 0) {
                results.push({ ...email, accounts: matchingAccounts });
            }

            return results;
        }, []);
    },

    // ------------------------------------------------------------------------
    // Statistics
    // ------------------------------------------------------------------------

    /**
     * Compute summary statistics across the store.
     * @returns {{ totalEmails: number, totalAccounts: number, categoryCounts: Object }}
     */
    getStats() {
        const categoryCounts = {};
        let totalAccounts = 0;

        this.store.emails.forEach((email) => {
            // Count email category
            categoryCounts[email.category] =
                (categoryCounts[email.category] || 0) + 1;

            totalAccounts += email.accounts.length;

            // Count each account's category
            email.accounts.forEach((account) => {
                categoryCounts[account.category] =
                    (categoryCounts[account.category] || 0) + 1;
            });
        });

        return {
            totalEmails: this.store.emails.length,
            totalAccounts: totalAccounts,
            categoryCounts: categoryCounts
        };
    },

    // ------------------------------------------------------------------------
    // Import / Export
    // ------------------------------------------------------------------------

    /**
     * Get a deep clone of the store for safe export.
     * @returns {Object}
     */
    getExportData() {
        return Utils.deepClone(this.store);
    },

    /**
     * Import data into the store.
     * @param {Object} importedStore — The data to import ({ emails: [...] })
     * @param {'replace'|'merge'} mode — Import strategy
     */
    async importData(importedStore, mode = 'replace') {
        try {
            if (mode === 'replace') {
                this.store = importedStore;
                await this.save();
            } else if (mode === 'merge') {
                for (const importedEmail of importedStore.emails) {
                    const existing = this.store.emails.find(
                        (e) =>
                            e.email.toLowerCase() ===
                            importedEmail.email.toLowerCase()
                    );

                    if (!existing) {
                        // New email — add it directly
                        this.store.emails.push(importedEmail);
                    } else {
                        // Existing email — merge accounts by name
                        for (const importedAccount of importedEmail.accounts || []) {
                            const accountExists = existing.accounts.some(
                                (a) =>
                                    a.name.toLowerCase() ===
                                    importedAccount.name.toLowerCase()
                            );
                            if (!accountExists) {
                                existing.accounts.push(importedAccount);
                            }
                        }
                    }
                }
                await this.save();
            }
        } catch (err) {
            console.error('Data.importData — error:', err);
            throw err;
        }
    },

    /**
     * Validate the structure of imported data.
     * @param {*} data
     * @returns {{ valid: boolean, errors: string[] }}
     */
    validateImportStructure(data) {
        const errors = [];

        if (!data || typeof data !== 'object') {
            errors.push('Data must be a valid object.');
            return { valid: false, errors: errors };
        }

        if (!Array.isArray(data.emails)) {
            errors.push('Data must contain an "emails" array.');
            return { valid: false, errors: errors };
        }

        data.emails.forEach((email, idx) => {
            if (!email.email || typeof email.email !== 'string') {
                errors.push(
                    `Email at index ${idx} is missing a valid "email" (string).`
                );
            }
            if (email.password !== undefined && typeof email.password !== 'string') {
                errors.push(
                    `Email at index ${idx} password must be a string.`
                );
            }

            if (email.accounts && Array.isArray(email.accounts)) {
                email.accounts.forEach((account, aIdx) => {
                    if (!account.name || typeof account.name !== 'string') {
                        errors.push(
                            `Account at index ${aIdx} of email ${idx} is missing a valid "name" (string).`
                        );
                    }
                    if (
                        account.password !== undefined &&
                        typeof account.password !== 'string'
                    ) {
                        errors.push(
                            `Account at index ${aIdx} of email ${idx} password must be a string.`
                        );
                    }
                });
            }
        });

        return {
            valid: errors.length === 0,
            errors: errors
        };
    },

    // ------------------------------------------------------------------------
    // Reset
    // ------------------------------------------------------------------------

    /**
     * Clear all data from the store and persist the empty state.
     */
    async clearAll() {
        try {
            this.store = { emails: [] };
            await this.save();
        } catch (err) {
            console.error('Data.clearAll — error:', err);
            throw err;
        }
    }
};
