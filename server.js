const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 8080;
const PUBLIC_DIR = path.join(__dirname, 'public');
const CONFIG_FILE = path.join(__dirname, 'config.json');
const ANALYTICS_FILE = path.join(__dirname, 'analytics.json');

// Helper to read config
function getMasterConfig() {
    try {
        const configRaw = fs.readFileSync(CONFIG_FILE, 'utf8');
        return JSON.parse(configRaw);
    } catch (err) {
        console.error('Failed to read config.json:', err);
        return null;
    }
}

// Helper to read analytics
function readAnalytics() {
    try {
        if (!fs.existsSync(ANALYTICS_FILE)) {
            return { sessions: {} };
        }
        const data = fs.readFileSync(ANALYTICS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Failed to read analytics.json:', err);
        return { sessions: {} };
    }
}

// Helper to write analytics
function writeAnalytics(data) {
    try {
        fs.writeFileSync(ANALYTICS_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
        console.error('Failed to write analytics.json:', err);
    }
}

// Authenticate request using master password hash
function authenticate(req) {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return false;
    }
    const password = authHeader.substring(7); // Remove 'Bearer '
    const config = getMasterConfig();
    if (!config || !config.master_hash) {
        return false;
    }
    // Calculate SHA-256 hex hash of password
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    return hash === config.master_hash;
}

// Serve static files
function serveStaticFile(res, filePath) {
    // If directory, serve index.html
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
        return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'application/javascript',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml',
        '.ico': 'image/x-icon'
    };

    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
}

// Parse post JSON helper
function parseJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString();
        });
        req.on('end', () => {
            try {
                resolve(JSON.parse(body));
            } catch (err) {
                reject(err);
            }
        });
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;

    // API Auth Status check (GET)
    if (pathname === '/api/auth/status' && req.method === 'GET') {
        const config = getMasterConfig();
        const isSetup = config && !!config.master_hash;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ isSetup }));
        return;
    }

    // API Auth Login (POST)
    if (pathname === '/api/auth/login' && req.method === 'POST') {
        try {
            const body = await parseJsonBody(req);
            const { password } = body;

            if (!password) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Password is required' }));
                return;
            }

            const config = getMasterConfig();
            if (!config || !config.master_hash) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Server auth config missing' }));
                return;
            }

            const hash = crypto.createHash('sha256').update(password).digest('hex');
            if (hash === config.master_hash) {
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    success: true,
                    encryption_salt: config.encryption_salt
                }));
            } else {
                res.writeHead(401, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: 'Incorrect master password' }));
            }
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
        return;
    }

    // API Analytics write endpoint (POST)
    if (pathname === '/api/analytics' && req.method === 'POST') {
        try {
            const body = await parseJsonBody(req);
            const { sessionId, browser, os } = body;
            
            if (!sessionId) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'sessionId is required' }));
                return;
            }

            const db = readAnalytics();
            db.sessions[sessionId] = {
                sessionId,
                browser: browser || 'Unknown',
                os: os || 'Unknown',
                startTime: new Date().toISOString(),
                lastHeartbeat: new Date().toISOString(),
                duration: 0
            };
            writeAnalytics(db);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
        return;
    }

    // API Analytics heartbeat endpoint (POST)
    if (pathname === '/api/analytics/heartbeat' && req.method === 'POST') {
        try {
            const body = await parseJsonBody(req);
            const { sessionId } = body;

            if (!sessionId) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'sessionId is required' }));
                return;
            }

            const db = readAnalytics();
            const session = db.sessions[sessionId];
            if (session) {
                session.lastHeartbeat = new Date().toISOString();
                const start = new Date(session.startTime);
                const last = new Date(session.lastHeartbeat);
                session.duration = Math.max(0, Math.round((last - start) / 1000)); // duration in seconds
                writeAnalytics(db);
            }

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
        return;
    }

    // API Analytics read endpoint (GET) - Secured
    if (pathname === '/api/analytics' && req.method === 'GET') {
        if (!authenticate(req)) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Unauthorized' }));
            return;
        }

        try {
            const db = readAnalytics();
            const sessions = Object.values(db.sessions);

            // Compute metrics
            const totalLogins = sessions.length;
            
            let totalDuration = 0;
            const browsers = {};
            const osTypes = {};

            sessions.forEach(s => {
                totalDuration += s.duration || 0;
                browsers[s.browser] = (browsers[s.browser] || 0) + 1;
                osTypes[s.os] = (osTypes[s.os] || 0) + 1;
            });

            const avgTime = totalLogins > 0 ? Math.round(totalDuration / totalLogins) : 0;

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                totalLogins,
                avgTime, // in seconds
                browsers,
                osTypes
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
        return;
    }

    // API Analytics clear endpoint (DELETE) - Secured
    if (pathname === '/api/analytics' && req.method === 'DELETE') {
        if (!authenticate(req)) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Unauthorized' }));
            return;
        }

        try {
            writeAnalytics({ sessions: {} });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
        }
        return;
    }

    // Default static file serving (prevent path traversal)
    let safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
    let filePath = path.join(PUBLIC_DIR, safePath);

    serveStaticFile(res, filePath);
});

server.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
});
