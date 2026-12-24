'use strict';
// Default content, inserted only into an empty database (see ./content.js).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db } = require('./connection');
const { paths } = require('../config');
const { slugify } = require('../utils/slug');
const { DEFAULT_SETTINGS, DEFAULT_SERVICES, SAMPLE_PROJECTS } = require('./content');

const isEmpty = (table) => db.prepare(`SELECT COUNT(*) c FROM ${table}`).get().c === 0;

/** Copy a bundled sample image into the uploads folder under a fresh random name. */
function copySampleImage(name) {
  const id = crypto.randomBytes(12).toString('hex');
  const src = path.join(__dirname, 'seed-assets');
  fs.copyFileSync(path.join(src, `${name}.webp`), path.join(paths.projectImages, `${id}.webp`));
  fs.copyFileSync(path.join(src, `${name}-t.webp`), path.join(paths.projectImages, `${id}-t.webp`));
  return { file: `${id}.webp`, thumb: `${id}-t.webp` };
}

function run() {
  const ins = db.prepare('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) ins.run(k, v);

  if (isEmpty('services')) {
    const s = db.prepare('INSERT INTO services(title, summary, icon, menu_group, menu_label, sort_order) VALUES (?,?,?,?,?,?)');
    DEFAULT_SERVICES.forEach(([title, summary, icon, group, label], i) => s.run(title, summary, icon, group, label, i));
  }

  if (isEmpty('projects') && process.env.SEED_SAMPLES !== 'false') {
    const p = db.prepare(`INSERT INTO projects(title, slug, category, scope, summary, description, featured, sort_order)
      VALUES (?,?,?,?,?,?,1,?)`);
    const img = db.prepare('INSERT INTO project_images(project_id, file, thumb, width, height, sort_order) VALUES (?,?,?,?,?,1)');
    const cover = db.prepare('UPDATE projects SET cover_image = ? WHERE id = ?');
    SAMPLE_PROJECTS.forEach(([title, category, scope, image, summary, w, h, text], i) => {
      const id = Number(p.run(title, slugify(title), category, scope, summary, text, i).lastInsertRowid);
      const f = copySampleImage(image);
      cover.run(Number(img.run(id, f.file, f.thumb, w, h).lastInsertRowid), id);
    });
  }
}

module.exports = { run, DEFAULT_SETTINGS };
