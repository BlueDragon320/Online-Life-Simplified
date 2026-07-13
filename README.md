# 📧 Online Life Simplified — Account Tree Manager

Online Life Simplified is a secure, personal single-page web application designed to help you organize, visualize, and manage all your online accounts in a visual tree structure. It operates completely in-memory, utilizes native browser encryption, and is fully compliant with EU GDPR analytics tracking regulations.

---

## 🌟 Key Features

### 1. In-Memory Security & Encryption
*   **Zero Browser Storage**: No passwords or sensitive account data are ever written to `localStorage`, `IndexedDB`, or cookies. Refreshing or closing the browser tab completely wipes all data.
*   **Strong Client-Side Encryption**: Uses the native **Web Crypto API** (via PBKDF2 with 100,000 iterations and SHA-256) to derive a **256-bit AES-GCM** key from your master password. All operations happen in-memory inside your browser.
*   **Automatic Idle Lock**: The application automatically locks and wipes the decryption key from memory after **10 minutes** of user inactivity.

### 2. Server-Controlled Access
*   **Private Master Password**: The Master Password hash and encryption salt are stored privately on the server (`config.json`) outside the public web folder.
*   **Authentication Check**: Validation is handled via a secure, password-locked REST API route. The password hash is never exposed to public clients.

### 3. GDPR Compliance & Consent
*   **Blocking Consent Screen**: Under EU regulations, a prominent Cookie & Analytics consent popup blocks access to the page immediately on load or logout.
*   **Freely Revocable**: Users can decline or withdraw consent at any time from the app footer. Declining immediately logs the user out, clears session tokens, and blocks access.
*   **Anonymous Logging**: Tracks only anonymous metrics (browser brand, operating system family, login counts, and session duration) for access auditing.

### 4. Admin Analytics Dashboard
*   A dedicated dashboard located at `/admin.html` (locked behind the Master Password).
*   Visualizes real-time metrics including total login counts, average session times, and browser/OS distribution tables.
*   Allows the administrator to clear analytics logs from the server database.

### 5. Hierarchical Account Tree
*   Organizes accounts under their respective root email addresses.
*   Provides collapsible/expandable nodes, search matching with highlight overlays, category filters, and sorting.
*   Enables copying email addresses and passwords directly to the clipboard (clipboard automatically wipes after **30 seconds** for security).

---

## 📁 File Structure

```text
Online_Life_Simplified/
├── config.json          # Private master password hash & salt (Server Root)
├── server.js            # Node.js backend server (utilizes native libraries only)
├── Dockerfile           # Lightweight containerization configuration
├── .dockerignore        # Build exclusions (excludes local databases/configs)
├── .gitignore           # Git exclusions (excludes local password hashes)
├── README.md            # App documentation
└── public/              # Publicly served static assets
    ├── index.html       # Client application structure and GDPR modal
    ├── admin.html       # Analytics dashboard panels
    ├── css/
    │   └── style.css    # Dark/light theme styles and transitions
    └── js/
        ├── app.js       # App orchestrator & browser/OS detectors
        ├── auth.js      # Session lockers, crypt keys, and GDPR controls
        ├── data.js      # In-memory store operations (CRUD)
        ├── tree.js      # Tree-view builder, masking, and copy events
        ├── modal.js     # Add/edit forms (passwords are optional)
        ├── search.js    # Live search queries and match highlight markers
        ├── export.js    # JSON & local PDF output generators
        ├── import.js    # JSON file parser, previews, and merge logics
        ├── theme.js     # Synced theme selectors (toggles on lock page too)
        ├── toast.js     # User toast notification bubble systems
        ├── utils.js     # Global MemoryStorage proxies and escape tools
        └── jspdf.umd.min.js # Local offline copy of the jsPDF library (v2.5.1)
```

---

## 🚀 Installation & Local Run

### Prerequisites
- [Node.js](https://nodejs.org/) (v14 or higher)

### Steps
1. Clone the repository and navigate into the folder:
   ```bash
   git clone <your-repo-url>
   cd Online_Life_Simplified
   ```
2. Start the Node.js server (it requires no external dependencies, so no `npm install` is needed):
   ```bash
   node server.js
   ```
3. Open your browser and navigate to:
   *   **Main App**: `http://localhost:8080`
   *   **Admin Panel**: `http://localhost:8080/admin.html`

---

## 🐳 Running inside Docker

### 1. Build the Docker Image
```bash
docker build -t online-life-simplified .
```

### 2. Run the Container (Default Password: `admin1234`)
```bash
docker run -d -p 8080:8080 online-life-simplified
```

### 3. Run with Your Custom Password File
To run the container with your custom master password hash, mount your own local `config.json` as a volume:
```bash
docker run -d \
  -p 8080:8080 \
  -v /path/to/your/config.json:/app/config.json \
  online-life-simplified
```

---

## ⚙️ Customizing the Master Password

The default password is **`admin1234`**. To customize the password:

1. Generate the SHA-256 hash of your new password (for example, using bash):
   ```bash
   echo -n "your-new-password" | sha256sum
   # Output: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
   ```
2. Open `config.json` in the server root.
3. Replace the `master_hash` value with your generated hash.
4. Customize the `encryption_salt` with any random hex string to make key derivation unique.
5. Save the file. The Node.js backend will pick up the changes instantly without requiring a restart!

---

## 🔒 Security Best Practices

*   **Export JSON regularly**: Since data is stored purely in-memory, keep a secure local backup of your account tree as a JSON file.
*   **Do not expose config.json**: Ensure `config.json` is not moved into the `public/` directory, as Nginx/Node would serve it publicly to the web.
*   **Always use HTTPS**: When hosting online, ensure your site uses SSL/TLS (HTTPS) to secure network transmissions of passwords and analytics data.
