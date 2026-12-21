'use strict';
const { db } = require('../database');

const COLS = ['title', 'slug', 'category', 'client', 'location', 'year', 'scope', 'tonnage', 'summary', 'description', 'featured', 'published', 'sort_order'];
const values = (p) => COLS.map((c) => p[c]);

// Card columns: cover thumbnail, falling back to the first gallery image.
const CARD = `p.id, p.title, p.slug, p.category, p.location, p.year, p.summary, p.tonnage, p.published, p.featured, p.sort_order,
  COALESCE((SELECT thumb FROM project_images i WHERE i.id = p.cover_image),
           (SELECT thumb FROM project_images i WHERE i.project_id = p.id ORDER BY sort_order, id LIMIT 1)) AS thumb`;

module.exports = {
  // ---- Public queries
  listPublished: (category = '') => category
    ? db.prepare(`SELECT ${CARD} FROM projects p WHERE published = 1 AND category = ? ORDER BY sort_order, id DESC`).all(category)
    : db.prepare(`SELECT ${CARD} FROM projects p WHERE published = 1 ORDER BY sort_order, id DESC`).all(),
  listFeatured: (limit = 6) =>
    db.prepare(`SELECT ${CARD} FROM projects p WHERE published = 1 ORDER BY featured DESC, sort_order, id DESC LIMIT ?`).all(limit),
  listRelated: (project, limit = 3) =>
    db.prepare(`SELECT ${CARD} FROM projects p WHERE published = 1 AND id != ? ORDER BY (category = ?) DESC, RANDOM() LIMIT ?`).all(project.id, project.category, limit),
  publishedCategories: () =>
    db.prepare("SELECT category, COUNT(*) n FROM projects WHERE published = 1 AND category != '' GROUP BY category ORDER BY category").all(),
  findPublishedBySlug: (slug) => db.prepare('SELECT * FROM projects WHERE slug = ? AND published = 1').get(slug),
  publishedSlugs: () => db.prepare('SELECT slug FROM projects WHERE published = 1').all().map((r) => r.slug),

  // ---- Admin queries
  listAll: () => db.prepare(`SELECT ${CARD}, (SELECT COUNT(*) FROM project_images i WHERE i.project_id = p.id) AS n_images
    FROM projects p ORDER BY sort_order, id DESC`).all(),
  allCategories: () => db.prepare("SELECT DISTINCT category FROM projects WHERE category != '' ORDER BY category").all().map((r) => r.category),
  findById: (id) => db.prepare('SELECT * FROM projects WHERE id = ?').get(id),
  count: () => db.prepare('SELECT COUNT(*) c FROM projects').get().c,
  slugTaken: (slug, exceptId = 0) => !!db.prepare('SELECT 1 FROM projects WHERE slug = ? AND id != ?').get(slug, exceptId),
  create: (p) => Number(db.prepare(`INSERT INTO projects(${COLS}) VALUES (${COLS.map(() => '?')})`).run(...values(p)).lastInsertRowid),
  update: (id, p) => db.prepare(`UPDATE projects SET ${COLS.map((c) => `${c} = ?`)}, updated_at = datetime('now') WHERE id = ?`).run(...values(p), id),
  remove: (id) => db.prepare('DELETE FROM projects WHERE id = ?').run(id),

  // ---- Gallery images
  images: (projectId, coverFirst = 0) =>
    db.prepare('SELECT * FROM project_images WHERE project_id = ? ORDER BY (id = ?) DESC, sort_order, id').all(projectId, coverFirst),
  findImage: (id, projectId) => db.prepare('SELECT * FROM project_images WHERE id = ? AND project_id = ?').get(id, projectId),
  addImage(projectId, img) {
    const order = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 n FROM project_images WHERE project_id = ?').get(projectId).n;
    db.prepare('INSERT INTO project_images(project_id, file, thumb, width, height, sort_order) VALUES (?,?,?,?,?,?)')
      .run(projectId, img.file, img.thumb, img.width, img.height, order);
  },
  removeImage: (id) => db.prepare('DELETE FROM project_images WHERE id = ?').run(id),
  setCover: (projectId, imageId) => db.prepare('UPDATE projects SET cover_image = ? WHERE id = ?').run(imageId, projectId),
  /** Clear the cover if it points at an image that no longer exists. */
  fixCover: (projectId) => db.prepare('UPDATE projects SET cover_image = NULL WHERE id = ? AND cover_image NOT IN (SELECT id FROM project_images WHERE project_id = ?)').run(projectId, projectId),
};
