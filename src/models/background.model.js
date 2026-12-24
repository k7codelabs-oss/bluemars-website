'use strict';
// Page background images. The home page cycles through its images as a slideshow;
// every other page shows its first one. Pages without uploads use built-in line drawings.
const { db } = require('../database');

const PAGES = [
  ['home', 'Home (slideshow)'], ['about', 'About'], ['services', 'Services'], ['projects', 'Projects'],
  ['drawings', 'Sample drawings'], ['careers', 'Careers'], ['contact', 'Contact'],
];
const PAGE_KEYS = PAGES.map(([k]) => k);

const ART = ['frame', 'truss', 'stair', 'connection', 'plan', 'deck'];
const DEFAULT_ART = { home: ART, about: ['frame'], services: ['connection'], projects: ['plan'], drawings: ['truss'], careers: ['stair'], contact: ['deck'] };

const forPage = (page) => db.prepare('SELECT * FROM backgrounds WHERE page = ? ORDER BY sort_order, id').all(page);

/** Slides to render for a page: uploads first, otherwise the default drawings. */
function slidesFor(page) {
  if (!PAGE_KEYS.includes(page)) return [];
  const rows = forPage(page);
  if (rows.length) {
    return (page === 'home' ? rows : rows.slice(0, 1))
      .map((r) => ({ src: `/uploads/backgrounds/${r.file}`, srcSm: `/uploads/backgrounds/${r.file_sm}`, art: false }));
  }
  return DEFAULT_ART[page].map((name) => ({ src: `/img/bg/${name}.svg`, srcSm: '', art: true }));
}

module.exports = {
  PAGES, PAGE_KEYS, ART,
  forPage,
  slidesFor,
  listAll: () => db.prepare('SELECT * FROM backgrounds ORDER BY page, sort_order, id').all(),
  findById: (id) => db.prepare('SELECT * FROM backgrounds WHERE id = ?').get(id),
  create(page, img) {
    const order = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 n FROM backgrounds WHERE page = ?').get(page).n;
    db.prepare('INSERT INTO backgrounds(page, file, file_sm, width, height, sort_order) VALUES (?,?,?,?,?,?)')
      .run(page, img.file, img.file_sm, img.width, img.height, order);
  },
  remove: (id) => db.prepare('DELETE FROM backgrounds WHERE id = ?').run(id),
};
