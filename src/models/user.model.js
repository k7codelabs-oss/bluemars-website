'use strict';
const { db } = require('../database');

module.exports = {
  findByEmail: (email) => db.prepare('SELECT * FROM users WHERE email = ?').get(email),
  findById: (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id),
  exists: () => !!db.prepare('SELECT 1 FROM users LIMIT 1').get(),
  create: ({ email, name, passwordHash }) =>
    Number(db.prepare('INSERT INTO users(email, name, password_hash) VALUES (?,?,?)').run(email, name, passwordHash).lastInsertRowid),
  update: (id, { name, passwordHash }) =>
    db.prepare('UPDATE users SET password_hash = ?, name = COALESCE(?, name) WHERE id = ?').run(passwordHash, name ?? null, id),
  /** Sign the user out everywhere, optionally keeping one session. */
  revokeSessions: (id, exceptSid = '') =>
    db.prepare("DELETE FROM sessions WHERE sid != ? AND json_extract(sess, '$.userId') = ?").run(exceptSid, id),
};
