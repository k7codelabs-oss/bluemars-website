'use strict';
// Upgrading a site that was set up with the first version of the content:
// old services, drawing-type categories and NC1/DXF/KSS copy. Admin edits must survive.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers'); // sets STORAGE_DIR to a temp folder
const content = require('../src/database/content');

const OLD_SETTINGS = { ...content.V1_SETTINGS, hero_title: 'Our own *custom* headline', tagline: 'Steel Detailing Company' };
const OLD_CATEGORIES = {
  'industrial-platform-stair': 'Miscellaneous Steel', 'multi-level-steel-frame': '3D Models', 'roof-bracing-connections': 'Connection Details',
  'elevated-walkway': 'Miscellaneous Steel', 'gusset-plate-connection': 'Connection Details', 'joist-bearing-detail': 'Connection Details',
  'warehouse-mezzanine': 'Industrial warehouse', 'mall-canopy': 'Retail / Commercial', 'pedestrian-bridge': 'Bridges',
};

function createV1Database() {
  const file = path.join(process.env.STORAGE_DIR, 'database', 'app.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(fs.readFileSync(path.join(__dirname, '../src/database/schema.sql'), 'utf8'));
  // Version 1 had no drawings/backgrounds tables and no menu columns on services.
  db.exec(`DROP TABLE drawings; DROP TABLE backgrounds; DROP TABLE services;
    CREATE TABLE services (id INTEGER PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'beam', sort_order INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 1);`);
  const set = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(OLD_SETTINGS)) set.run(k, v);
  const svc = db.prepare('INSERT INTO services(title, summary, icon, sort_order) VALUES (?, ?, ?, ?)');
  content.V1_SERVICE_TITLES.forEach((title, i) => svc.run(title, 'old', 'beam', i));
  svc.run('Rebar Detailing', 'Added by the site owner.', 'layers', 9);
  const proj = db.prepare('INSERT INTO projects(title, slug, category, summary) VALUES (?, ?, ?, ?)');
  for (const [slug, category] of Object.entries(OLD_CATEGORIES)) proj.run(slug.replace(/-/g, ' '), slug, category, 'x');
  db.exec('PRAGMA user_version = 1');
  db.close();
}

let t, db;
before(async () => {
  createV1Database();
  t = await start();
  db = require('../src/database/connection').db;
});
after(() => t.stop());

test('a version 1 database is upgraded to the latest schema', () => {
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, 3);
  const cols = db.prepare("SELECT name FROM pragma_table_info('services')").all().map((r) => r.name);
  assert.ok(cols.includes('menu_group') && cols.includes('menu_label'));
  assert.equal(db.prepare('SELECT COUNT(*) c FROM drawings').get().c, 7);
});

test('old services are replaced; services the owner added are kept', () => {
  const titles = db.prepare('SELECT title FROM services ORDER BY sort_order, id').all().map((r) => r.title);
  for (const old of content.V1_SERVICE_TITLES) assert.ok(!titles.includes(old), `${old} removed`);
  for (const [title] of content.DEFAULT_SERVICES) assert.ok(titles.includes(title), `${title} added`);
  assert.ok(titles.includes('Rebar Detailing'), 'custom service kept');
  const main = db.prepare("SELECT menu_group, menu_label FROM services WHERE title = 'Structural Steel Detailing'").get();
  assert.deepEqual({ ...main }, { menu_group: 'Steel Detailing', menu_label: 'Main Steel' });
});

test('untouched default copy is updated; edited copy is kept', () => {
  const get = (k) => db.prepare('SELECT value FROM settings WHERE key = ?').get(k).value;
  assert.equal(get('hero_title'), 'Our own *custom* headline', 'admin edit preserved');
  assert.equal(get('hero_text'), content.DEFAULT_SETTINGS.hero_text);
  assert.equal(get('stat_3_value'), 'SDS/2, Tekla');
  assert.ok(!/NC1|DXF|KSS/.test(get('seo_description')));
});

test('project categories become sectors', () => {
  const cat = Object.fromEntries(db.prepare('SELECT slug, category FROM projects').all().map((r) => [r.slug, r.category]));
  assert.deepEqual(cat, {
    'industrial-platform-stair': 'Industrial', 'multi-level-steel-frame': 'Commercial', 'roof-bracing-connections': 'Industrial',
    'elevated-walkway': 'Industrial', 'gusset-plate-connection': 'Other', 'joist-bearing-detail': 'Commercial',
    'warehouse-mezzanine': 'Industrial', 'mall-canopy': 'Commercial', 'pedestrian-bridge': 'Other',
  });
});

test('the upgraded site renders the new content', async () => {
  const c = t.client();
  const home = await c.get('/');
  assert.equal(home.status, 200);
  assert.match(home.text_, /Our own <em>custom<\/em> headline/);
  assert.ok(!/NC1|DXF|KSS/.test(home.text_), 'no NC1 / DXF / KSS left');
  const ind = await c.get('/projects?category=Industrial');
  assert.equal((ind.text_.match(/class="pcard"/g) || []).length, 4);
  assert.match((await c.get('/services')).text_, /Rebar Detailing/);
});
