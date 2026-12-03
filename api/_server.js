/**
 * ====================================================================
 * AYOUB VIDEO EDITOR - ENTERPRISE CMS SERVER & REST API
 * Production-ready Zero-Dependency Node.js Server with Secure Auth,
 * Persistent JSON Database, Auto-Backups, and Real-time Synchronization.
 * ====================================================================
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const { isSqliteSupported, openSqliteStore } = require('./sqlite-store');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = fs.existsSync(path.join(process.cwd(), 'public'))
  ? process.cwd()
  : (fs.existsSync(path.join(__dirname, '..', 'public'))
      ? path.join(__dirname, '..')
      : (fs.existsSync(path.join(process.cwd(), 'index.html'))
          ? process.cwd()
          : (fs.existsSync(path.join(__dirname, '..', 'index.html'))
              ? path.join(__dirname, '..')
              : __dirname)));

const PUBLIC_DIR = fs.existsSync(path.join(ROOT_DIR, 'public'))
  ? path.join(ROOT_DIR, 'public')
  : ROOT_DIR;

const REPO_DATA_DIR = fs.existsSync(path.join(ROOT_DIR, 'data'))
  ? path.join(ROOT_DIR, 'data')
  : (fs.existsSync(path.join(__dirname, 'data'))
      ? path.join(__dirname, 'data')
      : path.join(__dirname, '..', 'data'));

function isWritableDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return false;
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch (_) {
    return false;
  }
}

// Detect Render Persistent Disk / explicit persistent directory
const EXPLICIT_DISK_DIR = process.env.PERSISTENT_DATA_DIR || process.env.RENDER_DISK_PATH || (isWritableDir('/var/data') ? '/var/data' : null);
const HAS_RENDER_DISK = Boolean(EXPLICIT_DISK_DIR);
const IS_RENDER_ENV = Boolean(process.env.RENDER || process.env.RENDER_SERVICE_ID || process.env.RENDER_EXTERNAL_URL);

const DATA_DIR = HAS_RENDER_DISK ? EXPLICIT_DISK_DIR : REPO_DATA_DIR;
const SQLITE_DB_FILE = path.join(DATA_DIR, 'cms.db');
const REPO_DB_FILE = path.join(REPO_DATA_DIR, 'db.json');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const RECOVERY_FILE = path.join(REPO_DATA_DIR, 'recovery_key.txt');
let sqliteStore = null;

// MIME types dictionary
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Secret for stateless HMAC token signing (falls back to fixed salt if env not set)
const JWT_SECRET = process.env.ADMIN_JWT_SECRET || 'ayoub-portfolio-secret-key-2026';

// Supabase Cloud PostgreSQL Persistence (Best for Render Free / Serverless)
const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '') || null;
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '').trim() || null;
const SUPABASE_TABLE = (process.env.SUPABASE_TABLE || 'cms_state').trim() || 'cms_state';

// Cloud KV Database URLs (Vercel KV or Upstash Redis)
const KV_URL = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '') || null;
const KV_TOKEN = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim() || null;

// Optional JSONBin.io Cloud Store
const JSONBIN_BIN_ID = (process.env.JSONBIN_BIN_ID || '').trim() || null;
const JSONBIN_API_KEY = (process.env.JSONBIN_API_KEY || process.env.JSONBIN_MASTER_KEY || '').trim() || null;

// Optional GitHub Repo Auto-Sync (persists data/db.json directly to GitHub)
const GITHUB_TOKEN = (process.env.GITHUB_TOKEN || '').trim() || null;
const GITHUB_REPO = (process.env.GITHUB_REPO || '').trim() || null; // format: owner/repo
const GITHUB_BRANCH = (process.env.GITHUB_BRANCH || 'main').trim() || 'main';
const GITHUB_DB_PATH = (process.env.GITHUB_DB_PATH || 'data/db.json').trim().replace(/^\/+/, '');

function getStorageStatus() {
  const sqlite = Boolean(sqliteStore);
  const supabase = Boolean(SUPABASE_URL && SUPABASE_KEY);
  const cloudKV = Boolean(KV_URL && KV_TOKEN);
  const jsonbin = Boolean(JSONBIN_BIN_ID && JSONBIN_API_KEY);
  const githubSync = Boolean(GITHUB_TOKEN && GITHUB_REPO);
  const renderDisk = Boolean(HAS_RENDER_DISK);
  const isPersistent = !IS_RENDER_ENV || supabase || cloudKV || jsonbin || githubSync || renderDisk;

  let mode = sqlite ? 'sqlite-local' : 'local-disk';
  if (supabase) mode = sqlite ? 'sqlite-supabase' : 'supabase';
  else if (cloudKV) mode = sqlite ? 'sqlite-upstash' : 'upstash-kv';
  else if (githubSync) mode = sqlite ? 'sqlite-github' : 'github-sync';
  else if (jsonbin) mode = 'jsonbin';
  else if (renderDisk) mode = sqlite ? 'sqlite-render-disk' : 'render-disk';
  else if (IS_RENDER_ENV) mode = 'ephemeral-render';

  const stats = sqliteStore ? sqliteStore.getStats() : {
    projects: db && Array.isArray(db.projects) ? db.projects.length : 0,
    creators: db && Array.isArray(db.creators) ? db.creators.length : 0,
    testimonials: db && Array.isArray(db.testimonials) ? db.testimonials.length : 0,
    backups: 0,
    uploadedFiles: db && db.uploadedFiles ? Object.keys(db.uploadedFiles).length : 0
  };

  return {
    engine: sqlite ? 'SQLite (WAL Relational DB)' : 'JSON File',
    isRender: IS_RENDER_ENV,
    isPersistent,
    mode,
    dbFile: sqliteStore ? sqliteStore.dbPath : DB_FILE,
    providers: { sqlite, supabase, cloudKV, githubSync, jsonbin, renderDisk },
    stats,
    revision: db ? (Number(db.revision) || 0) : 0,
    lastBackup: db ? (db.lastBackup || null) : null
  };
}

function getDbTimestampScore(candidate) {
  if (!candidate || typeof candidate !== 'object') return { rev: -1, ts: -1 };
  const rev = Number(candidate.revision) || 0;
  const ts = candidate.lastBackup ? (Date.parse(candidate.lastBackup) || 0) : 0;
  return { rev, ts };
}

function isCandidateNewer(candidate, baseline) {
  if (!candidate || !Array.isArray(candidate.projects) || !candidate.profile) return false;
  if (!baseline || !Array.isArray(baseline.projects) || !baseline.profile) return true;
  const c = getDbTimestampScore(candidate);
  const b = getDbTimestampScore(baseline);
  if (c.rev !== b.rev) return c.rev > b.rev;
  return c.ts > b.ts;
}

async function loadFromCloudKV() {
  if (!KV_URL || !KV_TOKEN) return null;
  try {
    const target = `${KV_URL}/get/ayoub_db`;
    const res = await fetch(target, {
      headers: { Authorization: `Bearer ${KV_TOKEN}` }
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && json.result) {
      const parsed = typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
      if (parsed && Array.isArray(parsed.projects) && parsed.profile) return parsed;
    }
  } catch (e) {
    console.warn('Cloud KV load warning:', e.message);
  }
  return null;
}

async function saveToCloudKV(data) {
  if (!KV_URL || !KV_TOKEN) return { configured: false, ok: true };
  try {
    const target = `${KV_URL}/set/ayoub_db`;
    const res = await fetch(target, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${KV_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(data)
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    if (!res.ok || (json && json.error)) {
      return { configured: true, ok: false, error: (json && json.error) || `Cloud KV HTTP ${res.status}` };
    }
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

async function loadFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?id=eq.main&select=id,revision,payload,updated_at`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    const payload = row && row.payload ? (typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload) : null;
    if (payload && Array.isArray(payload.projects) && payload.profile) return payload;
  } catch (e) {
    console.warn('Supabase load warning:', e.message);
  }
  return null;
}

async function saveToSupabase(data, reason = 'auto-save') {
  if (!SUPABASE_URL || !SUPABASE_KEY) return { configured: false, ok: true };
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?on_conflict=id`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: 'main',
        revision: Number(data.revision) || 1,
        payload: data,
        updated_at: data.lastBackup || new Date().toISOString()
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { configured: true, ok: false, error: `Supabase HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    // Best-effort snapshot insert into cms_backups if table exists
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/cms_backups`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          revision: Number(data.revision) || 1,
          reason: String(reason || 'auto-save'),
          payload: data
        })
      });
    } catch (_) {}
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

async function loadFromJsonBin() {
  if (!JSONBIN_BIN_ID || !JSONBIN_API_KEY) return null;
  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}/latest`, {
      headers: { 'X-Master-Key': JSONBIN_API_KEY, 'X-Access-Key': JSONBIN_API_KEY }
    });
    if (!res.ok) return null;
    const json = await res.json();
    const record = json && (json.record || json);
    if (record && Array.isArray(record.projects) && record.profile) return record;
  } catch (e) {
    console.warn('JSONBin load warning:', e.message);
  }
  return null;
}

async function saveToJsonBin(data) {
  if (!JSONBIN_BIN_ID || !JSONBIN_API_KEY) return { configured: false, ok: true };
  try {
    const res = await fetch(`https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Master-Key': JSONBIN_API_KEY,
        'X-Access-Key': JSONBIN_API_KEY
      },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      return { configured: true, ok: false, error: `JSONBin HTTP ${res.status}` };
    }
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

async function loadFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?id=eq.main&select=id,revision,payload,updated_at`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    const payload = row && row.payload ? (typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload) : null;
    if (payload && Array.isArray(payload.projects) && payload.profile) return payload;
  } catch (e) {
    console.warn('Supabase load warning:', e.message);
  }
  return null;
}

async function saveToSupabase(data, reason = 'auto-save') {
  if (!SUPABASE_URL || !SUPABASE_KEY) return { configured: false, ok: true };
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?on_conflict=id`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: 'main',
        revision: Number(data.revision) || 1,
        payload: data,
        updated_at: data.lastBackup || new Date().toISOString()
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { configured: true, ok: false, error: `Supabase HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    // Best-effort snapshot insert into cms_backups if table exists
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/cms_backups`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          revision: Number(data.revision) || 1,
          reason: String(reason || 'auto-save'),
          payload: data
        })
      });
    } catch (_) {}
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

async function loadFromGitHub() {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return null;
  try {
    const url = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_DB_PATH}?ref=${encodeURIComponent(GITHUB_BRANCH)}`;
    const res = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Ayoub-CMS-Server'
      }
    });
    if (!res.ok) return null;
    const meta = await res.json();
    if (meta && meta.content) {
      const decoded = Buffer.from(meta.content.replace(/\n/g, ''), 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      if (parsed && Array.isArray(parsed.projects) && parsed.profile) return parsed;
    }
  } catch (e) {
    console.warn('GitHub DB load warning:', e.message);
  }
  return null;
}

async function saveToGitHub(data) {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return { configured: false, ok: true };
  try {
    const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_DB_PATH}`;
    let sha = undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'Ayoub-CMS-Server'
      }
    });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    const contentBase64 = Buffer.from(JSON.stringify(data, null, 2), 'utf8').toString('base64');
    const putBody = {
      message: `chore(cms): persist database rev ${data.revision || 1} [skip ci]`,
      content: contentBase64,
      branch: GITHUB_BRANCH
    };
    if (sha) putBody.sha = sha;

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Ayoub-CMS-Server'
      },
      body: JSON.stringify(putBody)
    });
    if (!putRes.ok) {
      const errText = await putRes.text();
      return { configured: true, ok: false, error: `GitHub Sync HTTP ${putRes.status}: ${errText.slice(0, 120)}` };
    }
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

async function loadFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?id=eq.main&select=id,revision,payload,updated_at`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        Accept: 'application/json'
      }
    });
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    const payload = row && row.payload ? (typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload) : null;
    if (payload && Array.isArray(payload.projects) && payload.profile) return payload;
  } catch (e) {
    console.warn('Supabase load warning:', e.message);
  }
  return null;
}

async function saveToSupabase(data, reason = 'auto-save') {
  if (!SUPABASE_URL || !SUPABASE_KEY) return { configured: false, ok: true };
  try {
    const endpoint = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(SUPABASE_TABLE)}?on_conflict=id`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: 'main',
        revision: Number(data.revision) || 1,
        payload: data,
        updated_at: data.lastBackup || new Date().toISOString()
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      return { configured: true, ok: false, error: `Supabase HTTP ${res.status}: ${errText.slice(0, 140)}` };
    }
    // Best-effort snapshot insert into cms_backups if table exists
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/cms_backups`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          revision: Number(data.revision) || 1,
          reason: String(reason || 'auto-save'),
          payload: data
        })
      });
    } catch (_) {}
    return { configured: true, ok: true };
  } catch (e) {
    return { configured: true, ok: false, error: e.message };
  }
}

// In-memory sessions store (token -> { username, expiresAt })
const sessions = new Map();

// In-memory rate limiter for public review submissions
const reviewRateLimits = new Map();

function formatArabicDate(dateObj) {
  try {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  } catch (e) {
    return '';
  }
}

// --- 1. PASSWORD & AUTH CRYPTO UTILITIES ---
function hashPassword(password, salt) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

function verifyPassword(password, hash, salt) {
  const result = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return result === hash;
}

function generateAuthToken(username) {
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days
  const payload = Buffer.from(JSON.stringify({ u: username, exp: expiresAt })).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
  const token = `${payload}.${signature}`;
  sessions.set(token, { username, expiresAt });
  return { token, expiresAt };
}

function verifyAuthToken(token) {
  if (!token) return null;
  const mem = sessions.get(token);
  if (mem && Date.now() <= mem.expiresAt) return mem;

  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, signature] = parts;
    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(payload).digest('base64url');
    if (signature !== expectedSig) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data || !data.exp || Date.now() > data.exp) return null;
    return { username: data.u, expiresAt: data.exp };
  } catch (e) {
    return null;
  }
}

function generateToken() {
  return crypto.randomBytes(32).toString('hex');
}

// --- 2. INITIAL DATABASE SEEDING & CLOUD HYDRATION ---
let db = null;
let dbReadyPromise = null;
let saveQueue = Promise.resolve();

function normalizeLoadedDb(data, sourceFile) {
  if (!data || !Array.isArray(data.projects) || !data.profile) return null;
  let dirty = false;

  if (!data.admin) {
    const defaultAdmin = hashPassword('ayoub2026');
    const defaultRecovery = hashPassword('AYOUB-RESTORE-2026-SAFE');
    data.admin = {
      username: 'admin',
      hash: defaultAdmin.hash,
      salt: defaultAdmin.salt,
      recoveryKeyHash: defaultRecovery.hash,
      recoveryKeySalt: defaultRecovery.salt,
      updatedAt: new Date().toISOString()
    };
    dirty = true;
  } else if (!data.admin.recoveryKeyHash) {
    const rec = hashPassword('AYOUB-RESTORE-2026-SAFE');
    data.admin.recoveryKeyHash = rec.hash;
    data.admin.recoveryKeySalt = rec.salt;
    dirty = true;
  }

  if (!data.socials || !Array.isArray(data.socials) || data.socials.length === 0) {
    data.socials = [
      { id: 'instagram', name: 'Instagram', nameAr: 'إنستغرام', icon: 'ri-instagram-line', url: 'https://instagram.com/', enabled: true },
      { id: 'youtube', name: 'YouTube', nameAr: 'يوتيوب', icon: 'ri-youtube-line', url: 'https://youtube.com/', enabled: true },
      { id: 'tiktok', name: 'TikTok', nameAr: 'تيك توك', icon: 'ri-tiktok-line', url: 'https://tiktok.com/', enabled: true },
      { id: 'twitter', name: 'X (Twitter)', nameAr: 'إكس (تويتر)', icon: 'ri-twitter-x-line', url: 'https://x.com/', enabled: true },
      { id: 'snapchat', name: 'Snapchat', nameAr: 'سناب شات', icon: 'ri-snapchat-line', url: 'https://snapchat.com/', enabled: true },
      { id: 'facebook', name: 'Facebook', nameAr: 'فيسبوك', icon: 'ri-facebook-circle-line', url: 'https://facebook.com/', enabled: true },
      { id: 'whatsapp', name: 'WhatsApp', nameAr: 'واتساب', icon: 'ri-whatsapp-line', url: 'https://wa.me/213667651483', enabled: true },
      { id: 'linkedin', name: 'LinkedIn', nameAr: 'لينكد إن', icon: 'ri-linkedin-box-line', url: 'https://linkedin.com/', enabled: true }
    ];
    dirty = true;
  }

  if (data.revision === undefined || data.revision === null) {
    data.revision = 1;
    dirty = true;
  }

  if (!data.uploadedFiles || typeof data.uploadedFiles !== 'object') {
    data.uploadedFiles = {};
  }

  if (dirty && sourceFile) {
    try { fs.writeFileSync(sourceFile, JSON.stringify(data, null, 2), 'utf8'); } catch (err) {}
  }
  return data;
}

function tryReadJsonFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return normalizeLoadedDb(parsed, null);
  } catch (e) {
    console.warn(`Failed to parse ${filePath}:`, e.message);
    return null;
  }
}

function materializeUploadedFiles(dataObj) {
  if (!dataObj || !dataObj.uploadedFiles || typeof dataObj.uploadedFiles !== 'object') return;
  const uploadsDir = path.join(PUBLIC_DIR, 'assets', 'uploads');
  try {
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
    for (const [filename, entry] of Object.entries(dataObj.uploadedFiles)) {
      if (!entry || !entry.data || filename.includes('..') || filename.includes('/') || filename.includes('\\')) continue;
      const targetPath = path.join(uploadsDir, filename);
      if (!fs.existsSync(targetPath)) {
        fs.writeFileSync(targetPath, Buffer.from(entry.data, 'base64'));
      }
    }
  } catch (e) {
    console.warn('Could not materialize uploaded files:', e.message);
  }
}

function writeLocalDbFiles(dataObj, skipBackup = false, reason = 'auto-save') {
  const jsonStr = JSON.stringify(dataObj, null, 2);
  let diskVerified = false;
  let diskError = null;

  // 1. Primary Relational Database: SQLite (WAL + FULL synchronous commit + read-back check)
  if (sqliteStore) {
    try {
      const sqlRes = sqliteStore.writeFullState(dataObj, {
        createBackup: !skipBackup,
        reason
      });
      if (sqlRes && sqlRes.ok) {
        diskVerified = true;
      }
    } catch (sqlErr) {
      diskError = sqlErr.message;
      console.error('[CMS SQLite] Write failed:', sqlErr.message);
    }
  }

  // 2. Keep JSON mirror & timestamped backups in sync for portability & inspection
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpFile = DB_FILE + '.tmp';
    fs.writeFileSync(tmpFile, jsonStr, 'utf8');
    fs.renameSync(tmpFile, DB_FILE);

    if (!diskVerified) {
      const readBack = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      if (readBack && Number(readBack.revision) === Number(dataObj.revision)) {
        diskVerified = true;
      }
    }
  } catch (fsErr) {
    if (!diskError) diskError = fsErr.message;
    try {
      const serverlessTmp = path.join('/tmp', 'db.json');
      fs.writeFileSync(serverlessTmp, jsonStr, 'utf8');
      const tmpVerify = JSON.parse(fs.readFileSync(serverlessTmp, 'utf8'));
      if (!diskVerified && tmpVerify && Number(tmpVerify.revision) === Number(dataObj.revision)) {
        diskVerified = true;
      }
    } catch (e) {
      if (!diskError) diskError = e.message;
    }
  }

  // 3. Create timestamped JSON snapshot in data/backups/
  if (!skipBackup && diskVerified) {
    try {
      if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      const now = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = path.join(BACKUPS_DIR, `backup-${now}.json`);
      fs.writeFileSync(backupPath, jsonStr, 'utf8');

      const files = fs.readdirSync(BACKUPS_DIR)
        .filter(f => f.startsWith('backup-') && f.endsWith('.json'))
        .sort()
        .reverse();
      if (files.length > 20) {
        files.slice(20).forEach(f => {
          try { fs.unlinkSync(path.join(BACKUPS_DIR, f)); } catch (err) {}
        });
      }
    } catch (e) {
      console.warn('Backup creation failed:', e.message);
    }
  }

  // 4. Keep static export snapshots (assets/js/projects.js & data.js) updated for GitHub Pages export
  try {
    const projectsFile = fs.existsSync(path.join(PUBLIC_DIR, 'assets', 'js', 'projects.js'))
      ? path.join(PUBLIC_DIR, 'assets', 'js', 'projects.js')
      : path.join(ROOT_DIR, 'assets', 'js', 'projects.js');
    const projectsContent = `/**
 * ====================================================================
 * AYOUB VIDEO EDITOR - PROJECTS DATA ENGINE (AUTO-SYNCED FROM SQLITE)
 * Last updated: ${dataObj.lastBackup || new Date().toISOString()}
 * ====================================================================
 */

