/**
 * ============================================================================
 * App.js — Main Application Controller
 * Online Life Simplified
 * ============================================================================
 * 
 * Initializes all modules and coordinates the application lifecycle.
 * This is the entry point — loaded last after all other modules.
 * 
 * Dependencies: Auth, Data, Tree, Modal, Search, Export, Import, Theme, Toast, Utils
 * ============================================================================
 */

const App = {

    /**
     * Initialize the entire application
     * Called on DOMContentLoaded
     */
    init() {
        console.log('Online Life Simplified — Initializing...');

        // Initialize Toast first (needed by other modules)
        Toast.init();

        // Initialize Theme
        Theme.init();

        // Initialize Auth (shows lock screen)
        Auth.init();

        // Initialize Modal system
        Modal.init();

        // Initialize Search
        Search.init();

        // Initialize Export
        Export.init();

        // Initialize Import
        Import.init();

        // Set up global keyboard shortcuts
        this.setupKeyboardShortcuts();

        // Set up header button handlers
        this.setupHeaderActions();

        // Set up clear data handler
        this.setupClearData();

        console.log('Online Life Simplified — Ready.');
    },

    /**
     * Called by Auth.unlock() after successful authentication
     * This is where we set up the main app view
     */
    async onUnlock() {
        // Initialize Tree view (needs data to be loaded first)
        Tree.init();

        // Populate category filter in search
        Search.populateCategoryFilter();

        // Update dashboard stats
        Tree.updateStats();

        // Render the tree
        Tree.render();
    },

    /**
     * Set up global keyboard shortcuts
     */
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Don't trigger shortcuts when typing in inputs
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
                // Only handle Escape in inputs
                if (e.key === 'Escape') {
                    Modal.hide();
                    e.target.blur();
                }
                return;
            }

            // Don't trigger when app is locked
            if (Auth.isLocked) return;

            // Ctrl+N — Add new email
            if (e.ctrlKey && e.key === 'n') {
                e.preventDefault();
                Modal.showAddEmail();
            }

            // Ctrl+F — Focus search
            if (e.ctrlKey && e.key === 'f') {
                e.preventDefault();
                const searchInput = document.getElementById('searchInput');
                if (searchInput) {
                    searchInput.focus();
                    searchInput.select();
                }
            }

            // Ctrl+E — Export menu
            if (e.ctrlKey && e.key === 'e') {
                e.preventDefault();
                this.toggleExportMenu();
            }

            // Escape — Close modal
            if (e.key === 'Escape') {
                Modal.hide();
            }
        });
    },

    /**
     * Set up header action buttons
     */
    setupHeaderActions() {
        // Lock button
        const lockBtn = document.getElementById('lockBtn');
        if (lockBtn) {
            lockBtn.addEventListener('click', () => {
                Auth.lock();
                Toast.info('App locked');
            });
        }

        // Add Email button
        const addEmailBtn = document.getElementById('addEmailBtn');
        if (addEmailBtn) {
            addEmailBtn.addEventListener('click', () => {
                Modal.showAddEmail();
            });
        }

        // Expand All button
        const expandAllBtn = document.getElementById('expandAllBtn');
        if (expandAllBtn) {
            expandAllBtn.addEventListener('click', () => {
                Tree.expandAll();
            });
        }

        // Collapse All button
        const collapseAllBtn = document.getElementById('collapseAllBtn');
        if (collapseAllBtn) {
            collapseAllBtn.addEventListener('click', () => {
                Tree.collapseAll();
            });
        }

        // Export PDF button
        const exportPdfBtn = document.getElementById('exportPdfBtn');
        if (exportPdfBtn) {
            exportPdfBtn.addEventListener('click', () => {
                Export.exportPDF();
            });
        }

        // Export JSON button
        const exportJsonBtn = document.getElementById('exportJsonBtn');
        if (exportJsonBtn) {
            exportJsonBtn.addEventListener('click', () => {
                Export.exportJSON();
            });
        }

        // Import button
        const importBtn = document.getElementById('importBtn');
        if (importBtn) {
            importBtn.addEventListener('click', () => {
                Import.triggerFileSelect();
            });
        }
    },

    /**
     * Toggle export dropdown menu
     */
    toggleExportMenu() {
        const menu = document.getElementById('exportMenu');
        if (menu) {
            menu.classList.toggle('hidden');

            // Close when clicking outside
            if (!menu.classList.contains('hidden')) {
                const closeHandler = (e) => {
                    if (!menu.contains(e.target) && e.target.id !== 'exportMenuBtn') {
                        menu.classList.add('hidden');
                        document.removeEventListener('click', closeHandler);
                    }
                };
                // Delay to avoid the current click closing it
                setTimeout(() => {
                    document.addEventListener('click', closeHandler);
                }, 10);
            }
        }
    },

    /**
     * Set up clear all data functionality
     */
    setupClearData() {
        const clearBtn = document.getElementById('clearAllBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                this.showClearConfirmation();
            });
        }
    },

    /**
     * Show confirmation dialog for clearing all data
     */
    showClearConfirmation() {
        const overlay = document.getElementById('confirmOverlay');
        if (!overlay) return;

        const message = document.getElementById('confirmMessage');
        const input = document.getElementById('confirmInput');
        const confirmBtn = document.getElementById('confirmActionBtn');
        const cancelBtn = document.getElementById('confirmCancelBtn');

        if (message) {
            message.innerHTML = `
                <strong>\u26a0\ufe0f Delete ALL Data?</strong><br><br>
                This will permanently erase all your emails, accounts, and passwords. 
                Your master password will also be reset.<br><br>
                <strong>This action cannot be undone.</strong><br><br>
                Type <strong>DELETE</strong> to confirm:
            `;
        }

        if (input) {
            input.value = '';
            input.placeholder = 'Type DELETE';
            input.classList.remove('hidden');
        }

        if (confirmBtn) {
            confirmBtn.textContent = 'Delete Everything';
            confirmBtn.className = 'btn btn-danger';
            confirmBtn.onclick = () => {
                if (input && input.value === 'DELETE') {
                    Auth.clearAll();
                    overlay.classList.remove('active');
                    Toast.success('All data has been cleared');
                    // Reload page to reset everything
                    setTimeout(() => window.location.reload(), 1000);
                } else {
                    Toast.error('Type DELETE to confirm');
                }
            };
        }

        if (cancelBtn) {
            cancelBtn.onclick = () => {
                overlay.classList.remove('active');
            };
        }

        overlay.classList.add('active');
    },

    /**
     * Generic confirmation dialog
     * @param {string} message - The message to display
     * @param {string} confirmText - Text for the confirm button
     * @param {string} cancelText - Text for the cancel button
     * @param {boolean} isDanger - If true, use danger styling
     * @returns {Promise<boolean|null>} true on confirm, false on cancel, null on close/escape
     */
    confirm(message, confirmText = 'Confirm', cancelText = 'Cancel', isDanger = true) {
        return new Promise((resolve) => {
            const overlay = document.getElementById('confirmOverlay');
            if (!overlay) {
                resolve(confirm(message));
                return;
            }

            const messageEl = document.getElementById('confirmMessage');
            const input = document.getElementById('confirmInput');
            const confirmBtn = document.getElementById('confirmActionBtn');
            const cancelBtn = document.getElementById('confirmCancelBtn');
            const closeBtn = overlay.querySelector('.modal-header .btn-icon');

            if (messageEl) messageEl.innerHTML = message;
            if (input) input.classList.add('hidden');

            const cleanUp = () => {
                overlay.classList.remove('active');
                document.removeEventListener('keydown', escHandler);
                if (closeBtn) closeBtn.onclick = null;
            };

            const escHandler = (e) => {
                if (e.key === 'Escape') {
                    cleanUp();
                    resolve(null);
                }
            };
            document.addEventListener('keydown', escHandler);

            if (closeBtn) {
                closeBtn.onclick = () => {
                    cleanUp();
                    resolve(null);
                };
            }

            if (confirmBtn) {
                confirmBtn.textContent = confirmText;
                confirmBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-primary';
                confirmBtn.onclick = () => {
                    cleanUp();
                    resolve(true);
                };
            }

            if (cancelBtn) {
                cancelBtn.textContent = cancelText;
                cancelBtn.onclick = () => {
                    cleanUp();
                    resolve(false);
                };
            }

            overlay.classList.add('active');
        });
    },

    /**
     * Start the analytics tracking session.
     * Reports login event and starts the heartbeat reporter.
     */
    startTrackingSession() {
        const consent = sessionStorage.getItem('analytics_consent');
        if (consent !== 'true') return;

        // Generate session ID for heartbeat updates
        const sessionId = 'sess_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        sessionStorage.setItem('analytics_session_id', sessionId);

        const browser = this.detectBrowser();
        const os = this.detectOS();

        // Send login event
        fetch('/api/analytics', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ sessionId, browser, os })
        }).catch(err => console.error('Failed to send analytics:', err));

        // Start heartbeat reporting every 10 seconds
        if (this._heartbeatInterval) {
            clearInterval(this._heartbeatInterval);
        }
        this._heartbeatInterval = setInterval(() => {
            const currentSession = sessionStorage.getItem('analytics_session_id');
            if (!currentSession) {
                clearInterval(this._heartbeatInterval);
                return;
            }
            fetch('/api/analytics/heartbeat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ sessionId: currentSession })
            }).catch(err => console.error('Failed to send heartbeat:', err));
        }, 10000);
    },

    /**
     * Detect browser name from User Agent
     */
    detectBrowser() {
        const ua = navigator.userAgent;
        if (ua.includes('Firefox')) return 'Firefox';
        if (ua.includes('SamsungBrowser')) return 'Samsung Browser';
        if (ua.includes('Opera') || ua.includes('OPR')) return 'Opera';
        if (ua.includes('Trident')) return 'Internet Explorer';
        if (ua.includes('Edge') || ua.includes('Edg')) return 'Edge';
        if (ua.includes('Chrome')) return 'Chrome';
        if (ua.includes('Safari')) return 'Safari';
        return 'Other';
    },

    /**
     * Detect OS name from User Agent
     */
    detectOS() {
        const ua = navigator.userAgent;
        if (ua.includes('Windows NT 10.0')) return 'Windows 10/11';
        if (ua.includes('Windows NT 6.3')) return 'Windows 8.1';
        if (ua.includes('Windows NT 6.2')) return 'Windows 8';
        if (ua.includes('Windows NT 6.1')) return 'Windows 7';
        if (ua.includes('Windows NT 6.0')) return 'Windows Vista';
        if (ua.includes('Windows NT 5.1')) return 'Windows XP';
        if (ua.includes('Macintosh') || ua.includes('Mac OS X')) return 'macOS';
        if (ua.includes('Android')) return 'Android';
        if (ua.includes('iPhone') || ua.includes('iPad') || ua.includes('iPod')) return 'iOS';
        if (ua.includes('Linux')) return 'Linux';
        return 'Other';
    }
};

// ============================================================================
// Initialize when DOM is ready
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});
