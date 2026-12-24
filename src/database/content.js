'use strict';
// Default site content (no dependencies, so both the seed and the migrations can use it).
// Company facts come from the www.bluemarsengg.com website.

const DEFAULT_SETTINGS = {
  company_name: 'Blue Mars Private Limited',
  tagline: 'Steel Detailing Company',
  hero_title: 'Detailing, *drawn right* the first time.',
  hero_text: 'Structural and miscellaneous steel detailing, connection design, material take-offs and BIM models. Detailed in SDS/2 and Tekla by an experienced team, delivered on schedule, with support around the clock.',
  about_short: 'Blue Mars Private Limited is a steel detailing company delivering high-quality, error-free erection and fabrication drawings for residential, commercial and industrial structures, on schedule.',
  about_long: 'We handle small to medium size projects: residential buildings, commercial buildings and industrial structures ranging from 50 to 1000 tons.\n\nOur experienced team works in SDS/2 and Tekla Structures to produce accurate erection and fabrication drawings for main and miscellaneous steel, connection designs, material take-offs and 3D models for BIM coordination.\n\nWe have detailed steel for hospitals, schools, churches, temples, banks, stadiums, theatres, fire stations, firing ranges, and commercial and industrial projects, and we support our customers 24×7.',
  mission: 'To deliver high-quality, error-free steel detailing drawings, accurately and on schedule.',
  vision: 'To be the detailing partner fabricators trust on every project, from the first drawing to the last bolt.',
  sectors: 'Schools, Churches, Hospitals, Temples, Stadiums, Theatres, Fire Stations, Banks, Firing Ranges, Commercial, Industrial',
  stat_1_value: '50–1000', stat_1_label: 'Tons per project',
  stat_2_value: '24×7', stat_2_label: 'Customer support',
  stat_3_value: 'SDS/2, Tekla', stat_3_label: 'Detailing software',
  stat_4_value: '3D', stat_4_label: 'BIM-ready models',
  phone: '',
  email: 'steel@bluemarsengg.com',
  notify_email: '',
  address: '',
  hours: 'Support available 24×7',
  map_query: '',
  linkedin: '', facebook: '', instagram: '', youtube: '', x: '',
  seo_description: 'Blue Mars Private Limited is a steel detailing company: structural and misc steel detailing, connection design, material take-offs and BIM services in SDS/2 and Tekla, with 24×7 support.',
};

// [title, summary, icon, menu group, menu label]
const DEFAULT_SERVICES = [
  ['Structural Steel Detailing', 'Main steel detailing for beams, columns, bracing and trusses: anchor bolt plans, erection drawings, and shop drawings for every assembly and single part.', 'beam', 'Steel Detailing', 'Main Steel'],
  ['Misc Steel Detailing', 'Stairs, handrails, guardrails, ladders, platforms, lintels, embeds and canopies, detailed to fit the main structure and the architecture around it.', 'stairs', 'Steel Detailing', 'Misc Steel'],
  ['Main + Misc Steel Detailing', 'Structural and miscellaneous steel detailed together in one coordinated model: one team, one schedule and one point of contact for the whole package.', 'layers', 'Steel Detailing', 'Both (Main + Misc)'],
  ['BIM Services', 'Fully detailed 3D models for BIM coordination, clash checks and client review, exported in the formats your team uses, such as IFC.', 'cube', '', 'BIM Services'],
  ['Material Take-Off', 'Accurate material take-offs and bills of material from contract drawings, so you can price bids and order steel with confidence.', 'calc', '', 'Take-Off'],
  ['Connection Design', 'Connection design and calculations to project specifications and applicable codes, prepared for review and approval by the engineer of record.', 'bolt', '', 'Connection Design'],
];

/** Project sectors: the Projects menu and filters show exactly these. */
const PROJECT_CATEGORIES = ['Industrial', 'Commercial', 'Other'];

