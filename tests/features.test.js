'use strict';
// Navigation menus, light/dark theme, sample drawing PDFs and page backgrounds.
const fs = require('node:fs');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, form, makeImage, PDF } = require('./helpers');

let t, admin;
before(async () => {
  t = await start();
  admin = t.client();
  assert.equal((await admin.login()).status, 303);
});
after(() => t.stop());

const pdfs = () => fs.readdirSync(t.paths.drawings);
const bgs = () => fs.readdirSync(t.paths.backgrounds);
const drawingId = async (title) => {
  const page = await admin.get('/admin/drawings');
  return page.text_.match(new RegExp(`name="id" value="(\\d+)">\\s*<h3>${title}`))[1];
};
const saveDrawing = async (fields, file) => {
  const _csrf = await admin.csrf('/admin/drawings');
  return admin.post('/admin/drawings/save', form({ _csrf, published: 'on', ...fields }, file ? [file] : []));
};

// ---- Navigation & theme -------------------------------------------------------
test('header: company name, Services and Projects dropdowns, theme switch on every page', async () => {
  for (const url of ['/', '/about', '/services', '/projects', '/drawings', '/careers', '/contact']) {
    const { text_: html } = await t.client().get(url);
    assert.match(html, /<span class="brand__name"><b><span>Blue<\/span> Mars<\/b><small>Private Limited<\/small><\/span>/, url);
    assert.equal((html.match(/<div class="dd" data-dd>/g) || []).length, 2, `${url}: two dropdowns`);
    assert.match(html, /aria-controls="dd-services"/);
    assert.match(html, /aria-controls="dd-projects"/);
    assert.match(html, /<button class="theme" type="button" data-theme-toggle/, `${url}: theme switch`);
    assert.match(html, /<meta name="color-scheme" content="light dark">/);
    assert.match(html, /<nav class="mnav" id="mnav"[\s\S]*<details class="mgroup"/, `${url}: mobile menu groups`);
  }
});

test('Services menu groups Main / Misc / Both under Steel Detailing; Projects menu lists sectors and PDFs', async () => {
  const { text_: html } = await t.client().get('/');
  const services = html.slice(html.indexOf('id="dd-services"'), html.indexOf('id="dd-projects"'));
  assert.match(services, /<a class="dd__head" href="\/services#group-steel-detailing">Steel Detailing<\/a>/);
  for (const label of ['Main Steel', 'Misc Steel', 'Both (Main + Misc)', 'BIM Services', 'Take-Off', 'Connection Design']) {
    assert.ok(services.includes(`</span>${label}</a>`), `services menu has ${label}`);
  }
  const projects = html.slice(html.indexOf('id="dd-projects"'), html.indexOf('</nav>', html.indexOf('id="dd-projects"')));
  for (const s of ['Industrial', 'Commercial', 'Other']) assert.ok(projects.includes(`href="/projects?category=${s}"`), `projects menu has ${s}`);
  for (const d of ['ISO', 'Erection Main Steel', 'Erection Misc Steel', 'Detail Sheets', 'Misc Detail Sheets', 'Joist &amp; Deck', 'Truss']) {
    assert.ok(projects.includes(`</span>${d}</a>`), `projects menu has ${d}`);
  }
  const svc = await t.client().get('/services');
  assert.match(svc.text_, /id="group-steel-detailing"/);
  assert.match(svc.text_, /id="service-1"/, 'menu items have anchors to jump to');
});

