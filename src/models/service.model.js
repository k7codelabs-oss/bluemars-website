'use strict';
const { db } = require('../database');

const ICONS = ['blueprint', 'gear', 'cube', 'shield', 'clock', 'users', 'beam', 'bolt', 'stairs', 'layers', 'calc', 'crane', 'target'];
const COLS = ['title', 'summary', 'description', 'icon', 'sort_order', 'published'];
const values = (s) => COLS.map((c) => s[c]);

module.exports = {
  ICONS,
  listPublished: () => db.prepare('SELECT * FROM services WHERE published = 1 ORDER BY sort_order, id').all(),
  listAll: () => db.prepare('SELECT * FROM services ORDER BY sort_order, id').all(),
  create: (s) => db.prepare(`INSERT INTO services(${COLS}) VALUES (${COLS.map(() => '?')})`).run(...values(s)),
  update: (id, s) => db.prepare(`UPDATE services SET ${COLS.map((c) => `${c} = ?`)} WHERE id = ?`).run(...values(s), id),
  remove: (id) => db.prepare('DELETE FROM services WHERE id = ?').run(id),
};
