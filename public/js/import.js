// ============================================================================
// import.js — Import Module (JSON)
// ============================================================================

const Import = {

    /** @type {HTMLInputElement|null} Hidden file input for JSON import */
    fileInput: null,

    // ------------------------------------------------------------------------
    // Initialization
    // ------------------------------------------------------------------------

    /**
     * Initialize the import module.
     * Creates a hidden file input, wires up the import button and drag-drop zone.
     */
    init() {
        // Create hidden file input
        this.fileInput = document.createElement('input');
        this.fileInput.type = 'file';
        this.fileInput.accept = '.json';
        this.fileInput.style.display = 'none';
        document.body.appendChild(this.fileInput);

        // Handle file selection
        this.fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                this.handleFile(file);
            }
            // Reset the input so the same file can be re-selected
            this.fileInput.value = '';
        });

        // Wire up import button
        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.addEventListener('click', () => this.triggerFileSelect());
        }

        // Set up drag-and-drop if the drop zone exists
        this.setupDragDrop();
    },

    // ------------------------------------------------------------------------
    // File Selection
    // ------------------------------------------------------------------------

    /**
     * Programmatically click the hidden file input to open the file picker.
     */
    triggerFileSelect() {
        if (this.fileInput) {
            this.fileInput.click();
        }
    },

    // ------------------------------------------------------------------------
    // File Processing
    // ------------------------------------------------------------------------

    /**
     * Process an imported file: validate, parse, and show preview.
     * @param {File} file - The file selected by the user
     */
    async handleFile(file) {
        try {
            // Validate file extension
            if (!file.name.toLowerCase().endsWith('.json')) {
                Toast.error('Invalid file type. Please select a .json file.');
                return;
            }

            // Read file content
            const text = await this.readFileAsText(file);

            // Parse JSON
            let parsedData;
            try {
                parsedData = JSON.parse(text);
            } catch (parseErr) {
                Toast.error('Malformed JSON: ' + parseErr.message);
                return;
            }

            // Extract the data payload — handle both wrapped and raw formats
            let dataPayload;
            if (parsedData.data && parsedData.data.emails) {
                // Wrapped format: { version, exportDate, appName, data: { emails: [...] } }
                dataPayload = parsedData.data;
            } else if (parsedData.emails) {
                // Raw format: { emails: [...] }
                dataPayload = parsedData;
            } else {
                Toast.error('Invalid file structure: missing "emails" array.');
                return;
            }

            // Validate structure
            const validation = Data.validateImportStructure(dataPayload);
            if (!validation.valid) {
                Toast.error(validation.errors[0]);
                return;
            }

            // Show import preview
            this.showImportPreview(dataPayload);

        } catch (err) {
            Toast.error('Failed to import file: ' + err.message);
            console.error('Import.handleFile — error:', err);
        }
    },

    // ------------------------------------------------------------------------
    // Import Preview
    // ------------------------------------------------------------------------

    /**
     * Display a modal preview of the data to be imported, with
     * "Replace All Data" and "Merge with Existing" options.
     * @param {Object} parsedData - Validated data payload { emails: [...] }
     */
    showImportPreview(parsedData) {
        const emails = parsedData.emails || [];
        const totalEmails = emails.length;
        const totalAccounts = emails.reduce((sum, e) => sum + (e.accounts ? e.accounts.length : 0), 0);

        // Build preview list (first 5 emails)
        const previewEmails = emails.slice(0, 5);
        let previewListHtml = previewEmails.map((e) => {
            const icon = Utils.getCategoryIcon(e.category || 'Personal');
            const accountCount = e.accounts ? e.accounts.length : 0;
            return `<li class="import-preview-item">
                        <span class="import-preview-icon">${icon}</span>
                        <span class="import-preview-email">${Utils.escapeHtml(e.email)}</span>
                        <span class="import-preview-count">${accountCount} account${accountCount !== 1 ? 's' : ''}</span>
                    </li>`;
        }).join('');

        if (emails.length > 5) {
            previewListHtml += `<li class="import-preview-item import-preview-more">
                                    ... and ${emails.length - 5} more
                                </li>`;
        }

        const html = `
            <div class="import-preview">
                <div class="import-preview-stats">
                    <div class="import-stat">
                        <span class="import-stat-number">${totalEmails}</span>
                        <span class="import-stat-label">Email${totalEmails !== 1 ? 's' : ''}</span>
                    </div>
                    <div class="import-stat">
                        <span class="import-stat-number">${totalAccounts}</span>
                        <span class="import-stat-label">Account${totalAccounts !== 1 ? 's' : ''}</span>
                    </div>
                </div>

                <ul class="import-preview-list">
                    ${previewListHtml}
                </ul>

                <div class="import-warning">
                    ⚠️ "Replace" will overwrite all current data. "Merge" will add non-duplicate entries.
                </div>

                <div class="import-actions">
                    <button class="btn btn-danger" id="importReplaceBtn">
                        🔄 Replace All Data
                    </button>
                    <button class="btn btn-primary" id="importMergeBtn">
                        🔀 Merge with Existing
                    </button>
                </div>
            </div>
        `;

        // Show using Modal
        Modal.show('Import Preview', html, null);

        // Wire up action buttons after modal renders
        setTimeout(() => {
            const replaceBtn = document.getElementById('importReplaceBtn');
            const mergeBtn = document.getElementById('importMergeBtn');

            if (replaceBtn) {
                replaceBtn.addEventListener('click', async () => {
                    await this._performImport(parsedData, 'replace');
                });
            }
            if (mergeBtn) {
                mergeBtn.addEventListener('click', async () => {
                    await this._performImport(parsedData, 'merge');
                });
            }
        }, 50);
    },

    // ------------------------------------------------------------------------
    // Drag & Drop
    // ------------------------------------------------------------------------

    /**
     * Set up drag-and-drop file handling on the import drop zone.
     */
    setupDragDrop() {
        const dropZone = document.getElementById('importDropZone');
        if (!dropZone) return;

        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.add('dragover');
        });

        dropZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.remove('dragover');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            e.stopPropagation();
            dropZone.classList.remove('dragover');

            const file = e.dataTransfer.files[0];
            if (file) {
                this.handleFile(file);
            }
        });
    },

    // ------------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------------

    /**
     * Read a File object as text.
     * @param {File} file - The file to read
     * @returns {Promise<string>} Resolves with the file text content
     */
    readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Failed to read file.'));
            reader.readAsText(file);
        });
    },

    /**
     * Perform the actual data import (replace or merge).
     * @param {Object} data - The validated data payload
     * @param {'replace'|'merge'} mode - Import strategy
     * @private
     */
    async _performImport(data, mode) {
        try {
            await Data.importData(data, mode);

            // Refresh tree
            if (typeof Tree !== 'undefined' && Tree.render) {
                Tree.render();
            }

            // Close modal
            Modal.hide();

            const modeLabel = mode === 'replace' ? 'replaced' : 'merged';
            const emailCount = data.emails ? data.emails.length : 0;
            const accountCount = data.emails
                ? data.emails.reduce((sum, e) => sum + (e.accounts ? e.accounts.length : 0), 0)
                : 0;

            Toast.success(
                `Import successful! ${emailCount} email${emailCount !== 1 ? 's' : ''} ` +
                `and ${accountCount} account${accountCount !== 1 ? 's' : ''} ${modeLabel}.`
            );

        } catch (err) {
            Toast.error('Import failed: ' + err.message);
            console.error('Import._performImport — error:', err);
        }
    }
};