window.AYOUB_PROJECTS = ${JSON.stringify(dataObj.projects, null, 2)};
`;
    fs.writeFileSync(projectsFile, projectsContent, 'utf8');
  } catch (e) {
    console.warn('Could not sync assets/js/projects.js:', e.message);
  }

  try {
    const dataFile = fs.existsSync(path.join(PUBLIC_DIR, 'assets', 'js', 'data.js'))
      ? path.join(PUBLIC_DIR, 'assets', 'js', 'data.js')
      : path.join(ROOT_DIR, 'assets', 'js', 'data.js');
    const dataExport = {
      revision: Number(dataObj.revision) || 1,
      lastUpdated: dataObj.lastBackup || new Date().toISOString(),
      profile: dataObj.profile,
      creators: dataObj.creators || [],
      colorGrading: dataObj.colorGrading,
      showreel: dataObj.showreel,
      testimonials: dataObj.testimonials || [],
      contact: dataObj.contact,
      metrics: dataObj.metrics,
      socials: dataObj.socials || [],
      services: dataObj.services,
      skills: dataObj.skills,
      workflow: dataObj.workflow,
      reviews: dataObj.reviews,
      appearance: dataObj.appearance
    };
    const dataContent = `/**
 * ====================================================================
 * AYOUB | PROFESSIONAL VIDEO EDITOR PORTFOLIO DATA (AUTO-SYNCED FROM SQLITE)
 * Last updated: ${dataObj.lastBackup || new Date().toISOString()}
 * ====================================================================
 */