test('theme script runs before paint and the built-in artwork is served', async () => {
  const c = t.client();
  const boot = await c.get('/js/boot.js');
  assert.match(boot.text_, /bm-theme/);
  assert.match(boot.text_, /prefers-color-scheme: dark/);
  for (const f of ['frame', 'truss', 'stair', 'connection', 'plan', 'deck']) {
    const res = await c.get(`/img/bg/${f}.svg`);
    assert.equal(res.status, 200, f);
    assert.match(res.headers.get('content-type'), /image\/svg\+xml/);
    assert.ok(!/<script|on[a-z]+=/i.test(res.text_), `${f}.svg has no script`);
  }
  for (const f of ['sds2', 'tekla']) assert.equal((await c.get(`/img/software/${f}.svg`)).status, 200, f);
  const home = await c.get('/');
  assert.match(home.text_, /class="slides slides--art" aria-hidden="true" data-slides>/, 'home slideshow');
  assert.equal((home.text_.match(/<img class="slide/g) || []).length, 6);
  assert.match(home.text_, /<svg class="model__svg" viewBox="[\d. ]+"/, 'hero structure drawing');
});

// ---- Sample drawings ------------------------------------------------------------
test('sample drawing sets without a PDF are offered on request', async () => {
  const c = t.client();
  const page = await c.get('/drawings');
  assert.equal(page.status, 200);
  assert.equal((page.text_.match(/class="dcard dcard--request"/g) || []).length, 7);
  const iso = await c.get('/drawings/iso');
  assert.equal(iso.status, 302);
  assert.equal(iso.headers.get('location'), '/drawings#iso');
  assert.equal((await c.get('/drawings/does-not-exist')).status, 404);
  const contact = await c.get('/contact?sample=truss');
  assert.match(contact.text_, /Please send me your &#34;Truss&#34; sample drawings\./);
  const bogus = await c.get('/contact?sample=' + encodeURIComponent('<script>alert(1)</script>'));
  assert.ok(!bogus.text_.includes('<script>alert(1)'));
  assert.ok(!bogus.text_.includes('Please send me your'), 'unknown sample is ignored');
});

test('only real PDFs are accepted for sample drawings', async () => {
  const id = await drawingId('ISO');
  const before = pdfs().length;
  for (const [buf, name, type] of [
    [Buffer.from('<html><script>alert(1)</script></html>'), 'x.pdf', 'application/pdf'],
    [await makeImage('png', 50, 50), 'x.pdf', 'application/pdf'],
    [Buffer.from('MZ\x90\x00 not a pdf'), 'setup.exe', 'application/octet-stream'],
  ]) {
    const res = await saveDrawing({ id, title: 'ISO' }, ['pdf', buf, name, type]);
    assert.equal(res.status, 303);
  }
  assert.equal(pdfs().length, before, 'nothing written to disk');
  const page = await admin.get('/admin/drawings');
  assert.match(page.text_, /Sample drawings must be PDF files\./);
  assert.equal((await t.client().get('/drawings/iso')).status, 302, 'still no file');
});

test('an uploaded PDF opens inline from private storage', async () => {
  const id = await drawingId('ISO');
  const res = await saveDrawing({ id, title: 'ISO', sort_order: 0 }, ['pdf', PDF, 'iso.pdf', 'application/pdf']);
  assert.equal(res.status, 303);
  const [file] = pdfs();
  assert.match(file, /^[a-f0-9]{24}\.pdf$/, 'stored under a random name');

  const c = t.client();
  const pdf = await c.get('/drawings/iso');
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.headers.get('content-disposition'), 'inline; filename="Blue-Mars-iso.pdf"');
  assert.equal(pdf.headers.get('x-content-type-options'), 'nosniff');
  assert.match(pdf.headers.get('content-security-policy'), /default-src 'self'/);
  assert.ok(pdf.text_.startsWith('%PDF-'));

  const home = await c.get('/');
  assert.match(home.text_, /href="\/drawings\/iso" target="_blank" rel="noopener"/, 'menus open the PDF in a new tab');
  assert.match((await c.get('/drawings')).text_, /<a class="dcard" id="iso" href="\/drawings\/iso" target="_blank" rel="noopener"/);
  for (const p of [`/uploads/${file}`, `/uploads/drawings/${file}`, `/drawings/${file}`, `/storage/drawings/${file}`]) {
    assert.notEqual((await c.get(p)).status, 200, `${p} is not public`);
  }
});

test('drawings: unpublish hides, remove/replace deletes old files, delete cleans up', async () => {
  const id = await drawingId('ISO');
  await saveDrawing({ id, title: 'ISO', published: '' });
  const c = t.client();
  assert.equal((await c.get('/drawings/iso')).status, 404, 'unpublished set is hidden');
  assert.ok(!(await c.get('/')).text_.includes('href="/drawings/iso"'));

  const old = pdfs()[0];
  await saveDrawing({ id, title: 'ISO' }, ['pdf', PDF, 'iso2.pdf', 'application/pdf']);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(!pdfs().includes(old), 'replaced PDF removed');
  assert.equal(pdfs().length, 1);

  await saveDrawing({ id, title: 'ISO', remove_file: 'on' });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(pdfs().length, 0, 'removed PDF deleted from disk');
  assert.equal((await c.get('/drawings/iso')).status, 302);

  await saveDrawing({ title: 'Stair Details' }, ['pdf', PDF, 's.pdf', 'application/pdf']);
  assert.equal((await c.get('/drawings/stair-details')).status, 200, 'new set gets a slug from its title');
  const newId = await drawingId('Stair Details');
  const _csrf = await admin.csrf('/admin/drawings');
  await admin.post(`/admin/drawings/${newId}/delete`, { _csrf });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal((await c.get('/drawings/stair-details')).status, 404);
  assert.equal(pdfs().length, 0, 'deleting a set deletes its PDF');
});

test('drawing and background uploads require sign-in and a CSRF token', async () => {
  const anon = t.client();
  const _csrf = await anon.csrf('/contact');
  const a = await anon.post('/admin/drawings/save', form({ _csrf, title: 'Hack' }, [['pdf', PDF, 'h.pdf', 'application/pdf']]));
  assert.equal(a.status, 302);
  assert.match(a.headers.get('location'), /^\/admin\/login/);
  const b = await anon.post('/admin/backgrounds/upload', form({ _csrf, page: 'home' }, [['images', await makeImage(), 'a.jpg', 'image/jpeg']]));
  assert.equal(b.status, 302);
  const noToken = await admin.post('/admin/drawings/save', form({ title: 'No token' }, [['pdf', PDF, 'h.pdf', 'application/pdf']]));
  assert.equal(noToken.status, 403);
  const noToken2 = await admin.post('/admin/backgrounds/upload', form({ page: 'home' }, [['images', await makeImage(), 'a.jpg', 'image/jpeg']]));
  assert.equal(noToken2.status, 403);
  assert.equal(pdfs().length, 0);
  assert.equal(bgs().length, 0);
});

// ---- Page backgrounds -------------------------------------------------------------
test('background photos are re-encoded; SVG and HTML never reach disk', async () => {
  let _csrf = await admin.csrf('/admin/backgrounds');
  await admin.post('/admin/backgrounds/upload', form({ _csrf, page: 'about' }, [
    ['images', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'x.svg', 'image/svg+xml'],
    ['images', Buffer.from('<html><script>alert(1)</script></html>'), 'x.png', 'image/png'],
    ['images', await makeImage('jpeg', 3200, 1800), 'wide.jpg', 'image/jpeg'],
  ]));
  const files = bgs();
  assert.equal(files.length, 2, 'one photo stored as large + small');
  for (const f of files) {
    assert.match(f, /^[a-f0-9]{24}(-s)?\.webp$/);
    const buf = fs.readFileSync(`${t.paths.backgrounds}/${f}`);
    assert.equal(buf.subarray(8, 12).toString(), 'WEBP');
    assert.ok(!buf.includes('<script'));
  }
  const meta = await require('sharp')(`${t.paths.backgrounds}/${files.find((f) => !f.includes('-s'))}`).metadata();
  assert.ok(meta.width <= 2400, 'large photos are scaled down');

  const about = await t.client().get('/about');
  assert.match(about.text_, /class="slides slides--photo"/);
  assert.match(about.text_, /src="\/uploads\/backgrounds\/[a-f0-9]{24}\.webp" srcset="\/uploads\/backgrounds\/[a-f0-9]{24}-s\.webp 1000w/);
  const img = await t.client().get(about.text_.match(/src="(\/uploads\/backgrounds\/[a-f0-9]{24}\.webp)"/)[1]);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/webp');
  assert.match(img.headers.get('cache-control'), /immutable/);
  assert.match((await admin.get('/admin/backgrounds')).text_, /1 image\(s\) added; 1 file\(s\) were not valid images\./);

  _csrf = await admin.csrf('/admin/backgrounds');
  const bad = await admin.post('/admin/backgrounds/upload', form({ _csrf, page: '../../etc' }, [['images', await makeImage(), 'a.jpg', 'image/jpeg']]));
  assert.equal(bad.status, 404, 'unknown page rejected');
  assert.equal(bgs().length, 2);
});

test('home slideshow uses every uploaded photo; removing photos restores the drawings', async () => {
  for (let i = 0; i < 2; i++) {
    const _csrf = await admin.csrf('/admin/backgrounds');
    await admin.post('/admin/backgrounds/upload', form({ _csrf, page: 'home' }, [['images', await makeImage('png', 1600, 900), `h${i}.png`, 'image/png']]));
  }
  const home = await t.client().get('/');
  assert.match(home.text_, /class="slides slides--photo" aria-hidden="true" data-slides>/);
  assert.equal((home.text_.match(/<img class="slide/g) || []).length, 2);

  const page = await admin.get('/admin/backgrounds');
  const ids = [...page.text_.matchAll(/action="\/admin\/backgrounds\/(\d+)\/delete"/g)].map((m) => m[1]);
  assert.equal(ids.length, 3);
  for (const id of ids) {
    const _csrf = await admin.csrf('/admin/backgrounds');
    await admin.post(`/admin/backgrounds/${id}/delete`, { _csrf });
  }
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(bgs().length, 0, 'files deleted');
  assert.match((await t.client().get('/about')).text_, /class="slides slides--art"[\s\S]*?src="\/img\/bg\/frame\.svg"/);
});
