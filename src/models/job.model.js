'use strict';
const { db } = require('../database');

const COLS = ['title', 'slug', 'department', 'location', 'type', 'experience', 'salary', 'summary', 'description', 'requirements', 'status', 'closing_date'];
const values = (j) => COLS.map((c) => j[c]);
const TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance'];

module.exports = {
  TYPES,
  listOpen: () => db.prepare("SELECT * FROM jobs WHERE status = 'open' ORDER BY created_at DESC, id DESC").all(),
  countOpen: () => db.prepare("SELECT COUNT(*) c FROM jobs WHERE status = 'open'").get().c,
  openSlugs: () => db.prepare("SELECT slug FROM jobs WHERE status = 'open'").all().map((r) => r.slug),
  findBySlug: (slug) => db.prepare('SELECT * FROM jobs WHERE slug = ?').get(slug),
  findById: (id) => db.prepare('SELECT * FROM jobs WHERE id = ?').get(id),
  listAll: () => db.prepare('SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS n_apps FROM jobs j ORDER BY status DESC, created_at DESC, id DESC').all(),
  listTitles: () => db.prepare('SELECT id, title FROM jobs ORDER BY title').all(),
  slugTaken: (slug, exceptId = 0) => !!db.prepare('SELECT 1 FROM jobs WHERE slug = ? AND id != ?').get(slug, exceptId),
  create: (j) => Number(db.prepare(`INSERT INTO jobs(${COLS}) VALUES (${COLS.map(() => '?')})`).run(...values(j)).lastInsertRowid),
  update: (id, j) => db.prepare(`UPDATE jobs SET ${COLS.map((c) => `${c} = ?`)} WHERE id = ?`).run(...values(j), id),
  remove: (id) => db.prepare('DELETE FROM jobs WHERE id = ?').run(id),
};
