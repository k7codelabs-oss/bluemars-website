'use strict';
const { db } = require('../database');

const STATUSES = ['new', 'shortlisted', 'rejected', 'hired'];

module.exports = {
  STATUSES,
  create: (a) => db.prepare(`INSERT INTO applications(job_id, job_title, name, email, phone, experience, cover_letter, resume_file, resume_original, ip)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(a.job_id, a.job_title, a.name, a.email, a.phone, a.experience, a.cover_letter, a.resume_file, a.resume_original, a.ip),
  search({ status = '', jobId = 0 }, page, pageSize) {
    const parts = [], args = [];
    if (status) { parts.push('status = ?'); args.push(status); }
    if (jobId) { parts.push('job_id = ?'); args.push(jobId); }
    const sql = parts.length ? 'WHERE ' + parts.join(' AND ') : '';
    const total = db.prepare(`SELECT COUNT(*) c FROM applications ${sql}`).get(...args).c;
    const rows = db.prepare(`SELECT * FROM applications ${sql} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...args, pageSize, (page - 1) * pageSize);
    return { rows, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
  },
  latest: (limit = 6) => db.prepare('SELECT * FROM applications ORDER BY id DESC LIMIT ?').all(limit),
  count: (status = '') => status
    ? db.prepare('SELECT COUNT(*) c FROM applications WHERE status = ?').get(status).c
    : db.prepare('SELECT COUNT(*) c FROM applications').get().c,
  findById: (id) => db.prepare('SELECT * FROM applications WHERE id = ?').get(id),
  updateStatus: (id, status) => db.prepare('UPDATE applications SET status = ? WHERE id = ?').run(status, id),
  remove: (id) => db.prepare('DELETE FROM applications WHERE id = ?').run(id),
};
