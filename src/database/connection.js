'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { paths } = require('../config');
const content = require('./content');
const { slugify } = require('../utils/slug');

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
  // 2: services can be grouped in the navigation menu (e.g. "Steel Detailing" > "Main Steel").
  () => {
    if (!columnType('services', 'menu_group')) db.exec("ALTER TABLE services ADD COLUMN menu_group TEXT NOT NULL DEFAULT ''");
    if (!columnType('services', 'menu_label')) db.exec("ALTER TABLE services ADD COLUMN menu_label TEXT NOT NULL DEFAULT ''");
  },
  // 3: content v2. New service line-up, sector-based project categories, sample drawings,
  // copy without NC1/DXF/KSS. Only untouched defaults change; admin edits are kept.
  () => {
    const set = db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?');
    for (const [key, old] of Object.entries(content.V1_SETTINGS)) set.run(content.DEFAULT_SETTINGS[key], key, old);

    const titles = content.V1_SERVICE_TITLES;
    const oldServices = db.prepare(`SELECT COUNT(*) c FROM services WHERE title IN (${titles.map(() => '?')})`).get(...titles).c;
    if (oldServices) {
      db.prepare(`DELETE FROM services WHERE title IN (${titles.map(() => '?')})`).run(...titles);
      const has = db.prepare('SELECT 1 FROM services WHERE title = ?');
      const ins = db.prepare('INSERT INTO services(title, summary, icon, menu_group, menu_label, sort_order) VALUES (?,?,?,?,?,?)');
      content.DEFAULT_SERVICES.forEach(([title, summary, icon, group, label], i) => { if (!has.get(title)) ins.run(title, summary, icon, group, label, i); });
    }

    const upd = db.prepare('UPDATE projects SET category = ? WHERE id = ?');
    for (const p of db.prepare('SELECT id, slug, category FROM projects').all()) {
      const sector = content.V1_SAMPLE_SECTORS[p.slug] && !content.PROJECT_CATEGORIES.includes(p.category)
        ? content.V1_SAMPLE_SECTORS[p.slug] : content.toSector(p.category);
      if (sector !== p.category) upd.run(sector, p.id);
    }

    if (!db.prepare('SELECT 1 FROM drawings LIMIT 1').get()) {
      const ins = db.prepare('INSERT INTO drawings(title, slug, sort_order) VALUES (?,?,?)');
      content.DEFAULT_DRAWINGS.forEach((title, i) => ins.run(title, slugify(title), i));
    }
  },
];

const version = db.prepare('PRAGMA user_version').get().user_version;
for (let v = version; v < MIGRATIONS.length; v++) {
  transaction(() => { MIGRATIONS[v](); db.exec(`PRAGMA user_version = ${v + 1}`); });
}

module.exports = { db, transaction };
