/**
 * ====================================================================
 * AYOUB VIDEO EDITOR & CMS - RELATIONAL SQLITE STORAGE ENGINE
 * Uses Node.js built-in node:sqlite (DatabaseSync) with WAL journaling,
 * FULL synchronous commits, relational tables, and internal backup snapshots.
 * ====================================================================
 */

const fs = require('fs');
const path = require('path');

let DatabaseSync = null;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch (_) {
  DatabaseSync = null;
}

function isSqliteSupported() {
  return Boolean(DatabaseSync);
}

function ensureDir(dirPath) {
  if (!dirPath) return;
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function safeJsonParse(str, fallback = null) {
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

function openSqliteStore(dbPath) {
  if (!DatabaseSync) {
    throw new Error('node:sqlite is not available in this Node.js runtime (requires Node >= 22.5)');
  }

  ensureDir(path.dirname(dbPath));
  const conn = new DatabaseSync(dbPath);

  // Crash-safe relational persistence settings (survives restarts & power loss)
  conn.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  conn.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sections (
      key TEXT PRIMARY KEY,
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS creators (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      name TEXT NOT NULL,
      role TEXT,
      subscribers TEXT,
      channel_url TEXT,
      avatar TEXT,
      enabled INTEGER NOT NULL DEFAULT 1,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      video_id TEXT NOT NULL,
      url TEXT,
      embed_url TEXT,
      start_time INTEGER NOT NULL DEFAULT 0,
      creator TEXT,
      creator_en TEXT,
      channel_name TEXT,
      category TEXT NOT NULL,
      title_ar TEXT,
      title_en TEXT,
      thumbnail TEXT,
      thumbnail_hq TEXT,
      is_featured INTEGER NOT NULL DEFAULT 0,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      enabled INTEGER NOT NULL DEFAULT 1,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT 0,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS metrics (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS socials (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL,
      raw_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_files (
      filename TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL,
      revision INTEGER NOT NULL,
      reason TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      snapshot_json TEXT NOT NULL
    );
  `);

  const SECTION_KEYS = [
    'admin',
    'appearance',
    'profile',
    'colorGrading',
    'showreel',
    'workflow',
    'reviews',
    'contact'
  ];

  function hasData() {
    const row = conn.prepare('SELECT COUNT(*) AS cnt FROM sections').get();
    return Boolean(row && Number(row.cnt) > 0);
  }

  function getStats() {
    const proj = conn.prepare('SELECT COUNT(*) AS cnt FROM projects').get();
    const crea = conn.prepare('SELECT COUNT(*) AS cnt FROM creators').get();
    const test = conn.prepare('SELECT COUNT(*) AS cnt FROM testimonials').get();
    const baks = conn.prepare('SELECT COUNT(*) AS cnt FROM backups').get();
    const uploads = conn.prepare('SELECT COUNT(*) AS cnt FROM uploaded_files').get();
    return {
      projects: Number(proj && proj.cnt) || 0,
      creators: Number(crea && crea.cnt) || 0,
      testimonials: Number(test && test.cnt) || 0,
      backups: Number(baks && baks.cnt) || 0,
      uploadedFiles: Number(uploads && uploads.cnt) || 0
    };
  }

  function readFullState() {
    if (!hasData()) return null;

    const metaRows = conn.prepare('SELECT key, value FROM meta').all();
    const meta = {};
    for (const r of metaRows) {
      meta[r.key] = r.value;
    }

    const sectionRows = conn.prepare('SELECT key, data_json FROM sections').all();
    const state = {
      revision: Number(meta.revision) || 1,
      lastBackup: meta.last_backup || new Date().toISOString(),
      creators: [],
      projects: [],
      testimonials: [],
      metrics: [],
      socials: [],
      services: [],
      skills: [],
      uploadedFiles: {}
    };

    for (const r of sectionRows) {
      state[r.key] = safeJsonParse(r.data_json, {});
    }

    const creatorRows = conn.prepare('SELECT raw_json FROM creators ORDER BY sort_order ASC').all();
    state.creators = creatorRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const projectRows = conn.prepare('SELECT raw_json FROM projects ORDER BY sort_order ASC').all();
    state.projects = projectRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const testimonialRows = conn.prepare('SELECT raw_json FROM testimonials ORDER BY sort_order ASC').all();
    state.testimonials = testimonialRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const metricRows = conn.prepare('SELECT raw_json FROM metrics ORDER BY sort_order ASC').all();
    state.metrics = metricRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const socialRows = conn.prepare('SELECT raw_json FROM socials ORDER BY sort_order ASC').all();
    state.socials = socialRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const serviceRows = conn.prepare('SELECT raw_json FROM services ORDER BY sort_order ASC').all();
    state.services = serviceRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const skillRows = conn.prepare('SELECT raw_json FROM skills ORDER BY sort_order ASC').all();
    state.skills = skillRows.map(r => safeJsonParse(r.raw_json, null)).filter(Boolean);

    const uploadRows = conn.prepare('SELECT filename, mime, data_base64, size, created_at FROM uploaded_files').all();
    for (const u of uploadRows) {
      state.uploadedFiles[u.filename] = {
        mime: u.mime,
        data: u.data_base64,
        size: Number(u.size) || 0,
        createdAt: u.created_at
      };
    }

    return state;
  }

  function writeFullState(dataObj, options = {}) {
    const createBackup = options.createBackup !== false;
    const reason = String(options.reason || 'auto-save');
    const nowIso = dataObj.lastBackup || new Date().toISOString();
    const revision = Number(dataObj.revision) || 1;

    conn.exec('BEGIN IMMEDIATE');
    try {
      const upsertMeta = conn.prepare(
        'INSERT INTO meta (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
      );
      upsertMeta.run('revision', String(revision), nowIso);
      upsertMeta.run('last_backup', String(nowIso), nowIso);
      upsertMeta.run('schema_version', '1', nowIso);

      const upsertSection = conn.prepare(
        'INSERT INTO sections (key, data_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at'
      );
      for (const key of SECTION_KEYS) {
        if (dataObj[key] !== undefined) {
          upsertSection.run(key, JSON.stringify(dataObj[key]), nowIso);
        }
      }

      // Creators
      conn.exec('DELETE FROM creators');
      const insertCreator = conn.prepare(
        'INSERT INTO creators (id, sort_order, name, role, subscribers, channel_url, avatar, enabled, raw_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      const creators = Array.isArray(dataObj.creators) ? dataObj.creators : [];
      creators.forEach((c, idx) => {
        if (!c) return;
        const cid = String(c.id || `creator-${idx}-${Date.now()}`);
        const normalized = Object.assign({}, c, { id: cid });
        insertCreator.run(
          cid,
          idx,
          String(normalized.name || ''),
          String(normalized.role || ''),
          String(normalized.subscribers || ''),
          String(normalized.channelUrl || ''),
          String(normalized.avatar || ''),
          normalized.enabled === false ? 0 : 1,
          JSON.stringify(normalized)
        );
      });

      // Projects
      conn.exec('DELETE FROM projects');
      const insertProject = conn.prepare(
        'INSERT INTO projects (id, sort_order, video_id, url, embed_url, start_time, creator, creator_en, channel_name, category, title_ar, title_en, thumbnail, thumbnail_hq, is_featured, raw_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      const projects = Array.isArray(dataObj.projects) ? dataObj.projects : [];
      projects.forEach((p, idx) => {
        if (!p) return;
        const pid = String(p.id || `proj-${idx}-${Date.now()}`);
        const normalized = Object.assign({}, p, { id: pid });
        insertProject.run(
          pid,
          idx,
          String(normalized.videoId || ''),
          String(normalized.url || ''),
          String(normalized.embedUrl || ''),
          parseInt(normalized.startTime, 10) || 0,
          String(normalized.creator || ''),
          String(normalized.creatorEn || ''),
          String(normalized.channelName || ''),
          String(normalized.category || 'challenges'),
          String(normalized.titleAr || ''),
          String(normalized.titleEn || ''),
          String(normalized.thumbnail || ''),
          String(normalized.thumbnailHq || ''),
          normalized.isFeatured ? 1 : 0,
          JSON.stringify(normalized)
        );
      });

      // Testimonials
      conn.exec('DELETE FROM testimonials');
      const insertTestimonial = conn.prepare(
        'INSERT INTO testimonials (id, sort_order, status, enabled, is_pinned, created_at, raw_json) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      const testimonials = Array.isArray(dataObj.testimonials) ? dataObj.testimonials : [];
      testimonials.forEach((t, idx) => {
        if (!t) return;
        const tid = String(t.id || `rev-${idx}-${Date.now()}`);
        const normalized = Object.assign({}, t, { id: tid });
        insertTestimonial.run(
          tid,
          idx,
          String(normalized.status || (normalized.enabled === false ? 'rejected' : 'approved')),
          normalized.enabled === false ? 0 : 1,
          normalized.isPinned ? 1 : 0,
          Number(normalized.createdAt) || 0,
          JSON.stringify(normalized)
        );
      });

      // List-based tables: metrics, socials, services, skills
      const listConfigs = [
        { table: 'metrics', items: dataObj.metrics, prefix: 'metric' },
        { table: 'socials', items: dataObj.socials, prefix: 'social' },
        { table: 'services', items: dataObj.services, prefix: 'service' },
        { table: 'skills', items: dataObj.skills, prefix: 'skill' }
      ];
      for (const cfg of listConfigs) {
        conn.exec(`DELETE FROM ${cfg.table}`);
        const stmt = conn.prepare(`INSERT INTO ${cfg.table} (id, sort_order, raw_json) VALUES (?, ?, ?)`);
        const arr = Array.isArray(cfg.items) ? cfg.items : [];
        arr.forEach((item, idx) => {
          if (!item) return;
          const itemId = String(item.id || `${cfg.prefix}-${idx}`);
          stmt.run(itemId, idx, JSON.stringify(item));
        });
      }

      // Uploaded files
      conn.exec('DELETE FROM uploaded_files');
      const insertUpload = conn.prepare(
        'INSERT INTO uploaded_files (filename, mime, data_base64, size, created_at) VALUES (?, ?, ?, ?, ?)'
      );
      const uploads = (dataObj.uploadedFiles && typeof dataObj.uploadedFiles === 'object') ? dataObj.uploadedFiles : {};
      for (const [filename, entry] of Object.entries(uploads)) {
        if (!entry || !entry.data) continue;
        insertUpload.run(
          String(filename),
          String(entry.mime || 'image/jpeg'),
          String(entry.data),
          Number(entry.size) || 0,
          String(entry.createdAt || nowIso)
        );
      }

      // Internal SQLite snapshot backup
      if (createBackup) {
        const snapshotStr = JSON.stringify(dataObj);
        conn.prepare(
          'INSERT INTO backups (created_at, revision, reason, size_bytes, snapshot_json) VALUES (?, ?, ?, ?, ?)'
        ).run(nowIso, revision, reason, Buffer.byteLength(snapshotStr, 'utf8'), snapshotStr);

        // Keep newest 25 internal snapshots to bound database file growth
        conn.exec(`
          DELETE FROM backups
          WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT 25)
        `);
      }

      conn.exec('COMMIT');
    } catch (err) {
      try { conn.exec('ROLLBACK'); } catch (_) {}
      throw err;
    }

    // Immediate read-back verification against SQLite file on disk
    const revRow = conn.prepare("SELECT value FROM meta WHERE key = 'revision'").get();
    const projRow = conn.prepare('SELECT COUNT(*) AS cnt FROM projects').get();
    const creaRow = conn.prepare('SELECT COUNT(*) AS cnt FROM creators').get();
    if (!revRow || Number(revRow.value) !== revision) {
      throw new Error('SQLite readback verification failed: revision mismatch');
    }
    const expectedProjects = Array.isArray(dataObj.projects) ? dataObj.projects.length : 0;
    const expectedCreators = Array.isArray(dataObj.creators) ? dataObj.creators.length : 0;
    if (Number(projRow.cnt) !== expectedProjects || Number(creaRow.cnt) !== expectedCreators) {
      throw new Error('SQLite readback verification failed: row count mismatch');
    }

    // Force WAL checkpoint so data/cms.db itself always contains all committed pages on disk
    try {
      conn.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch (_) {}

    return {
      ok: true,
      revision,
      projectsCount: Number(projRow.cnt),
      creatorsCount: Number(creaRow.cnt)
    };
  }

  function listBackups(limit = 20) {
    const rows = conn.prepare(
      'SELECT id, created_at, revision, reason, size_bytes FROM backups ORDER BY id DESC LIMIT ?'
    ).all(limit);
    return rows.map(r => ({
      id: Number(r.id),
      createdAt: r.created_at,
      revision: Number(r.revision),
      reason: r.reason,
      size: Number(r.size_bytes)
    }));
  }

  function getBackupById(id) {
    const row = conn.prepare('SELECT id, created_at, revision, reason, snapshot_json FROM backups WHERE id = ?').get(Number(id));
    if (!row) return null;
    const parsed = safeJsonParse(row.snapshot_json, null);
    if (!parsed) return null;
    return {
      id: Number(row.id),
      createdAt: row.created_at,
      revision: Number(row.revision),
      reason: row.reason,
      data: parsed
    };
  }

  function exportSqliteBinary() {
    try {
      conn.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch (_) {}
    return fs.readFileSync(dbPath);
  }

  function close() {
    try {
      conn.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch (_) {}
    conn.close();
  }

  return {
    dbPath,
    hasData,
    getStats,
    readFullState,
    writeFullState,
    listBackups,
    getBackupById,
    exportSqliteBinary,
    close
  };
}

module.exports = {
  isSqliteSupported,
  openSqliteStore
};
