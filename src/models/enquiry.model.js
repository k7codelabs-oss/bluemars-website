'use strict';
const { db } = require('../database');

const STATUSES = ['new', 'in_progress', 'closed'];

function where({ status = '', q = '' }) {
  const parts = [], args = [];
  if (status) { parts.push('status = ?'); args.push(status); }
  if (q) { parts.push('(name LIKE ? OR email LIKE ? OR company LIKE ? OR message LIKE ?)'); args.push(...Array(4).fill(`%${q}%`)); }
  return { sql: parts.length ? 'WHERE ' + parts.join(' AND ') : '', args };
}

module.exports = {
  STATUSES,
  create: (e) => db.prepare('INSERT INTO enquiries(name, email, phone, company, service, message, ip) VALUES (?,?,?,?,?,?,?)')
    .run(e.name, e.email, e.phone, e.company, e.service, e.message, e.ip),
  /** Filtered, paginated list. */
  search(filter, page, pageSize) {
    const w = where(filter);
    const total = db.prepare(`SELECT COUNT(*) c FROM enquiries ${w.sql}`).get(...w.args).c;
    const rows = db.prepare(`SELECT * FROM enquiries ${w.sql} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...w.args, pageSize, (page - 1) * pageSize);
    return { rows, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
  },
  exportRows(filter) {
    const w = where(filter);
    return db.prepare(`SELECT id, created_at, name, email, phone, company, service, status, message, notes FROM enquiries ${w.sql} ORDER BY id DESC`).all(...w.args);
  },
  latest: (limit = 6) => db.prepare('SELECT * FROM enquiries ORDER BY id DESC LIMIT ?').all(limit),
  count: (status = '') => status
    ? db.prepare('SELECT COUNT(*) c FROM enquiries WHERE status = ?').get(status).c
    : db.prepare('SELECT COUNT(*) c FROM enquiries').get().c,
  findById: (id) => db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id),
  update: (id, { status, notes }) => db.prepare('UPDATE enquiries SET status = ?, notes = ? WHERE id = ?').run(status, notes, id),
  remove: (id) => db.prepare('DELETE FROM enquiries WHERE id = ?').run(id),
};
