'use strict';
const { db } = require('../database');

const ICONS = ['blueprint', 'gear', 'cube', 'shield', 'clock', 'users', 'beam', 'bolt', 'stairs', 'layers', 'calc', 'crane', 'target'];
const COLS = ['title', 'summary', 'description', 'icon', 'menu_group', 'menu_label', 'sort_order', 'published'];
const values = (s) => COLS.map((c) => s[c]);

/** Services in display order, grouped by menu_group (consecutive order kept; '' = ungrouped). */
function groups(services) {
  const out = [];
  for (const s of services) {
    let g = out.find((x) => x.name === s.menu_group);
    if (!g) out.push(g = { name: s.menu_group, items: [] });
    g.items.push(s);
  }
  return out;
}

module.exports = {
  ICONS,
  groups,
  listPublished: () => db.prepare('SELECT * FROM services WHERE published = 1 ORDER BY sort_order, id').all(),
  listAll: () => db.prepare('SELECT * FROM services ORDER BY sort_order, id').all(),
  create: (s) => db.prepare(`INSERT INTO services(${COLS}) VALUES (${COLS.map(() => '?')})`).run(...values(s)),
  update: (id, s) => db.prepare(`UPDATE services SET ${COLS.map((c) => `${c} = ?`)} WHERE id = ?`).run(...values(s), id),
  remove: (id) => db.prepare('DELETE FROM services WHERE id = ?').run(id),
};
