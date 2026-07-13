// ============================================================================
// export.js — Export Module (PDF & JSON)
// ============================================================================

const Export = {

    // ------------------------------------------------------------------------
    // Initialization
    // ------------------------------------------------------------------------

    /**
     * Set up click handlers for export buttons.
     */
    init() {
        const pdfBtn = document.getElementById('exportPdfBtn');
        const jsonBtn = document.getElementById('exportJsonBtn');

        if (pdfBtn) {
            pdfBtn.addEventListener('click', () => this.exportPDF());
        }
        if (jsonBtn) {
            jsonBtn.addEventListener('click', () => this.exportJSON());
        }
    },

    // ------------------------------------------------------------------------
    // JSON Export
    // ------------------------------------------------------------------------

    /**
     * Export all data as a formatted JSON file download.
     */
    exportJSON() {
        try {
            const exportData = Data.getExportData();

            const wrapper = {
                version: '1.0',
                exportDate: new Date().toISOString(),
                appName: 'Online Life Simplified',
                data: exportData
            };

            const jsonString = JSON.stringify(wrapper, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });

            const dateStr = this._getDateString();
            const filename = 'account_tree_' + dateStr + '.json';

            this._downloadBlob(blob, filename);
            Toast.success('Data exported as JSON');

        } catch (err) {
            Toast.error('Failed to export JSON: ' + err.message);
            console.error('Export.exportJSON — error:', err);
        }
    },

    // ------------------------------------------------------------------------
    // PDF Export
    // ------------------------------------------------------------------------

    /**
     * Export all data as a PDF document.
     * Prompts the user whether to include or mask passwords.
     */
    async exportPDF() {
        try {
            // Ask user about password inclusion
            const includePasswords = await this._askPasswordPreference();
            if (includePasswords === null) return; // User cancelled

            const exportData = Data.getExportData();

            // Access jsPDF — try common CDN global patterns
            const jsPDFConstructor = this._getJsPDF();
            if (!jsPDFConstructor) {
                Toast.error('PDF library (jsPDF) not loaded. Please check your internet connection.');
                return;
            }

            const doc = new jsPDFConstructor();
            let y = 20;
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 20;
            const maxWidth = pageWidth - margin * 2;
            let pageNumber = 1;

            // --- Title ---
            doc.setFontSize(20);
            doc.setFont(undefined, 'bold');
            doc.text('Online Life Simplified', margin, y);
            y += 8;

            doc.setFontSize(12);
            doc.setFont(undefined, 'normal');
            doc.text('Account Tree', margin, y);
            y += 10;

            // --- Subtitle: export date ---
            doc.setFontSize(10);
            doc.setFont(undefined, 'normal');
            const dateFormatted = new Date().toLocaleDateString('en-US', {
                year: 'numeric', month: 'long', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
            doc.text('Exported on ' + dateFormatted, margin, y);
            y += 8;

            // --- Confidentiality warning ---
            doc.setFontSize(9);
            doc.setFont(undefined, 'bold');
            doc.setTextColor(200, 0, 0);
            doc.text('CONFIDENTIAL - Keep this document secure', margin, y);
            doc.setTextColor(0, 0, 0);
            y += 12;

            // --- Separator line ---
            doc.setDrawColor(200, 200, 200);
            doc.line(margin, y, pageWidth - margin, y);
            y += 10;

            // --- Emails & Accounts ---
            const emails = exportData.emails || [];

            for (let i = 0; i < emails.length; i++) {
                const email = emails[i];

                // Check page space
                y = this._checkNewPage(doc, y, pageHeight, margin, pageNumber);

                // Email header
                doc.setFontSize(12);
                doc.setFont(undefined, 'bold');
                doc.text((i + 1) + '. ' + (email.email || 'N/A'), margin, y);
                y += 7;

                // Category badge
                doc.setFontSize(9);
                doc.setFont(undefined, 'normal');
                const catIcon = Utils.getCategoryIcon(email.category || 'Personal');
                doc.text('Category: ' + catIcon + ' ' + (email.category || 'Personal'), margin + 5, y);
                y += 6;

                // Description
                if (email.description) {
                    doc.text('Description: ' + email.description, margin + 5, y);
                    y += 6;
                }

                // Password
                doc.setFont(undefined, 'normal');
                const emailPwd = includePasswords
                    ? email.password || ''
                    : Utils.maskPassword(email.password || '••••••••');
                doc.text('Password: ' + emailPwd, margin + 5, y);
                y += 6;

                // Notes
                if (email.notes) {
                    const noteLines = doc.splitTextToSize('Notes: ' + email.notes, maxWidth - 10);
                    noteLines.forEach((line) => {
                        y = this._checkNewPage(doc, y, pageHeight, margin, pageNumber);
                        doc.text(line, margin + 5, y);
                        y += 5;
                    });
                    y += 2;
                }

                // --- Linked Accounts ---
                const accounts = email.accounts || [];
                if (accounts.length > 0) {
                    y += 2;
                    doc.setFontSize(10);
                    doc.setFont(undefined, 'bold');
                    doc.text('Linked Accounts (' + accounts.length + '):', margin + 5, y);
                    y += 7;

                    for (let j = 0; j < accounts.length; j++) {
                        const acc = accounts[j];

                        y = this._checkNewPage(doc, y, pageHeight, margin, pageNumber);

                        doc.setFontSize(10);
                        doc.setFont(undefined, 'bold');
                        doc.text('• ' + (acc.name || 'N/A'), margin + 10, y);
                        y += 6;

                        doc.setFontSize(9);
                        doc.setFont(undefined, 'normal');

                        // Category
                        const accCatIcon = Utils.getCategoryIcon(acc.category || 'Personal');
                        doc.text('Category: ' + accCatIcon + ' ' + (acc.category || 'Personal'), margin + 15, y);
                        y += 5;

                        // Username
                        doc.text('Username: ' + (acc.username || email.email), margin + 15, y);
                        y += 5;

                        // Password
                        const accPwd = includePasswords
                            ? acc.password || ''
                            : Utils.maskPassword(acc.password || '••••••••');
                        doc.text('Password: ' + accPwd, margin + 15, y);
                        y += 5;

                        // URL
                        if (acc.url) {
                            doc.text('URL: ' + acc.url, margin + 15, y);
                            y += 5;
                        }

                        // Description
                        if (acc.description) {
                            doc.text('Description: ' + acc.description, margin + 15, y);
                            y += 5;
                        }

                        // Notes
                        if (acc.notes) {
                            const accNoteLines = doc.splitTextToSize('Notes: ' + acc.notes, maxWidth - 20);
                            accNoteLines.forEach((line) => {
                                y = this._checkNewPage(doc, y, pageHeight, margin, pageNumber);
                                doc.text(line, margin + 15, y);
                                y += 5;
                            });
                        }

                        y += 4; // space between accounts
                    }
                }

                // Separator between emails
                y += 3;
                y = this._checkNewPage(doc, y, pageHeight, margin, pageNumber);
                doc.setDrawColor(220, 220, 220);
                doc.line(margin, y, pageWidth - margin, y);
                y += 8;
            }

            // --- Page numbers (on all pages) ---
            const totalPages = doc.internal.getNumberOfPages();
            for (let p = 1; p <= totalPages; p++) {
                doc.setPage(p);
                doc.setFontSize(8);
                doc.setFont(undefined, 'normal');
                doc.setTextColor(150, 150, 150);
                doc.text(
                    'Page ' + p + ' of ' + totalPages,
                    pageWidth / 2,
                    pageHeight - 10,
                    { align: 'center' }
                );
                doc.setTextColor(0, 0, 0);
            }

            // Save
            const dateStr = this._getDateString();
            doc.save('account_tree_' + dateStr + '.pdf');
            Toast.success('Data exported as PDF');

        } catch (err) {
            Toast.error('Failed to export PDF: ' + err.message);
            console.error('Export.exportPDF — error:', err);
        }
    },

    // ------------------------------------------------------------------------
    // Private Helpers
    // ------------------------------------------------------------------------

    /**
     * Get the jsPDF constructor from global scope.
     * @returns {Function|null} jsPDF constructor or null
     */
    _getJsPDF() {
        if (typeof window.jspdf !== 'undefined' && window.jspdf.jsPDF) {
            return window.jspdf.jsPDF;
        }
        if (typeof window.jsPDF !== 'undefined') {
            return window.jsPDF;
        }
        return null;
    },

    /**
     * Ask the user whether to include passwords in the PDF export.
     * @returns {Promise<boolean|null>} true = include, false = mask, null = cancelled
     */
    _askPasswordPreference() {
        return new Promise((resolve) => {
            // Use a simple confirm-style approach via custom modal overlay
            // If App.confirm is available, use it; otherwise fallback to window.confirm
            if (typeof App !== 'undefined' && typeof App.confirm === 'function') {
                App.confirm(
                    '<strong>Include passwords in the PDF?</strong><br><br>' +
                    'Choose <strong>Yes</strong> to show passwords in plain text.<br>' +
                    'Choose <strong>No</strong> to mask them with bullet characters (●●●●●●).<br>' +
                    'Click <strong>✕</strong> in the header or press Escape to cancel export.',
                    'Yes',
                    'No',
                    false // Not danger (primary styling)
                ).then((result) => {
                    resolve(result);
                });
            } else {
                const result = window.confirm(
                    'Include passwords in the PDF?\n\n' +
                    'OK = Show passwords in plain text\n' +
                    'Cancel = Mask passwords with bullet characters'
                );
                resolve(result);
            }
        });
    },

    /**
     * Check if the current y position exceeds the printable area.
     * If so, add a new page and reset y.
     * @param {Object} doc - jsPDF document instance
     * @param {number} y   - Current y position
     * @param {number} pageHeight - Page height
     * @param {number} margin - Page margin
     * @param {number} pageNumber - Current page number (mutated externally)
     * @returns {number} New y position
     */
    _checkNewPage(doc, y, pageHeight, margin, pageNumber) {
        if (y > pageHeight - 20) {
            doc.addPage();
            return margin + 10;
        }
        return y;
    },

    /**
     * Get current date as 'YYYY-MM-DD' string.
     * @returns {string}
     */
    _getDateString() {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        return yyyy + '-' + mm + '-' + dd;
    },

    /**
     * Download a Blob as a file.
     * @param {Blob} blob     - File content as Blob
     * @param {string} filename - Suggested filename
     */
    _downloadBlob(blob, filename) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();

        // Cleanup
        setTimeout(() => {
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }, 100);
    }
};
