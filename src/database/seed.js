'use strict';
// Default content, inserted only into an empty database.
// Company facts come from the current www.bluemarsengg.com website.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db } = require('./connection');
const { paths } = require('../config');
const { slugify } = require('../utils/slug');

const DEFAULT_SETTINGS = {
  company_name: 'Blue Mars Private Limited',
  tagline: 'Steel Detailing Company',
  hero_title: 'Steel detailing, *drawn right* the first time.',
  hero_text: 'Erection and fabrication drawings, NC1, DXF and KSS files, and 3D BIM models. Detailed in SDS/2 by an experienced team, delivered on schedule, with support around the clock.',
  about_short: 'Blue Mars Private Limited is a steel detailing company delivering high-quality, error-free erection and fabrication drawings for residential, commercial and industrial structures, on schedule.',
  about_long: 'We handle small to medium size projects: residential buildings, commercial buildings and industrial structures ranging from 50 to 1000 tons.\n\nOur experienced team works in SDS/2 (Design Data) to produce accurate erection and fabrication drawings, CNC-ready NC1, DXF and KSS files, and 3D models for BIM coordination.\n\nWe have detailed steel for hospitals, schools, churches, temples, banks, stadiums, theatres, fire stations, firing ranges, and commercial and industrial projects, and we support our customers 24×7.',
  mission: 'To deliver high-quality, error-free steel detailing drawings, accurately and on schedule.',
  vision: 'To be the detailing partner fabricators trust on every project, from the first drawing to the last bolt.',
  sectors: 'Schools, Churches, Hospitals, Temples, Stadiums, Theatres, Fire Stations, Banks, Firing Ranges, Commercial, Industrial',
  stat_1_value: '50–1000', stat_1_label: 'Tons per project',
  stat_2_value: '24×7', stat_2_label: 'Customer support',
  stat_3_value: 'SDS/2', stat_3_label: 'Detailing software',
  stat_4_value: '3D', stat_4_label: 'BIM-ready models',
  phone: '',
  email: 'steel@bluemarsengg.com',
  notify_email: '',
  address: '',
  hours: 'Support available 24×7',
  map_query: '',
  linkedin: '', facebook: '', instagram: '', youtube: '', x: '',
  seo_description: 'Blue Mars Private Limited is a steel detailing company: erection and fabrication drawings, NC1/DXF/KSS files and 3D BIM models in SDS/2, with 24×7 support.',
};

const DEFAULT_SERVICES = [
  ['Erection & Fabrication Drawings', 'Complete shop and erection drawing sets (anchor bolt plans, GA drawings, assemblies and single parts), ready for your shop floor and field crew.', 'blueprint'],
  ['NC1, DXF & KSS Files', 'Machine-ready CNC and material files exported straight from the model for beam lines, plate cutting and material management.', 'gear'],
  ['3D Models for BIM', 'Fully detailed 3D models for BIM coordination, clash checks and client review, delivered in the formats your team uses.', 'cube'],
  ['Accurate Detailing', 'Every member and connection is checked before release, so drawings leave our desk error-free and steel fits the first time.', 'shield'],
  ['Quick Turnaround', 'Tight schedules are normal for us. We plan around your deadlines and deliver submittals on time, every time.', 'clock'],
  ['24×7 Customer Support', 'Questions, revisions or RFIs: our team is available around the clock, across every time zone you work in.', 'users'],
];

// Sample views from our SDS/2 work (images in ./seed-assets).
const SAMPLE_PROJECTS = [
  ['Industrial Platform & Stair', 'Miscellaneous Steel', 'Platforms, stairs, handrails', 'platform-stair', 'Equipment platform with access stair and guardrails.', 325, 220,
    'A 3D SDS/2 model of an equipment platform with an access stair and guardrails, detailed member by member for fabrication and erection.'],
  ['Multi-Level Steel Frame', '3D Models', 'Framing, bracing, stairs', 'multi-level-frame', 'Braced multi-level frame with an internal stair.', 300, 310,
    'A multi-level structural frame with vertical bracing and an internal stair, modelled in SDS/2 for coordination and drawing extraction.'],
  ['Roof Bracing Connections', 'Connection Details', 'Bracing, gussets, bolted connections', 'roof-bracing', 'Bracing members with bolted gusset connections.', 433, 220,
    'Bracing members and their bolted gusset connections, modelled in 3D so every hole and plate is checked before it reaches the shop.'],
  ['Elevated Walkway', 'Miscellaneous Steel', 'Walkway framing, grating, handrails', 'walkway', 'Elevated walkway with framing, grating and handrails.', 332, 220,
    'An elevated walkway with framing, grating and handrails, detailed for fabrication and coordinated with the surrounding structure.'],
  ['Gusset Plate Connection', 'Connection Details', 'Connection detailing', 'gusset-connection', 'Multi-member gusset plate with bolt layouts.', 313, 220,
    'A typical multi-member gusset plate connection with bolt layouts, as produced on our erection and fabrication drawings.'],
  ['Joist Bearing Detail', 'Connection Details', 'Joist seats, deck bearing', 'joist-bearing', 'Joist and deck bearing with seat geometry.', 402, 220,
    'Joist and deck bearing on a supporting beam, detailed with seat geometry and member marks for clear field erection.'],
];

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
    const s = db.prepare('INSERT INTO services(title, summary, icon, sort_order) VALUES (?,?,?,?)');
    DEFAULT_SERVICES.forEach(([title, summary, icon], i) => s.run(title, summary, icon, i));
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
