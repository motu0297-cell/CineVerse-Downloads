import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const COOKIE_NAME = 'cv_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// In-memory signing secret fallback (never logged, never stored in .env.example)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

interface ClaimedAdminCredential {
  username: string;
  salt: string;
  hash: string;
  createdAt: number;
}

// One-time claimed fallback credential (only used when process.env.ADMIN_PASSWORD is unset)
let claimedCredential: ClaimedAdminCredential | null = null;
const revokedSessionIds = new Set<string>();

interface RateLimitEntry {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, RateLimitEntry>();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 12;

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const password = process.env.ADMIN_PASSWORD?.trim() ?? '';
  const username = process.env.ADMIN_USERNAME?.trim() ?? '';
  if (!password) return null;
  return {
    username: username || 'admin',
    password,
  };
}

function sha256Equal(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPassword(password: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, Buffer.from(saltHex, 'hex'), 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function verifyPasswordHash(
  password: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  const derived = await hashPassword(password, saltHex);
  const a = Buffer.from(derived, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface SessionPayload {
  sid: string;
  username: string;
  exp: number;
}

function signSessionToken(username: string): { token: string; sid: string; exp: number } {
  const sid = crypto.randomBytes(16).toString('hex');
  const exp = Date.now() + SESSION_TTL_MS;
  const payload: SessionPayload = { sid, username, exp };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${signature}`, sid, exp };
}

function verifySessionToken(token: string | null | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!payload.sid || !payload.username || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (revokedSessionIds.has(payload.sid)) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(value);
      } catch {
        cookies[key] = value;
      }
    }
  }
  return cookies;
}

function extractRequestToken(req: Request): string | null {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] ?? null;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAgeSeconds}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`
  );
}

function checkCsrf(req: Request): boolean {
  // Accept explicit custom header from SPA fetch calls
  if (req.get('x-requested-with')) return true;

  const origin = req.get('origin');
  if (!origin) return true; // Same-origin or non-browser client without Origin
  try {
    const originHost = new URL(origin).host;
    const expectedHost = req.get('x-forwarded-host') || req.get('host');
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function resetRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractRequestToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to the Admin Panel.' });
    return;
  }
  (req as Request & { adminSession?: SessionPayload }).adminSession = session;
  next();
}

function readFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
    };
    return parsed.projectId ?? null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // Minimal security headers without blocking iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health & Firebase metadata endpoint (no secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      firebaseProjectId: readFirebaseProjectId(),
    });
  });

  // Admin auth status check (used by login screen and page refresh persistence)
  app.get('/api/admin/status', (req, res) => {
    const envCreds = getEnvAdminCredentials();
    const token = extractRequestToken(req);
    const session = verifySessionToken(token);
    const configured = Boolean(envCreds || claimedCredential);

    res.json({
      configured,
      envConfigured: Boolean(envCreds),
      needsSetup: !configured,
      authenticated: Boolean(session),
      username: session?.username ?? null,
      firebaseConfigured: Boolean(readFirebaseProjectId()),
    });
  });

  // One-time first-run setup route (locks automatically once claimed or when env secrets exist)
  app.post('/api/admin/setup', async (req, res) => {
    if (!checkCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }

    if (getEnvAdminCredentials()) {
      res.status(403).json({
        error: 'Administrator credentials are already configured via server environment variables.',
      });
      return;
    }

    if (claimedCredential) {
      res.status(409).json({
        error: 'An administrator account has already been configured. Please sign in instead.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 64) {
      res.status(400).json({ error: 'Username must be between 3 and 64 characters.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await hashPassword(password, salt);

    // Atomic check before assigning
    if (claimedCredential) {
      res.status(409).json({ error: 'Administrator account already claimed.' });
      return;
    }

    claimedCredential = {
      username,
      salt,
      hash,
      createdAt: Date.now(),
    };

    const { token } = signSessionToken(username);
    setSessionCookie(res, token);
    res.status(201).json({
      authenticated: true,
      username,
      token,
    });
  });

  // Server-side admin username & password sign-in
  app.post('/api/admin/login', async (req, res) => {
    if (!checkCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Enter both your username and password.' });
      return;
    }

    const envCreds = getEnvAdminCredentials();

    if (envCreds) {
      const userOk = sha256Equal(username.toLowerCase(), envCreds.username.toLowerCase());
      const passOk = sha256Equal(password, envCreds.password);
      if (!userOk || !passOk) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      resetRateLimit(clientIp);
      const { token } = signSessionToken(envCreds.username);
      setSessionCookie(res, token);
      res.json({ authenticated: true, username: envCreds.username, token });
      return;
    }

    if (!claimedCredential) {
      res.status(409).json({
        error:
          'Admin credentials are not configured yet. Complete the one-time setup form or configure ADMIN_USERNAME and ADMIN_PASSWORD in Secrets.',
        needsSetup: true,
      });
      return;
    }

    const userOk = sha256Equal(
      username.toLowerCase(),
      claimedCredential.username.toLowerCase()
    );
    const passOk = await verifyPasswordHash(
      password,
      claimedCredential.salt,
      claimedCredential.hash
    );
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    resetRateLimit(clientIp);
    const { token } = signSessionToken(claimedCredential.username);
    setSessionCookie(res, token);
    res.json({ authenticated: true, username: claimedCredential.username, token });
  });

  // Protected session verification endpoint
  app.get('/api/admin/session', requireAdmin, (req, res) => {
    const session = (req as Request & { adminSession?: SessionPayload }).adminSession!;
    res.json({ authenticated: true, username: session.username });
  });

  // Server-side logout revoking active session & clearing cookie
  app.post('/api/admin/logout', (req, res) => {
    if (!checkCsrf(req)) {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
    const token = extractRequestToken(req);
    const session = verifySessionToken(token);
    if (session?.sid) {
      revokedSessionIds.add(session.sid);
    }
    clearSessionCookie(res);
    res.json({ authenticated: false });
  });

  // Protected validation helper for MediaFire URLs (usable by admin tools)
  app.post('/api/admin/validate-url', requireAdmin, (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const ok =
      rawUrl.length >= 12 &&
      rawUrl.length <= 500 &&
      /^https:\/\/([a-zA-Z0-9-]+\.)*mediafire\.com\/.+$/.test(rawUrl);
    res.json({ valid: ok });
  });

  // Ensure unknown /api/* routes return JSON 404 instead of SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CineVerse Movies server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CineVerse Movies server:', err);
  process.exit(1);
});