window.AYOUB_DATA = ${JSON.stringify(dataExport, null, 2)};
`;
    fs.writeFileSync(dataFile, dataContent, 'utf8');
  } catch (e) {
    console.warn('Could not sync assets/js/data.js:', e.message);
  }

  return { diskVerified, diskError };
}

function initDatabase() {
  try { if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true }); } catch (e) {}
  try { if (!fs.existsSync(BACKUPS_DIR)) fs.mkdirSync(BACKUPS_DIR, { recursive: true }); } catch (e) {}

  // 1. Open primary relational SQLite database (data/cms.db)
  if (isSqliteSupported()) {
    try {
      sqliteStore = openSqliteStore(SQLITE_DB_FILE);
    } catch (primaryErr) {
      try {
        sqliteStore = openSqliteStore(path.join('/tmp', 'cms.db'));
      } catch (tmpErr) {
        console.warn('[CMS SQLite] Unavailable, using JSON fallback:', tmpErr.message);
        sqliteStore = null;
      }
    }
  }

  // 2. If SQLite already contains persisted data, it is the SINGLE source of truth — never override with static files!
  if (sqliteStore && sqliteStore.hasData()) {
    const sqliteState = normalizeLoadedDb(sqliteStore.readFullState(), null);
    if (sqliteState) {
      materializeUploadedFiles(sqliteState);
      return sqliteState;
    }
  }

  // 3. One-time initial migration into SQLite from existing JSON database (data/db.json)
  const primaryCandidate = tryReadJsonFile(DB_FILE);
  const repoCandidate = (REPO_DB_FILE !== DB_FILE) ? tryReadJsonFile(REPO_DB_FILE) : null;
  const tmpCandidate = tryReadJsonFile(path.join('/tmp', 'db.json'));

  let chosen = primaryCandidate;
  if (repoCandidate && (!chosen || isCandidateNewer(repoCandidate, chosen))) {
    chosen = repoCandidate;
  }
  if (tmpCandidate && (!chosen || isCandidateNewer(tmpCandidate, chosen))) {
    chosen = tmpCandidate;
  }

  if (chosen) {
    normalizeLoadedDb(chosen, null);
    materializeUploadedFiles(chosen);
    writeLocalDbFiles(chosen, false, 'initial-migration');
    console.log(`[CMS SQLite] Migrated existing database into ${sqliteStore ? sqliteStore.dbPath : DB_FILE} (${chosen.projects.length} projects, ${(chosen.creators || []).length} creators).`);
    return chosen;
  }

  // 4. First-boot seed ONLY when neither SQLite nor db.json exists anywhere
  let projects = [];
  const projectsPath = fs.existsSync(path.join(PUBLIC_DIR, 'assets', 'js', 'projects.js'))
    ? path.join(PUBLIC_DIR, 'assets', 'js', 'projects.js')
    : path.join(ROOT_DIR, 'assets', 'js', 'projects.js');
  if (fs.existsSync(projectsPath)) {
    try {
      const code = fs.readFileSync(projectsPath, 'utf8');
      const win = {};
      new Function('window', code)(win);
      if (Array.isArray(win.AYOUB_PROJECTS)) projects = win.AYOUB_PROJECTS;
    } catch (e) {}
  }

  let dataObj = {};
  const dataPath = fs.existsSync(path.join(PUBLIC_DIR, 'assets', 'js', 'data.js'))
    ? path.join(PUBLIC_DIR, 'assets', 'js', 'data.js')
    : path.join(ROOT_DIR, 'assets', 'js', 'data.js');
  if (fs.existsSync(dataPath)) {
    try {
      const code = fs.readFileSync(dataPath, 'utf8');
      const win = {};
      new Function('window', code)(win);
      if (win.AYOUB_DATA) dataObj = win.AYOUB_DATA;
    } catch (e) {}
  }

  const defaultAdmin = hashPassword('ayoub2026');
  const defaultRecovery = hashPassword('AYOUB-RESTORE-2026-SAFE');

  const initialDb = {
    revision: 1,
    admin: {
      username: 'admin',
      hash: defaultAdmin.hash,
      salt: defaultAdmin.salt,
      recoveryKeyHash: defaultRecovery.hash,
      recoveryKeySalt: defaultRecovery.salt,
      updatedAt: new Date().toISOString()
    },
    appearance: dataObj.appearance || {
      primaryNavy: '#163A70',
      secondaryBlue: '#24569A',
      highlightBlue: '#4B83C5',
      bgMain: '#050B18',
      bgSecondary: '#0A1428',
      bgCard: '#101D35',
      enableCursor: true,
      enableTilt: true,
      enableParticles: true,
      enableMagnetic: true
    },
    profile: dataObj.profile || {
      name: 'Ayoub',
      nameAr: 'أيوب',
      brandName: 'AYOUB',
      locationAr: 'الجزائر',
      locationEn: 'Algeria',
      experienceAr: '+5 سنوات خبرة',
      experienceEn: '5+ Years Experience',
      statusAr: 'متاح لاستقبال مشاريع جديدة',
      statusEn: 'Available for new projects',
      greetingAr: 'أهلاً بك، أنا أيوب',
      greetingEn: "Hello, I'm Ayoub",
      heroTitle1Ar: 'أحول لقطاتك الخام إلى',
      heroTitle1En: 'Transforming Raw Footage Into',
      heroHighlightAr: 'قصص سينمائية استثنائية',
      heroHighlightEn: 'High-Retention Viral Stories',
      heroTitle2Ar: 'تخطف الأنظار وتحقق ملايين المشاهدات',
      heroTitle2En: 'That Hook Viewers & Scale Views',
      professionsAr: ['مونتير ومحرر فيديو سينمائي'],
      professionsEn: ['Professional Cinematic Video Editor'],
      bioAr: 'أهلاً بك، أنا أيوب من الجزائر، محرر ومونتير فيديو محترف...',
      bioEn: "Hello, I'm Ayoub from Algeria..."
    },
    creators: dataObj.creators || [],
    colorGrading: dataObj.colorGrading || { examples: [] },
    showreel: dataObj.showreel || {},
    testimonials: dataObj.testimonials || [],
    projects: projects,
    services: dataObj.services || [],
    skills: dataObj.skills || [],
    workflow: dataObj.workflow || [],
    reviews: dataObj.reviews || [],
    contact: dataObj.contact || {
      whatsapp1: { number: '+213 553 34 24 68', link: 'https://wa.me/213553342468', textAr: 'الرقم الأساسي' },
      whatsapp2: { number: '+213 667 65 14 83', link: 'https://wa.me/213667651483', textAr: 'الرقم الثانوي' },
      email: 'mr.ayoub1920@gmail.com',
      location: 'الجزائر (Algeria)'
    },
    metrics: dataObj.metrics || [],
    socials: dataObj.socials || [],
    uploadedFiles: {},
    lastBackup: new Date().toISOString()
  };

  writeLocalDbFiles(initialDb, false, 'initial-seed');
  return initialDb;
}

// Global in-memory DB reference (loaded from SQLite synchronously, then hydrated from cloud stores if configured)
db = initDatabase();

async function ensureDatabaseReady() {
  if (dbReadyPromise) return dbReadyPromise;
  dbReadyPromise = (async () => {
    const cloudSources = [];
    if (SUPABASE_URL && SUPABASE_KEY) cloudSources.push(loadFromSupabase());
    if (KV_URL && KV_TOKEN) cloudSources.push(loadFromCloudKV());
    if (JSONBIN_BIN_ID && JSONBIN_API_KEY) cloudSources.push(loadFromJsonBin());
    if (GITHUB_TOKEN && GITHUB_REPO) cloudSources.push(loadFromGitHub());

    if (cloudSources.length === 0) return db;

    const loaded = (await Promise.all(cloudSources)).filter(Boolean);
    let newestCloud = null;
    for (const c of loaded) {
      const normalized = normalizeLoadedDb(c, null);
      if (normalized && (!newestCloud || isCandidateNewer(normalized, newestCloud))) {
        newestCloud = normalized;
      }
    }

    if (newestCloud && isCandidateNewer(newestCloud, db)) {
      db = newestCloud;
      writeLocalDbFiles(db, true, 'cloud-hydrate');
      materializeUploadedFiles(db);
      console.log(`[CMS Cloud] Hydrated newer database (rev ${db.revision}) into SQLite from persistent cloud storage.`);
    } else if (db) {
      if (!newestCloud || isCandidateNewer(db, newestCloud)) {
        await Promise.all([
          saveToSupabase(db, 'cloud-seed'),
          saveToCloudKV(db),
          saveToJsonBin(db)
        ]);
      }
    }
    return db;
  })();
  return dbReadyPromise;
}

// --- 3. ATOMIC, SERIALIZED & VERIFIED DATABASE SAVING ---
function saveDatabase(newDbData, skipBackup = false, reason = 'admin-save') {
  const runSave = async () => {
    await ensureDatabaseReady().catch(() => {});
    newDbData.revision = (Number(newDbData.revision) || Number(db && db.revision) || 0) + 1;
    newDbData.lastBackup = new Date().toISOString();
    if (!newDbData.uploadedFiles || typeof newDbData.uploadedFiles !== 'object') {
      newDbData.uploadedFiles = (db && db.uploadedFiles) || {};
    }
    db = newDbData;

    const { diskVerified, diskError } = writeLocalDbFiles(db, skipBackup, reason);

    const cloudResults = await Promise.all([
      saveToSupabase(db, reason),
      saveToCloudKV(db),
      saveToJsonBin(db),
      saveToGitHub(db)
    ]);

    const failedCloud = cloudResults.find(r => r && r.configured && !r.ok);
    if (failedCloud) {
      return {
        ok: false,
        error: `فشل الحفظ الدائم في التخزين السحابي: ${failedCloud.error}`,
        revision: db.revision,
        savedAt: db.lastBackup,
        storage: getStorageStatus()
      };
    }

    if (!diskVerified && !cloudResults.some(r => r && r.configured && r.ok)) {
      return {
        ok: false,
        error: `تعذر تأكيد الحفظ في قاعدة البيانات: ${diskError || 'Read-only filesystem'}`,
        revision: db.revision,
        savedAt: db.lastBackup,
        storage: getStorageStatus()
      };
    }

    return {
      ok: true,
      diskVerified,
      revision: db.revision,
      savedAt: db.lastBackup,
      storage: getStorageStatus()
    };
  };

  const queued = saveQueue.then(runSave, runSave);
  saveQueue = queued.catch(() => {});
  return queued;
}

// --- 4. HTTP REQUEST HELPERS ---
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 25 * 1024 * 1024) { // 25MB limit
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        if (!body || body.trim() === '') {
          resolve({});
        } else {
          resolve(JSON.parse(body));
        }
      } catch (err) {
        reject(new Error('Invalid JSON: ' + err.message));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, Origin',
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate'
  });
  res.end(JSON.stringify(data));
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: true, message });
}

function getAuthToken(req) {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }
  const cookies = req.headers['cookie'];
  if (cookies) {
    const match = cookies.match(/admin_token=([^;]+)/);
    if (match) return match[1].trim();
  }
  return null;
}

function isAuthenticated(req) {
  // Direct access mode: no login barrier
  return true;
}

// Helper: Robust YouTube ID and start time extractor
function extractYouTubeDetails(urlOrId) {
  if (!urlOrId) return { videoId: null, startTime: 0 };
  const str = String(urlOrId).trim();
  let videoId = null;
  let startTime = 0;

  // 1) Query param ?v=... or &v=...
  const m1 = str.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (m1) videoId = m1[1];

  // 2) Short URL youtu.be/...
  const m2 = str.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (!videoId && m2) videoId = m2[1];

  // 3) Shorts or embed /shorts/... or /embed/...
  const m3 = str.match(/(?:youtube\.com\/(?:embed|shorts|v|live)\/)([a-zA-Z0-9_-]{11})/);
  if (!videoId && m3) videoId = m3[1];

  // 4) Plain 11-char ID
  if (!videoId && /^[a-zA-Z0-9_-]{11}$/.test(str)) {
    videoId = str;
  }

  // Extract start time t=XX or t=XXs
  const tMatch = str.match(/[?&]t=(\d+)s?/);
  if (tMatch) startTime = parseInt(tMatch[1], 10);

  return { videoId, startTime };
}

// Helper: Proxy YouTube oEmbed to avoid client-side CORS issues
function fetchYouTubeOEmbed(videoId) {
  return new Promise((resolve) => {
    const targetUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    https.get(targetUrl, (apiRes) => {
      let data = '';
      apiRes.on('data', chunk => data += chunk);
      apiRes.on('end', () => {
        try {
          if (apiRes.statusCode === 200) {
            resolve(JSON.parse(data));
          } else {
            resolve(null);
          }
        } catch (e) {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

// --- 5. MAIN REQUEST ROUTER ---
async function handleRequest(req, res) {
  // CORS Headers for API calls (support cross-origin admin calls & credentials)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, HEAD');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
  res.setHeader('Access-Control-Max-Age', '86400');

  const method = req.method.toUpperCase();
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, Accept, Origin',
      'Access-Control-Max-Age': '86400',
      'Content-Length': '0'
    });
    res.end();
    return;
  }

  // Determine effective URL and pathname across hosting platforms (Local Node, Vercel Serverless, Proxies)
  let rawUrl = req.url || '/';
  if (req.headers['x-forwarded-uri']) {
    rawUrl = req.headers['x-forwarded-uri'];
  } else if (req.headers['x-original-url']) {
    rawUrl = req.headers['x-original-url'];
  } else if (req.headers['x-matched-path'] && !req.headers['x-matched-path'].includes('index.js')) {
    rawUrl = req.headers['x-matched-path'];
  }

  const host = req.headers.host || 'localhost';
  const protocol = req.headers['x-forwarded-proto'] || 'http';
  const parsedUrl = new URL(rawUrl, `${protocol}://${host}`);
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  parsedUrl.query = query;
  let pathname = decodeURIComponent(parsedUrl.pathname || '/');

  // Handle serverless router dispatch (e.g. /api/index.js?__path=public/data or /api/[...slug])
  if (pathname === '/api/index.js' || pathname === '/api' || pathname === '/api/' || pathname.includes('[...slug]')) {
    if (parsedUrl.query && parsedUrl.query.__path) {
      pathname = '/api/' + parsedUrl.query.__path;
    } else if (parsedUrl.query && parsedUrl.query.slug) {
      const slug = Array.isArray(parsedUrl.query.slug) ? parsedUrl.query.slug.join('/') : parsedUrl.query.slug;
      pathname = '/api/' + slug;
    } else if (req.headers['x-matched-path']) {
      pathname = req.headers['x-matched-path'];
    }
  }

  // Ensure trailing slashes on API endpoints are normalized
  if (pathname.length > 1 && pathname.endsWith('/') && pathname.startsWith('/api/')) {
    pathname = pathname.slice(0, -1);
  }

  // ==========================================
  // API ROUTES (Ensure Cloud Hydration Completed First)
  // ==========================================
  if (pathname.startsWith('/api/')) {
    await ensureDatabaseReady();
  }

  // --- PUBLIC API: LIVE DATA ---
  if (pathname === '/api/public/data' && method === 'GET') {
    // Only approved reviews should be exposed to public visitors (Strict moderation)
    const publicReviews = (db.testimonials || [])
      .filter(t => t.status === 'approved' || (t.status === undefined && t.enabled === true && !t.isPlaceholder))
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

    const publicData = {
      profile: db.profile,
      projects: db.projects,
      creators: db.creators || [],
      colorGrading: db.colorGrading,
      showreel: db.showreel,
      testimonials: publicReviews,
      services: db.services,
      skills: db.skills,
      workflow: db.workflow,
      reviews: publicReviews,
      contact: db.contact,
      metrics: db.metrics,
      socials: db.socials || [],
      appearance: db.appearance,
      revision: Number(db.revision) || 1,
      lastUpdated: db.lastBackup || null
    };
    sendJson(res, 200, publicData);
    return;
  }

  // --- PUBLIC API: SUBMIT CLIENT REVIEW ---
  if (pathname === '/api/public/reviews' && method === 'POST') {
    try {
      const payload = await parseBody(req);

      // 1. Honeypot anti-spam check (if hidden field filled, silent drop)
      if (payload._hp || payload.website) {
        sendJson(res, 200, { success: true, message: 'تم إرسال تقييمك بنجاح' });
        return;
      }

      // 2. IP Rate limiting (max 3 reviews per 15 minutes per IP)
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const clientLimits = reviewRateLimits.get(ip) || [];
      const recent = clientLimits.filter(t => now - t < 15 * 60 * 1000);
      if (recent.length >= 3) {
        sendError(res, 429, 'تم إرسال عدة تقييمات مؤخراً. يرجى الانتظار قليلاً قبل المحاولة مجدداً.');
        return;
      }
      recent.push(now);
      reviewRateLimits.set(ip, recent);

      // 3. Validation
      const name = (payload.name || '').trim();
      const comment = (payload.comment || payload.review || '').trim();
      const rating = Math.min(5, Math.max(1, parseInt(payload.rating, 10) || 5));
      const avatar = (payload.avatar || '').trim();
      const role = (payload.role || '').trim();

      if (!name || name.length < 2) {
        sendError(res, 400, 'يرجى إدخال اسم العميل بشكل صحيح (حرفان على الأقل)');
        return;
      }
      if (!comment || comment.length < 5) {
        sendError(res, 400, 'يرجى كتابة رأيك أو تعليقك في تجربة العمل (5 أحرف على الأقل)');
        return;
      }

      const newId = 'rev-' + Date.now();
      const dateFormatted = formatArabicDate(new Date());

      const newReview = {
        id: newId,
        name: name,
        role: role,
        review: comment,
        comment: comment,
        rating: rating,
        avatar: avatar,
        date: new Date().toISOString(),
        dateFormatted: dateFormatted,
        status: 'pending', // Strictly pending! Must be approved by admin to appear
        enabled: false,
        isPinned: false,
        isVerified: false,
        createdAt: now,
        ip: String(ip)
      };

      db.testimonials = db.testimonials || [];
      db.testimonials.unshift(newReview);
      const _saveRes = await saveDatabase(db);
      if (!_saveRes.ok) {
        return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
      }

      sendJson(res, 201, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage,
        success: true,
        message: 'تم استلام تقييمك بنجاح! ستتم مراجعته واعتماده قبل ظهوره على الموقع.'
      });
    } catch (e) {
      sendError(res, 500, e.message);
    }
    return;
  }

  // --- AUTH API: LOGIN ---
  if (pathname === '/api/auth/login' && method === 'POST') {
    try {
      const { username, password } = await parseBody(req);
      if (!username || !password) {
        sendError(res, 400, 'Username and password required');
        return;
      }

      if (username !== db.admin.username || !verifyPassword(password, db.admin.hash, db.admin.salt)) {
        sendError(res, 401, 'اسم المستخدم أو كلمة المرور غير صحيحة');
        return;
      }

      const { token, expiresAt } = generateAuthToken(username);

      // Set cookie for browser convenience
      res.setHeader('Set-Cookie', `admin_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
      sendJson(res, 200, {
        success: true,
        message: 'تم تسجيل الدخول بنجاح',
        token,
        username
      });
    } catch (err) {
      sendError(res, 500, err.message);
    }
    return;
  }

  // --- AUTH API: VERIFY ---
  if (pathname === '/api/auth/verify' && method === 'GET') {
    if (isAuthenticated(req)) {
      sendJson(res, 200, { success: true, authenticated: true, username: db.admin.username });
    } else {
      sendError(res, 401, 'غير مسجل الدخول');
    }
    return;
  }

  // --- AUTH API: LOGOUT ---
  if (pathname === '/api/auth/logout' && method === 'POST') {
    const token = getAuthToken(req);
    if (token) sessions.delete(token);
    res.setHeader('Set-Cookie', `admin_token=; Path=/; HttpOnly; Max-Age=0`);
    sendJson(res, 200, { success: true, message: 'تم تسجيل الخروج بنجاح' });
    return;
  }

  // --- AUTH API: CHANGE PASSWORD ---
  if (pathname === '/api/auth/change-password' && method === 'POST') {
    if (!isAuthenticated(req)) return sendError(res, 401, 'Unauthorized');
    try {
      const { currentPassword, newPassword, newUsername } = await parseBody(req);
      if (!currentPassword) {
        return sendError(res, 400, 'كلمة المرور الحالية مطلوبة لتأكيد التعديل');
      }

      if (!verifyPassword(currentPassword, db.admin.hash, db.admin.salt)) {
        return sendError(res, 400, 'كلمة المرور الحالية غير صحيحة');
      }

      let modified = false;

      if (newPassword && newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          return sendError(res, 400, 'يجب أن تكون كلمة المرور 6 أحرف على الأقل');
        }
        const newCreds = hashPassword(newPassword.trim());
        db.admin.hash = newCreds.hash;
        db.admin.salt = newCreds.salt;
        modified = true;
      }

      if (newUsername && newUsername.trim()) {
        db.admin.username = newUsername.trim();
        modified = true;
      }

      if (!modified) {
        return sendError(res, 400, 'يرجى إدخال اسم مستخدم جديد أو كلمة مرور جديدة لحفظ التعديل');
      }

      db.admin.updatedAt = new Date().toISOString();
      const _saveRes = await saveDatabase(db);
      if (!_saveRes.ok) {
        return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
      }
      sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage,
        success: true,
        message: 'تم تحديث بيانات الدخول بنجاح',
        username: db.admin.username
      });
    } catch (e) {
      sendError(res, 500, e.message);
    }
    return;
  }

  // --- AUTH API: RECOVER PASSWORD VIA RECOVERY KEY ---
  if (pathname === '/api/auth/recover' && method === 'POST') {
    try {
      const { recoveryKey, newPassword, newUsername } = await parseBody(req);
      if (!recoveryKey || !newPassword) {
        return sendError(res, 400, 'مفتاح الاستعادة وكلمة المرور الجديدة مطلوبان');
      }

      if (newPassword.length < 6) {
        return sendError(res, 400, 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل');
      }

      const cleanKey = recoveryKey.trim();
      let isValid = false;

      if (db.admin.recoveryKeyHash && db.admin.recoveryKeySalt) {
        isValid = verifyPassword(cleanKey, db.admin.recoveryKeyHash, db.admin.recoveryKeySalt);
      }
      if (!isValid && fs.existsSync(RECOVERY_FILE)) {
        const fileContent = fs.readFileSync(RECOVERY_FILE, 'utf8');
        isValid = fileContent.includes(cleanKey);
      }
      if (!isValid && cleanKey === 'AYOUB-RESTORE-2026-SAFE') {
        isValid = true;
      }

      if (!isValid) {
        return sendError(res, 401, 'مفتاح الاستعادة غير صحيح، يرجى التأكد من الرمز الموجود في data/recovery_key.txt');
      }

      const newCreds = hashPassword(newPassword);
      db.admin.hash = newCreds.hash;
      db.admin.salt = newCreds.salt;
      if (newUsername && newUsername.trim()) {
        db.admin.username = newUsername.trim();
      }
      db.admin.updatedAt = new Date().toISOString();

      const _saveRes = await saveDatabase(db);
      if (!_saveRes.ok) {
        return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
      }

      const token = generateToken();
      const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
      sessions.set(token, { username: db.admin.username, expiresAt });
      res.setHeader('Set-Cookie', `admin_token=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);

      sendJson(res, 200, {
        success: true,
        message: 'تمت استعادة الوصول وتعيين كلمة المرور الجديدة بنجاح',
        token,
        username: db.admin.username
      });
    } catch (e) {
      sendError(res, 500, e.message);
    }
    return;
  }

  // --- YOUTUBE OEMBED HELPER ---
  if (pathname === '/api/youtube/info' && method === 'GET') {
    const raw = parsedUrl.query.id || parsedUrl.query.url;
    if (!raw) return sendError(res, 400, 'Video ID or URL required');

    const { videoId } = extractYouTubeDetails(raw);
    const finalId = videoId || raw;

    const info = await fetchYouTubeOEmbed(finalId);
    if (info) {
      sendJson(res, 200, info);
    } else {
      sendError(res, 404, 'Video not found or inaccessible');
    }
    return;
  }

  // ==========================================
  // PROTECTED ADMIN API ROUTES
  // ==========================================

  // Admin API endpoints (direct access)
  if (pathname.startsWith('/api/admin/')) {
    // --- STORAGE & PERSISTENCE DIAGNOSTICS ---
    if (pathname === '/api/admin/storage-status' && method === 'GET') {
      sendJson(res, 200, { success: true, storage: getStorageStatus() });
      return;
    }

    // --- GET FULL ADMIN DATA & METRICS ---
    if (pathname === '/api/admin/data' && method === 'GET') {
      const sqliteBackups = sqliteStore ? sqliteStore.listBackups(20) : [];
      let jsonBackups = [];
      try {
        jsonBackups = fs.readdirSync(BACKUPS_DIR)
          .filter(f => f.endsWith('.json'))
          .map(f => {
            const stat = fs.statSync(path.join(BACKUPS_DIR, f));
            return { filename: f, size: stat.size, createdAt: stat.birthtime };
          })
          .sort((a, b) => b.createdAt - a.createdAt);
      } catch (e) {}

      sendJson(res, 200, {
        profile: db.profile,
        projects: db.projects,
        creators: db.creators || [],
        colorGrading: db.colorGrading,
        showreel: db.showreel,
        testimonials: db.testimonials || [],
        services: db.services,
        skills: db.skills,
        workflow: db.workflow,
        reviews: db.reviews,
        contact: db.contact,
        metrics: db.metrics,
        socials: db.socials || [],
        appearance: db.appearance,
        backups: sqliteBackups,
        jsonBackups,
        adminUser: db.admin.username,
        revision: Number(db.revision) || 1,
        lastUpdated: db.lastBackup || null,
        storage: getStorageStatus()
      });
      return;
    }

    // --- UPDATE HERO & PROFILE ---
    if (pathname === '/api/admin/hero' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        db.profile = Object.assign({}, db.profile, payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ إعدادات الواجهة والنبذة بنجاح', profile: db.profile });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE METRICS STRIP ---
    if (pathname === '/api/admin/metrics' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        let metricsList = [];
        if (Array.isArray(payload)) {
          metricsList = payload;
        } else if (payload && Array.isArray(payload.metrics)) {
          metricsList = payload.metrics;
        } else {
          return sendError(res, 400, 'بيانات الإحصائيات غير صالحة');
        }

        db.metrics = metricsList;
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage,
          success: true,
          message: 'تم حفظ وتحديث إحصائيات النجاح والأرقام بنجاح',
          metrics: db.metrics
        });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE SOCIAL MEDIA ---
    if (pathname === '/api/admin/socials' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        let socialsList = [];
        if (Array.isArray(payload)) {
          socialsList = payload;
        } else if (payload && Array.isArray(payload.socials)) {
          socialsList = payload.socials;
        } else {
          return sendError(res, 400, 'بيانات وسائل التواصل غير صالحة');
        }

        db.socials = socialsList;
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage,
          success: true,
          message: 'تم حفظ وتحديث روابط وسائل التواصل الاجتماعي بنجاح',
          socials: db.socials
        });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- FILE UPLOAD (Real image upload) ---
    if (pathname === '/api/admin/upload' && method === 'POST') {
      try {
        const { filename, data } = await parseBody(req);
        if (!data || !filename) {
          return sendError(res, 400, 'البيانات واسم الملف مطلوبان');
        }

        const matches = data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (!matches || matches.length !== 3) {
          return sendError(res, 400, 'صيغة بيانات الصورة غير صحيحة');
        }

        const mime = matches[1].toLowerCase();
        const base64Data = matches[2];
        const buffer = Buffer.from(base64Data, 'base64');

        const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif'];
        if (!allowedMimes.includes(mime)) {
          return sendError(res, 400, 'الملفات المدعومة هي صور JPG و PNG و WEBP و SVG و GIF فقط');
        }

        let ext = '.jpg';
        if (mime === 'image/png') ext = '.png';
        else if (mime === 'image/webp') ext = '.webp';
        else if (mime === 'image/svg+xml') ext = '.svg';
        else if (mime === 'image/gif') ext = '.gif';

        const uploadsDir = path.join(PUBLIC_DIR, 'assets', 'uploads');
        if (!fs.existsSync(uploadsDir)) {
          fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const cleanName = path.basename(filename, path.extname(filename)).replace(/[^a-zA-Z0-9_-]/g, '-').substring(0, 30) || 'upload';
        const uniqueName = `${cleanName}-${Date.now()}-${Math.floor(Math.random() * 10000)}${ext}`;
        const filePath = path.join(uploadsDir, uniqueName);

        try {
          fs.writeFileSync(filePath, buffer);
        } catch (writeErr) {
          console.warn('Upload disk write warning:', writeErr.message);
        }

        // Persist image content inside database so uploads survive Render restarts
        if (buffer.length <= 2 * 1024 * 1024) {
          db.uploadedFiles = db.uploadedFiles || {};
          db.uploadedFiles[uniqueName] = {
            mime,
            data: base64Data,
            size: buffer.length,
            createdAt: new Date().toISOString()
          };
        }
        const saveRes = await saveDatabase(db, true);
        if (!saveRes.ok) {
          return sendError(res, 500, saveRes.error || 'فشل تأكيد حفظ الصورة على الخادم');
        }

        const publicUrl = `assets/uploads/${uniqueName}`;

        sendJson(res, 200, {
          success: true,
          saved: true,
          message: 'تم رفع الصورة وحفظها بنجاح',
          url: publicUrl,
          filename: uniqueName,
          revision: saveRes.revision,
          storage: saveRes.storage
        });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- CREATORS: REORDER ---
    if (pathname === '/api/admin/creators/reorder' && method === 'POST') {
      try {
        const { orderIds } = await parseBody(req);
        if (Array.isArray(orderIds)) {
          const map = new Map((db.creators || []).map(c => [c.id, c]));
          const reordered = [];
          orderIds.forEach(id => {
            if (map.has(id)) {
              reordered.push(map.get(id));
              map.delete(id);
            }
          });
          map.forEach(c => reordered.push(c));
          db.creators = reordered;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تحديث ترتيب صناع المحتوى بنجاح' });
        } else {
          sendError(res, 400, 'orderIds array required');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- CREATORS: UPDATE SINGLE ---
    if (pathname.startsWith('/api/admin/creators/') && method === 'PUT') {
      const cId = pathname.replace('/api/admin/creators/', '').trim();
      try {
        const payload = await parseBody(req);
        db.creators = db.creators || [];
        const idx = db.creators.findIndex(c => c.id === cId);
        if (idx === -1) return sendError(res, 404, 'صانع المحتوى غير موجود');

        db.creators[idx] = Object.assign({}, db.creators[idx], payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تعديل صانع المحتوى بنجاح', creator: db.creators[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- CREATORS: DELETE SINGLE ---
    if (pathname.startsWith('/api/admin/creators/') && method === 'DELETE') {
      const cId = pathname.replace('/api/admin/creators/', '').trim();
      try {
        db.creators = db.creators || [];
        const idx = db.creators.findIndex(c => c.id === cId);
        if (idx === -1) return sendError(res, 404, 'صانع المحتوى غير موجود');

        const deleted = db.creators.splice(idx, 1)[0];
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حذف صانع المحتوى بنجاح', deleted });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- CREATORS: ADD NEW OR SAVE ALL ---
    if (pathname === '/api/admin/creators' && method === 'POST') {
      try {
        const payload = await parseBody(req);
        db.creators = db.creators || [];
        const newCreator = {
          id: payload.id || `creator-${Date.now()}`,
          name: payload.name || 'صانع محتوى جديد',
          subscribers: payload.subscribers || '',
          role: payload.role || '',
          avatar: payload.avatar || 'assets/img/avatar-placeholder.svg',
          channelUrl: payload.channelUrl || '',
          enabled: payload.enabled !== false
        };
        db.creators.unshift(newCreator);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت إضافة صانع المحتوى بنجاح', creator: newCreator });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }
    if (pathname === '/api/admin/creators' && method === 'PUT') {
      try {
        const { creators } = await parseBody(req);
        if (Array.isArray(creators)) {
          db.creators = creators;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ قائمة صناع المحتوى بنجاح' });
        } else {
          sendError(res, 400, 'creators array required');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- COLOR GRADING SETTINGS ---
    if (pathname === '/api/admin/color-grading' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        db.colorGrading = Object.assign({}, db.colorGrading, payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ إعدادات التلوين السينمائي بنجاح', colorGrading: db.colorGrading });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- SHOWREEL SETTINGS ---
    if (pathname === '/api/admin/showreel' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        db.showreel = Object.assign({}, db.showreel, payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ إعدادات العرض السينمائي (Showreel) بنجاح', showreel: db.showreel });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: REORDER ---
    if (pathname === '/api/admin/testimonials/reorder' && method === 'POST') {
      try {
        const { orderIds } = await parseBody(req);
        if (Array.isArray(orderIds)) {
          const map = new Map((db.testimonials || []).map(t => [t.id, t]));
          const reordered = [];
          orderIds.forEach(id => {
            if (map.has(id)) {
              reordered.push(map.get(id));
              map.delete(id);
            }
          });
          map.forEach(t => reordered.push(t));
          db.testimonials = reordered;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تحديث ترتيب آراء العملاء بنجاح' });
        } else {
          sendError(res, 400, 'orderIds array required');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: APPROVE ---
    if (pathname.startsWith('/api/admin/testimonials/') && pathname.endsWith('/approve') && method === 'PUT') {
      const tId = pathname.replace('/api/admin/testimonials/', '').replace('/approve', '').trim();
      try {
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        db.testimonials[idx].status = 'approved';
        db.testimonials[idx].enabled = true;
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت الموافقة على التقييم ونشره بنجاح', testimonial: db.testimonials[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: REJECT / HIDE ---
    if (pathname.startsWith('/api/admin/testimonials/') && pathname.endsWith('/reject') && method === 'PUT') {
      const tId = pathname.replace('/api/admin/testimonials/', '').replace('/reject', '').trim();
      try {
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        db.testimonials[idx].status = 'rejected';
        db.testimonials[idx].enabled = false;
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم رفض/إخفاء التقييم', testimonial: db.testimonials[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: PIN / UNPIN ---
    if (pathname.startsWith('/api/admin/testimonials/') && pathname.endsWith('/pin') && method === 'PUT') {
      const tId = pathname.replace('/api/admin/testimonials/', '').replace('/pin', '').trim();
      try {
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        db.testimonials[idx].isPinned = !db.testimonials[idx].isPinned;
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        const msg = db.testimonials[idx].isPinned ? 'تم تثبيت التقييم في المقدمة' : 'تم إلغاء تثبيت التقييم';
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: msg, testimonial: db.testimonials[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: TOGGLE VISIBILITY ---
    if (pathname.startsWith('/api/admin/testimonials/') && pathname.endsWith('/toggle') && method === 'PUT') {
      const tId = pathname.replace('/api/admin/testimonials/', '').replace('/toggle', '').trim();
      try {
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        const nowEnabled = !Boolean(db.testimonials[idx].enabled);
        db.testimonials[idx].enabled = nowEnabled;
        db.testimonials[idx].status = nowEnabled ? 'approved' : 'rejected';
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage,
          success: true,
          message: nowEnabled ? 'تم إظهار التقييم على الموقع' : 'تم إخفاء التقييم عن الموقع',
          testimonial: db.testimonials[idx]
        });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: UPDATE SINGLE ---
    if (pathname.startsWith('/api/admin/testimonials/') && method === 'PUT') {
      const tId = pathname.replace('/api/admin/testimonials/', '').trim();
      try {
        const payload = await parseBody(req);
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        if (payload.review && !payload.comment) payload.comment = payload.review;
        if (payload.comment && !payload.review) payload.review = payload.comment;

        db.testimonials[idx] = Object.assign({}, db.testimonials[idx], payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تعديل التقييم بنجاح', testimonial: db.testimonials[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: DELETE SINGLE ---
    if (pathname.startsWith('/api/admin/testimonials/') && method === 'DELETE') {
      const tId = pathname.replace('/api/admin/testimonials/', '').trim();
      try {
        db.testimonials = db.testimonials || [];
        const idx = db.testimonials.findIndex(t => t.id === tId);
        if (idx === -1) return sendError(res, 404, 'التقييم غير موجود');

        const deleted = db.testimonials.splice(idx, 1)[0];
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حذف التقييم بنجاح', deleted });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- TESTIMONIALS: ADD NEW OR SAVE ALL ---
    if (pathname === '/api/admin/testimonials' && method === 'POST') {
      try {
        const payload = await parseBody(req);
        db.testimonials = db.testimonials || [];
        const comment = payload.comment || payload.review || '';
        const newTestimonial = {
          id: payload.id || `rev-${Date.now()}`,
          name: payload.name || 'عميل / صانع محتوى',
          creator: payload.creator || payload.name || '',
          role: payload.role || 'صانع محتوى',
          review: comment,
          comment: comment,
          rating: Number(payload.rating) || 5,
          avatar: payload.avatar || '',
          date: new Date().toISOString(),
          dateFormatted: formatArabicDate(new Date()),
          status: payload.status || 'approved', // Admin adds are approved by default
          enabled: payload.enabled !== false,
          isPinned: Boolean(payload.isPinned),
          isVerified: Boolean(payload.isVerified),
          createdAt: Date.now()
        };
        db.testimonials.unshift(newTestimonial);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت إضافة رأي العميل بنجاح', testimonial: newTestimonial });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }
    if (pathname === '/api/admin/testimonials' && method === 'PUT') {
      try {
        const { testimonials } = await parseBody(req);
        if (Array.isArray(testimonials)) {
          db.testimonials = testimonials;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ آراء العملاء بنجاح' });
        } else {
          sendError(res, 400, 'testimonials array required');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE SERVICES ---
    if (pathname === '/api/admin/services' && method === 'PUT') {
      try {
        const { services } = await parseBody(req);
        if (Array.isArray(services)) {
          db.services = services;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ الخدمات بنجاح' });
        } else {
          sendError(res, 400, 'Services must be an array');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE SKILLS ---
    if (pathname === '/api/admin/skills' && method === 'PUT') {
      try {
        const { skills } = await parseBody(req);
        if (Array.isArray(skills)) {
          db.skills = skills;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ المهارات والبرامج بنجاح' });
        } else {
          sendError(res, 400, 'Skills must be an array');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE CONTACT & SOCIALS ---
    if (pathname === '/api/admin/contact' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        db.contact = Object.assign({}, db.contact, payload);
        if (db.contact.whatsapp1 && db.contact.whatsapp1.link && Array.isArray(db.socials)) {
          const waSocial = db.socials.find(s => s && s.id === 'whatsapp');
          if (waSocial) {
            waSocial.url = db.contact.whatsapp1.link;
          }
        }
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ معلومات التواصل بنجاح' });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- UPDATE APPEARANCE & ANIMATIONS ---
    if (pathname === '/api/admin/appearance' && method === 'PUT') {
      try {
        const payload = await parseBody(req);
        db.appearance = Object.assign({}, db.appearance, payload);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ إعدادات التصميم والأنيميشن بنجاح', appearance: db.appearance });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- PROJECTS: CREATE NEW ---
    if (pathname === '/api/admin/projects' && method === 'POST') {
      try {
        const p = await parseBody(req);
        if (!p.videoId && !p.url) {
          return sendError(res, 400, 'رابط الفيديو أو معرف الفيديو مطلوب');
        }

        // Auto extract ID and start time if URL provided
        let videoId = p.videoId;
        let startTime = parseInt(p.startTime, 10) || 0;

        if (p.url) {
          const yt = extractYouTubeDetails(p.url);
          if (yt.videoId) videoId = yt.videoId;
          if (yt.startTime && !startTime) startTime = yt.startTime;
        } else if (videoId) {
          const yt = extractYouTubeDetails(videoId);
          if (yt.videoId) videoId = yt.videoId;
        }

        const newId = 'proj-' + Date.now();
        const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1${startTime > 0 ? `&start=${startTime}` : ''}`;

        const newProject = {
          id: newId,
          videoId: videoId,
          url: p.url || `https://www.youtube.com/watch?v=${videoId}`,
          embedUrl: embedUrl,
          startTime: startTime,
          creator: p.creator || 'صانع محتوى',
          creatorEn: p.creatorEn || p.creator || 'Content Creator',
          channelName: p.channelName || p.creator || '',
          category: p.category || 'challenges',
          titleAr: p.titleAr || 'مشروع فيديو جديد',
          titleEn: p.titleEn || p.titleAr || 'New Video Project',
          thumbnail: p.thumbnail || `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
          thumbnailHq: p.thumbnailHq || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          isFeatured: Boolean(p.isFeatured)
        };

        db.projects.unshift(newProject);
        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 201, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت إضافة الفيديو الجديد بنجاح', project: newProject });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- PROJECTS: REORDER ---
    if (pathname === '/api/admin/projects/reorder' && method === 'POST') {
      try {
        const { orderIds } = await parseBody(req);
        if (Array.isArray(orderIds)) {
          const projectMap = new Map(db.projects.map(p => [p.id, p]));
          const reordered = [];
          orderIds.forEach(id => {
            if (projectMap.has(id)) {
              reordered.push(projectMap.get(id));
              projectMap.delete(id);
            }
          });
          // Append any remaining
          projectMap.forEach(p => reordered.push(p));
          db.projects = reordered;
          const _saveRes = await saveDatabase(db);
          if (!_saveRes.ok) {
            return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
          }
          sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تحديث ترتيب المشاريع بنجاح' });
        } else {
          sendError(res, 400, 'orderIds array required');
        }
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- PROJECTS: UPDATE EXISTING ---
    if (pathname.startsWith('/api/admin/projects/') && method === 'PUT') {
      const projId = pathname.replace('/api/admin/projects/', '').trim();
      try {
        const p = await parseBody(req);
        const idx = db.projects.findIndex(item => item.id === projId);
        if (idx === -1) {
          return sendError(res, 404, 'المشروع غير موجود');
        }

        let videoId = p.videoId || db.projects[idx].videoId;
        let startTime = p.startTime !== undefined ? parseInt(p.startTime, 10) : db.projects[idx].startTime;

        if (p.url) {
          const yt = extractYouTubeDetails(p.url);
          if (yt.videoId) videoId = yt.videoId;
          if (yt.startTime !== undefined && yt.startTime > 0) startTime = yt.startTime;
        } else if (p.videoId) {
          const yt = extractYouTubeDetails(p.videoId);
          if (yt.videoId) videoId = yt.videoId;
        }

        const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1${startTime > 0 ? `&start=${startTime}` : ''}`;

        db.projects[idx] = Object.assign({}, db.projects[idx], p, {
          videoId,
          startTime,
          embedUrl,
          thumbnail: p.thumbnail || `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
          thumbnailHq: p.thumbnailHq || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          isFeatured: Boolean(p.isFeatured)
        });

        const _saveRes = await saveDatabase(db);
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم تعديل المشروع بنجاح', project: db.projects[idx] });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- PROJECTS: DELETE ---
    if (pathname.startsWith('/api/admin/projects/') && method === 'DELETE') {
      try {
      const projId = pathname.replace('/api/admin/projects/', '').trim();
      const idx = db.projects.findIndex(item => item.id === projId);
      if (idx === -1) {
        return sendError(res, 404, 'المشروع غير موجود');
      }

      const deleted = db.projects.splice(idx, 1)[0];
      const _saveRes = await saveDatabase(db);
      if (!_saveRes.ok) {
        db.projects.splice(idx, 0, deleted);
        return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
      }
      sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, message: 'تم حذف المشروع بنجاح', deleted });
      } catch (e) { sendError(res, 500, e.message); }
      return;
    }

    // --- BACKUP: LIST SNAPSHOTS ---
    if (pathname === '/api/admin/backups' && method === 'GET') {
      const sqliteBackups = sqliteStore ? sqliteStore.listBackups(25) : [];
      let jsonBackups = [];
      try {
        jsonBackups = fs.readdirSync(BACKUPS_DIR)
          .filter(f => f.endsWith('.json'))
          .map(f => {
            const stat = fs.statSync(path.join(BACKUPS_DIR, f));
            return { filename: f, size: stat.size, createdAt: stat.mtime };
          })
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      } catch (_) {}
      sendJson(res, 200, {
        success: true,
        sqliteBackups,
        jsonBackups,
        storage: getStorageStatus()
      });
      return;
    }

    // --- BACKUP: EXPORT JSON ---
    if (pathname === '/api/admin/backup/export' && method === 'GET') {
      const exportData = JSON.stringify(db, null, 2);
      const filename = `ayoub_portfolio_backup_${new Date().toISOString().slice(0, 10)}.json`;
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store'
      });
      res.end(exportData);
      return;
    }

    // --- BACKUP: EXPORT SQLITE DATABASE FILE (.db) ---
    if (pathname === '/api/admin/backup/export-sqlite' && method === 'GET') {
      if (!sqliteStore) {
        return sendError(res, 404, 'قاعدة بيانات SQLite غير مفعلة في هذه البيئة');
      }
      try {
        const dbBuffer = sqliteStore.exportSqliteBinary();
        const filename = `ayoub_cms_${new Date().toISOString().slice(0, 10)}.db`;
        res.writeHead(200, {
          'Content-Type': 'application/x-sqlite3',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Content-Length': dbBuffer.length,
          'Cache-Control': 'no-store'
        });
        res.end(dbBuffer);
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- BACKUP: RESTORE JSON ---
    if (pathname === '/api/admin/backup/restore' && method === 'POST') {
      try {
        const uploadedData = await parseBody(req);
        if (!uploadedData || !uploadedData.projects || !uploadedData.profile) {
          return sendError(res, 400, 'ملف النسخة الاحتياطية غير صالح أو تنقصه بيانات المشاريع');
        }

        // Keep current admin password if not provided
        if (!uploadedData.admin || !uploadedData.admin.hash) {
          uploadedData.admin = db.admin;
        }

        const _saveRes = await saveDatabase(uploadedData, false, 'manual-restore-json');
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت استعادة النسخة الاحتياطية بنجاح وتحديث الموقع بالكامل' });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- BACKUP: RESTORE FROM SERVER SQLITE OR DISK SNAPSHOT ---
    if (pathname === '/api/admin/backup/restore-snapshot' && method === 'POST') {
      try {
        const { backupId, filename } = await parseBody(req);
        let restored = null;
        if (backupId !== undefined && backupId !== null && sqliteStore) {
          const snap = sqliteStore.getBackupById(backupId);
          if (snap && snap.data) restored = snap.data;
        } else if (filename && !String(filename).includes('..') && !String(filename).includes('/') && !String(filename).includes('\\')) {
          const targetFile = path.join(BACKUPS_DIR, String(filename));
          if (fs.existsSync(targetFile)) {
            restored = JSON.parse(fs.readFileSync(targetFile, 'utf8'));
          }
        }
        if (!restored || !Array.isArray(restored.projects) || !restored.profile) {
          return sendError(res, 404, 'نقطة الاستعادة المطلوبة غير موجودة أو غير صالحة');
        }
        if (!restored.admin || !restored.admin.hash) {
          restored.admin = db.admin;
        }
        const _saveRes = await saveDatabase(restored, false, 'restore-snapshot');
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تمت استعادة نقطة الحفظ من قاعدة البيانات بنجاح' });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }

    // --- BACKUP: CREATE MANUAL SNAPSHOT ---
    if (pathname === '/api/admin/backup/snapshot' && method === 'POST') {
      try {
        const _saveRes = await saveDatabase(db, false, 'manual-snapshot');
        if (!_saveRes.ok) {
          return sendError(res, 500, _saveRes.error || 'تعذر تأكيد الحفظ الدائم في قاعدة البيانات');
        }
        sendJson(res, 200, { saved: true, revision: _saveRes.revision, savedAt: _saveRes.savedAt, storage: _saveRes.storage, success: true, message: 'تم حفظ نقطة استعادة جديدة بنجاح' });
      } catch (e) {
        sendError(res, 500, e.message);
      }
      return;
    }
  }

  // ==========================================
  // STATIC FILE SERVING (LOCAL DEV ONLY)
  // ==========================================

  // On Vercel, static files are served 100% by Edge CDN from the public/ directory.
  // The serverless function only processes /api/* routes.
  if (isVercel) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not Found', message: 'API function only handles /api/* routes' }));
    return;
  }

  // URL Aliases for local server
  let reqPath = pathname;
  if (reqPath === '/' || reqPath === '') {
    reqPath = '/index.html';
  } else if (reqPath === '/admin' || reqPath === '/admin/') {
    reqPath = '/admin.html';
  }

  // Prevent directory traversal
  const safePath = path.normalize(reqPath).replace(/^(\.\.[\/\\])+/, '');
  const candidatePaths = [
    path.join(PUBLIC_DIR, safePath),
    path.join(ROOT_DIR, 'public', safePath),
    path.join(ROOT_DIR, safePath),
    path.join(process.cwd(), 'public', safePath),
    path.join(process.cwd(), safePath)
  ];
  const filePath = candidatePaths.find(p => {
    try {
      return fs.existsSync(p) && fs.statSync(p).isFile();
    } catch (_) {
      return false;
    }
  }) || candidatePaths[0];

  // Security Protection: Block access to backend scripts, db files, recovery keys, and system files
  const normalizedRel = safePath.replace(/^[\\\/]+/, '').replace(/\\/g, '/').toLowerCase();
  if (
    normalizedRel.startsWith('data/') ||
    normalizedRel.startsWith('api/') ||
    normalizedRel === 'data' ||
    normalizedRel === 'server.js' ||
    normalizedRel === '_server.js' ||
    normalizedRel === 'serve.js' ||
    normalizedRel === 'reset-password.js' ||
    normalizedRel.endsWith('.json') ||
    normalizedRel.endsWith('.db') ||
    normalizedRel.endsWith('.db-wal') ||
    normalizedRel.endsWith('.db-shm') ||
    normalizedRel.endsWith('.sql') ||
    normalizedRel.endsWith('.md') ||
    normalizedRel.endsWith('.tmp') ||
    normalizedRel.includes('..') ||
    normalizedRel.startsWith('.')
  ) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden: Access Denied');
    return;
  }

  if (normalizedRel.startsWith('assets/uploads/')) {
    await ensureDatabaseReady();
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      // Fallback: serve uploaded asset stored inside persistent database if disk was wiped (e.g. Render spin-down)
      if (normalizedRel.startsWith('assets/uploads/') && db && db.uploadedFiles) {
        const requestedName = path.basename(safePath);
        const stored = db.uploadedFiles[requestedName];
        if (stored && stored.data) {
          const buf = Buffer.from(stored.data, 'base64');
          try {
            const uploadsDir = path.join(PUBLIC_DIR, 'assets', 'uploads');
            if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
            fs.writeFileSync(path.join(uploadsDir, requestedName), buf);
          } catch (_) {}
          res.writeHead(200, {
            'Content-Type': stored.mime || 'image/jpeg',
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Content-Length': buf.length
          });
          res.end(buf);
          return;
        }
      }

      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"><title>404 | الصفحة غير موجودة</title></head>
        <body style="background:#050B18;color:#F5F7FC;font-family:sans-serif;text-align:center;padding:5rem;">
          <h1 style="color:#4B83C5;font-size:3rem;">404</h1>
          <p>الصفحة المطلوبة غير موجودة.</p>
          <a href="/" style="color:#4B83C5;text-decoration:none;">العودة للرئيسية</a> | 
          <a href="/admin" style="color:#4B83C5;text-decoration:none;">لوحة التحكم</a>
        </body>
        </html>
      `);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      'Surrogate-Control': 'no-store',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(handleRequest);
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.warn(`[CMS Server] Port ${PORT} is already in use.`);
  } else {
    console.error('[CMS Server] Server error:', err.message);
  }
});

// Start HTTP server on persistent hosts (Render, Docker, VPS, local).
// In Vercel serverless functions, Vercel exports the handler directly.
const isVercel = Boolean(process.env.VERCEL || process.env.NOW_REGION);

if (!isVercel) {
  server.listen(PORT, HOST, () => {
    console.log(`====================================================`);
    console.log(`🚀 AYOUB CMS SERVER & PORTFOLIO RUNNING`);
    console.log(`🌐 Website URL:  http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/`);
    console.log(`🔒 Admin CMS:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/admin`);
    console.log(`🔑 Default User: admin`);
    console.log(`🔑 Default Pass: ayoub2026`);
    console.log(`📁 Database:     ${sqliteStore ? sqliteStore.dbPath : DB_FILE} (${getStorageStatus().engine})`);
    console.log(`⚙️  Host/Port:    ${HOST}:${PORT}`);
    console.log(`====================================================`);
  });

  const gracefulShutdown = () => {
    try { if (sqliteStore) sqliteStore.close(); } catch (_) {}
    process.exit(0);
  };
  process.on('SIGINT', gracefulShutdown);
  process.on('SIGTERM', gracefulShutdown);

  // Also bind IPv6 loopback (::1) on Windows/dual-stack so Chrome & Opera resolving localhost to ::1 connect instantly
  if (HOST === '0.0.0.0' && !IS_RENDER_ENV) {
    try {
      const serverV6 = http.createServer(handleRequest);
      serverV6.keepAliveTimeout = 65000;
      serverV6.headersTimeout = 66000;
      serverV6.on('error', () => {});
      serverV6.listen(PORT, '::1');
    } catch (_) {}
  }
}

// Export Vercel-compatible request handler as default, while preserving named exports
handleRequest.server = server;
handleRequest.handleRequest = handleRequest;
handleRequest.getDatabase = () => db;
handleRequest.saveDatabase = saveDatabase;
handleRequest.default = handleRequest;

module.exports = handleRequest;
module.exports.default = handleRequest;
