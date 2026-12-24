'use strict';
// Sample drawing sets (PDF), shown in the Projects menu, the hero and /drawings.
const { db } = require('../database');

const COLS = ['title', 'slug', 'sort_order', 'published'];
const values = (d) => COLS.map((c) => d[c]);

module.exports = {
  listPublished: () => db.prepare('SELECT * FROM drawings WHERE published = 1 ORDER BY sort_order, id').all(),
  listAll: () => db.prepare('SELECT * FROM drawings ORDER BY sort_order, id').all(),
  publishedSlugs: () => db.prepare('SELECT slug FROM drawings WHERE published = 1').all().map((r) => r.slug),
  findPublishedBySlug: (slug) => db.prepare('SELECT * FROM drawings WHERE slug = ? AND published = 1').get(slug),
  findById: (id) => db.prepare('SELECT * FROM drawings WHERE id = ?').get(id),
  slugTaken: (slug, exceptId = 0) => !!db.prepare('SELECT 1 FROM drawings WHERE slug = ? AND id != ?').get(slug, exceptId),
  create: (d) => Number(db.prepare(`INSERT INTO drawings(${COLS}) VALUES (${COLS.map(() => '?')})`).run(...values(d)).lastInsertRowid),
  update: (id, d) => db.prepare(`UPDATE drawings SET ${COLS.map((c) => `${c} = ?`)}, updated_at = datetime('now') WHERE id = ?`).run(...values(d), id),
  setFile: (id, file, size) => db.prepare("UPDATE drawings SET file = ?, size = ?, updated_at = datetime('now') WHERE id = ?").run(file, size, id),
  remove: (id) => db.prepare('DELETE FROM drawings WHERE id = ?').run(id),
};
