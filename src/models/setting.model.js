'use strict';
const { db, transaction } = require('../database');
const { DEFAULT_SETTINGS } = require('../database/seed');

let cache = null;

function all() {
  if (!cache) cache = Object.fromEntries(db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value]));
  return cache;
}

function save(values) {
  const up = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  transaction(() => { for (const [k, v] of Object.entries(values)) up.run(k, String(v ?? '')); });
  cache = null;
}

/** Keys an admin may edit (anything else in a request is ignored). */
const KEYS = Object.keys(DEFAULT_SETTINGS);

module.exports = { all, save, KEYS };
