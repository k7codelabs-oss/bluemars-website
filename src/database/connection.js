'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { paths } = require('../config');

const db = new DatabaseSync(paths.database);
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

/** Run `fn` inside a transaction. */
function transaction(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// ---- Migrations --------------------------------------------------------------
// schema.sql always describes the latest shape for fresh installs. Each migration
// upgrades an existing database one step; PRAGMA user_version records progress.
const columnType = (table, column) =>
  db.prepare('SELECT type FROM pragma_table_info(?) WHERE name = ?').get(table, column)?.type;

const MIGRATIONS = [
  // 1: projects.cover_image was declared TEXT, so ids were stored as '8.0' and never matched.
  () => {
    if (columnType('projects', 'cover_image') !== 'TEXT') return;
    db.exec(`
      ALTER TABLE projects RENAME COLUMN cover_image TO cover_image_old;
      ALTER TABLE projects ADD COLUMN cover_image INTEGER;
      UPDATE projects SET cover_image = CAST(cover_image_old AS INTEGER) WHERE cover_image_old IS NOT NULL;
      ALTER TABLE projects DROP COLUMN cover_image_old;`);
  },
];

const version = db.prepare('PRAGMA user_version').get().user_version;
for (let v = version; v < MIGRATIONS.length; v++) {
  transaction(() => { MIGRATIONS[v](); db.exec(`PRAGMA user_version = ${v + 1}`); });
}

module.exports = { db, transaction };
