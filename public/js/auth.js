// ============================================================================
// auth.js — Master Password & Lock Functionality (Web Crypto API)
// ============================================================================

/**
 * Converts an ArrayBuffer to a hex string.
 * @param {ArrayBuffer} buffer
 * @returns {string}
 */
function bufferToHex(buffer) {
    const bytes = new Uint8Array(buffer);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
}

/**
 * Converts a hex string to a Uint8Array.
 * @param {string} hex
 * @returns {Uint8Array}
 */
function hexToBuffer(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
        bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
}

// ============================================================================
// Global Auth Object
// ============================================================================

const Auth = {

    /** @type {boolean} Whether the app is currently locked */
    isLocked: true,

    /** @type {number|null} Inactivity timeout handle */
    inactivityTimer: null,

    /** @type {number} Inactivity timeout duration in ms (10 minutes) */
    INACTIVITY_TIMEOUT: 600000,

    /** @type {string|null} In-memory only — cleared on lock */
    _currentPassword: null,

    // ------------------------------------------------------------------------
    // Initialization
    // ------------------------------------------------------------------------

    /**
     * Initialize the auth module.
     * Shows the appropriate form (setup or login) and wires inactivity listeners.
     */
    async init() {
        this.setupInactivityListeners();
        try {
            const response = await fetch('/api/auth/status');
            if (!response.ok) {
                throw new Error('Failed to load server auth status');
            }
            const status = await response.json();
            if (!status.isSetup) {
                throw new Error('Master password not configured on server.');
            }

            // Enable login button
            const loginBtn = document.getElementById('loginBtn');
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = 'Unlock';
            }

            // Check GDPR consent before displaying/processing anything
            const consent = sessionStorage.getItem('analytics_consent');
            if (consent !== 'true') {
                const overlay = document.getElementById('consentOverlay');
                if (overlay) overlay.classList.add('active');
            }

            this._showLoginForm();
        } catch (err) {
            console.error('Auth.init — error loading auth status:', err);
            const loginError = document.getElementById('loginError');
            const loginBtn = document.getElementById('loginBtn');
            if (loginBtn) {
                loginBtn.textContent = 'Configuration Error';
            }
            if (loginError) {
                loginError.textContent = 'Server configuration error. Contact admin.';
                loginError.classList.remove('hidden');
            }
        }
    },

    // ------------------------------------------------------------------------
    // Password Hashing
    // ------------------------------------------------------------------------

    /**
     * Hash a password with SHA-256 via Web Crypto.
     * @param {string} password
     * @returns {Promise<string>} Hex-encoded hash
     */
    async hashPassword(password) {
        const encoded = new TextEncoder().encode(password);
        const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
        return bufferToHex(hashBuffer);
    },

    // ------------------------------------------------------------------------
    // Setup (first-time)
    // ------------------------------------------------------------------------

    /**
     * Set up a new master password.
     * @param {string} password
     * @param {string} confirmPassword
     * @returns {Promise<boolean>}
     */
    async setup(password, confirmPassword) {
        if (!password || !confirmPassword) {
            throw new Error('Password fields cannot be empty.');
        }
        if (password !== confirmPassword) {
            throw new Error('Passwords do not match.');
        }
        if (password.length < 4) {
            throw new Error('Password must be at least 4 characters.');
        }

        const hash = await this.hashPassword(password);
        MemoryStorage.setItem('master_hash', hash);

        // Generate a random 16-byte salt and persist as hex
        const salt = crypto.getRandomValues(new Uint8Array(16));
        MemoryStorage.setItem('encryption_salt', bufferToHex(salt));

        this._currentPassword = password;
        this.unlock();
        return true;
    },

    // ------------------------------------------------------------------------
    // Login
    // ------------------------------------------------------------------------

    /**
     * Attempt to log in with the given password.
     * @param {string} password
     * @returns {Promise<boolean>} true if credentials matched
     */
    async login(password) {
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ password })
            });

            if (response.ok) {
                const result = await response.json();
                this._currentPassword = password;
                this._configSalt = result.encryption_salt;
                this._isSessionSetup = true; // Track session state locally
                this.unlock();
                return true;
            }
            return false;
        } catch (err) {
            console.error('Auth.login — error logging in:', err);
            return false;
        }
    },

    // ------------------------------------------------------------------------
    // Key Derivation (PBKDF2 → AES-GCM)
    // ------------------------------------------------------------------------

    /**
     * Derive an AES-GCM 256-bit CryptoKey from a password using PBKDF2.
     * @param {string} password
     * @returns {Promise<CryptoKey>}
     */
    async deriveKey(password) {
        const salt = hexToBuffer(this._configSalt || '00000000000000000000000000000000');
        const encoded = new TextEncoder().encode(password);

        const keyMaterial = await crypto.subtle.importKey(
            'raw',
            encoded,
            'PBKDF2',
            false,
            ['deriveKey']
        );

        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-256'
            },
            keyMaterial,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    },

    // ------------------------------------------------------------------------
    // Encrypt / Decrypt
    // ------------------------------------------------------------------------

    /**
     * Encrypt plaintext using AES-GCM with a key derived from the current password.
     * @param {string} plaintext
     * @returns {Promise<string>} JSON string containing { iv, data } as hex
     */
    async encrypt(plaintext) {
        const key = await this.deriveKey(this._currentPassword);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encoded = new TextEncoder().encode(plaintext);

        const cipherBuffer = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            encoded
        );

        return JSON.stringify({
            iv: bufferToHex(iv),
            data: bufferToHex(cipherBuffer)
        });
    },

    /**
     * Decrypt a previously encrypted JSON string.
     * @param {string} encryptedString — JSON with { iv, data } hex values
     * @returns {Promise<string>} The original plaintext
     */
    async decrypt(encryptedString) {
        const { iv: ivHex, data: dataHex } = JSON.parse(encryptedString);
        const iv = hexToBuffer(ivHex);
        const cipherBytes = hexToBuffer(dataHex);
        const key = await this.deriveKey(this._currentPassword);

        const decryptedBuffer = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            key,
            cipherBytes
        );

        return new TextDecoder().decode(decryptedBuffer);
    },

    // ------------------------------------------------------------------------
    // Lock / Unlock
    // ------------------------------------------------------------------------

    /**
     * Unlock the application — hide lock screen, show main app, load data.
     */
    unlock() {
        this.isLocked = false;

        const lockScreen = document.getElementById('lockScreen');
        const mainApp = document.getElementById('mainApp');

        if (lockScreen) lockScreen.classList.add('hidden');
        if (mainApp) mainApp.classList.remove('hidden');

        this.resetInactivityTimer();

        // Load encrypted data
        if (typeof Data !== 'undefined' && Data.init) {
            Data.init();
        }

        // Notify the app layer
        if (typeof App !== 'undefined' && App.onUnlock) {
            App.onUnlock();
        }
    },

    lock() {
        this.isLocked = true;
        this._currentPassword = null;

        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
            this.inactivityTimer = null;
        }

        // Clean up analytics tracking session
        if (typeof App !== 'undefined') {
            if (App._heartbeatInterval) {
                clearInterval(App._heartbeatInterval);
                App._heartbeatInterval = null;
            }
        }
        sessionStorage.removeItem('analytics_session_id');

        const lockScreen = document.getElementById('lockScreen');
        const mainApp = document.getElementById('mainApp');

        if (lockScreen) lockScreen.classList.remove('hidden');
        if (mainApp) mainApp.classList.add('hidden');

        // Always show the login form when re-locking (master hash exists)
        this._showLoginForm();

        // Clear password input
        const loginPassword = document.getElementById('loginPassword');
        if (loginPassword) loginPassword.value = '';

        // Check GDPR consent before displaying/processing anything
        const consent = sessionStorage.getItem('analytics_consent');
        if (consent !== 'true') {
            const overlay = document.getElementById('consentOverlay');
            if (overlay) overlay.classList.add('active');
        }
    },

    // ------------------------------------------------------------------------
    // Inactivity Timer
    // ------------------------------------------------------------------------

    /**
     * Reset the inactivity timer.
     */
    resetInactivityTimer() {
        if (this.inactivityTimer) {
            clearTimeout(this.inactivityTimer);
        }
        this.inactivityTimer = setTimeout(() => {
            this.lock();
        }, this.INACTIVITY_TIMEOUT);
    },

    /**
     * Set up DOM event listeners that reset the inactivity timer on user activity.
     */
    setupInactivityListeners() {
        const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
        const handler = () => {
            if (!this.isLocked) {
                this.resetInactivityTimer();
            }
        };

        events.forEach((evt) => {
            document.addEventListener(evt, handler, { passive: true });
        });
    },

    // ------------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------------

    /**
     * Whether a master password has been configured.
     * @returns {boolean}
     */
    isSetup() {
        return true;
    },

    /**
     * Wipe all stored data and reset to the setup state.
     */
    clearAll() {
        MemoryStorage.clear();
        this.isLocked = true;
        this._currentPassword = null;
        this._showLoginForm();
    },

    // ------------------------------------------------------------------------
    // Private UI helpers
    // ------------------------------------------------------------------------

    /** Show the setup form, hide the login form. */
    _showSetupForm() {
        const setupForm = document.getElementById('setupForm');
        const loginForm = document.getElementById('loginForm');

        if (setupForm) setupForm.classList.remove('hidden');
        if (loginForm) loginForm.classList.add('hidden');

        // Clear any previous error messages
        const setupError = document.getElementById('setupError');
        if (setupError) setupError.textContent = '';
    },

    /** Show the login form, hide the setup form. */
    _showLoginForm() {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) loginForm.classList.remove('hidden');

        // Clear any previous error messages
        const loginError = document.getElementById('loginError');
        if (loginError) loginError.textContent = '';

        // Focus password input if consent has been accepted
        if (sessionStorage.getItem('analytics_consent') === 'true') {
            const loginPassword = document.getElementById('loginPassword');
            if (loginPassword) {
                setTimeout(() => loginPassword.focus(), 50);
            }
        }
    }
};