// Sample views from our SDS/2 work (images in ./seed-assets).
// [title, category, scope, image, summary, width, height, description]
const SAMPLE_PROJECTS = [
  ['Industrial Platform & Stair', 'Industrial', 'Misc steel: platforms, stairs, handrails', 'platform-stair', 'Equipment platform with access stair and guardrails.', 325, 220,
    'A 3D SDS/2 model of an equipment platform with an access stair and guardrails, detailed member by member for fabrication and erection.'],
  ['Multi-Level Steel Frame', 'Commercial', 'Main steel: framing, bracing, stairs', 'multi-level-frame', 'Braced multi-level frame with an internal stair.', 300, 310,
    'A multi-level structural frame with vertical bracing and an internal stair, modelled in SDS/2 for coordination and drawing extraction.'],
  ['Roof Bracing Connections', 'Industrial', 'Bracing, gussets, bolted connections', 'roof-bracing', 'Bracing members with bolted gusset connections.', 433, 220,
    'Bracing members and their bolted gusset connections, modelled in 3D so every hole and plate is checked before it reaches the shop.'],
  ['Elevated Walkway', 'Industrial', 'Misc steel: walkway framing, grating, handrails', 'walkway', 'Elevated walkway with framing, grating and handrails.', 332, 220,
    'An elevated walkway with framing, grating and handrails, detailed for fabrication and coordinated with the surrounding structure.'],
  ['Gusset Plate Connection', 'Other', 'Connection detailing', 'gusset-connection', 'Multi-member gusset plate with bolt layouts.', 313, 220,
    'A typical multi-member gusset plate connection with bolt layouts, as produced on our erection and fabrication drawings.'],
  ['Joist Bearing Detail', 'Commercial', 'Joist seats, deck bearing', 'joist-bearing', 'Joist and deck bearing with seat geometry.', 402, 220,
    'Joist and deck bearing on a supporting beam, detailed with seat geometry and member marks for clear field erection.'],
];

/** Sample drawing sets offered as PDFs (the admin uploads the files). */
const DEFAULT_DRAWINGS = ['ISO', 'Erection Main Steel', 'Erection Misc Steel', 'Detail Sheets', 'Misc Detail Sheets', 'Joist & Deck', 'Truss'];

// ---- Content of version 1, used to upgrade existing sites ------------------
// A value is only replaced while it still equals the old default, so edits
// made in the admin panel are never overwritten.
const V1_SETTINGS = {
  hero_title: 'Steel detailing, *drawn right* the first time.',
  hero_text: 'Erection and fabrication drawings, NC1, DXF and KSS files, and 3D BIM models. Detailed in SDS/2 by an experienced team, delivered on schedule, with support around the clock.',
  about_long: 'We handle small to medium size projects: residential buildings, commercial buildings and industrial structures ranging from 50 to 1000 tons.\n\nOur experienced team works in SDS/2 (Design Data) to produce accurate erection and fabrication drawings, CNC-ready NC1, DXF and KSS files, and 3D models for BIM coordination.\n\nWe have detailed steel for hospitals, schools, churches, temples, banks, stadiums, theatres, fire stations, firing ranges, and commercial and industrial projects, and we support our customers 24×7.',
  stat_3_value: 'SDS/2',
  seo_description: 'Blue Mars Private Limited is a steel detailing company: erection and fabrication drawings, NC1/DXF/KSS files and 3D BIM models in SDS/2, with 24×7 support.',
};
const V1_SERVICE_TITLES = ['Erection & Fabrication Drawings', 'NC1, DXF & KSS Files', '3D Models for BIM', 'Accurate Detailing', 'Quick Turnaround', '24×7 Customer Support'];
// Sector of each bundled sample project (they used to be grouped by drawing type).
const V1_SAMPLE_SECTORS = {
  'industrial-platform-stair': 'Industrial', 'multi-level-steel-frame': 'Commercial', 'roof-bracing-connections': 'Industrial',
  'elevated-walkway': 'Industrial', 'gusset-plate-connection': 'Other', 'joist-bearing-detail': 'Commercial',
};

/** Map any free-text category to one of PROJECT_CATEGORIES. */
function toSector(category) {
  if (PROJECT_CATEGORIES.includes(category)) return category;
  if (/industr|plant|factory|warehouse/i.test(category)) return 'Industrial';
  if (/commerc|retail|office|mall|hotel/i.test(category)) return 'Commercial';
  return 'Other';
}

module.exports = {
  DEFAULT_SETTINGS, DEFAULT_SERVICES, PROJECT_CATEGORIES, SAMPLE_PROJECTS, DEFAULT_DRAWINGS,
  V1_SETTINGS, V1_SERVICE_TITLES, V1_SAMPLE_SECTORS, toSector,
};
