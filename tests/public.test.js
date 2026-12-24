'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers');

let t;
before(async () => { t = await start(); });
after(() => t.stop());

test('every public page renders', async () => {
  const c = t.client();
  for (const url of ['/', '/about', '/services', '/projects', '/drawings', '/careers', '/contact']) {
    const res = await c.get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.match(res.text_, /Blue Mars Private Limited/, `${url} shows company name`);
    assert.match(res.text_, /<link rel="canonical"/, `${url} has canonical link`);
  }
});

test('home page shows real company content and seeded samples', async () => {
  const { text_: html } = await t.client().get('/');
  for (const s of ['Structural Steel Detailing', 'Misc Steel Detailing', 'BIM Services', 'Material Take-Off', 'Connection Design', 'steel@bluemarsengg.com', 'SDS/2', 'Tekla', 'Hospitals']) {
    assert.ok(html.includes(s), `home includes ${s}`);
  }
  assert.equal((html.match(/class="pcard"/g) || []).length, 6, 'six featured samples');
  assert.match(html, /class="splash"/, 'splash markup present');
  assert.match(html, /<em>drawn right<\/em>/, 'accent heading rendered');
  assert.ok(!/NC1|DXF|KSS/.test(html), 'NC1 / DXF / KSS removed');
  assert.ok(!html.includes('Steel Detailing Company · SDS/2'), 'eyebrow no longer names SDS/2');
  assert.match(html, /class="stat__logos" role="img" aria-label="SDS\/2 and Tekla"/, 'software shown as logos');
  assert.match(html, /<details class="tag tag--1 tag--menu" data-menu>/, 'sample drawings menu in the hero');
  assert.match(html, /class="brand__name"><b><span>Blue<\/span> Mars<\/b><small>Private Limited<\/small>/, 'company name beside the logo');
});

test('project listing, category filter and detail page', async () => {
  const c = t.client();
  const all = await c.get('/projects');
  assert.equal((all.text_.match(/class="pcard"/g) || []).length, 6);
  const counts = { Industrial: 3, Commercial: 2, Other: 1 };
  for (const [cat, n] of Object.entries(counts)) {
    const filtered = await c.get('/projects?category=' + cat);
    assert.equal((filtered.text_.match(/class="pcard"/g) || []).length, n, cat);
    assert.match(filtered.text_, new RegExp(`<h1[^>]*>${cat} <em>projects</em>`), `${cat} heading`);
    assert.match(filtered.text_, new RegExp(`href="/projects\\?category=${cat}" class="is-active" aria-current="page"`), `${cat} filter marked current`);
  }
  const detail = await c.get('/projects/multi-level-steel-frame');
  assert.equal(detail.status, 200);
  assert.match(detail.text_, /data-gallery-main/);
  assert.match(detail.text_, /\/uploads\/projects\/[a-f0-9]{24}\.webp/);
});

test('unknown pages and unpublished items return 404', async () => {
  const c = t.client();
  for (const url of ['/nope', '/projects/does-not-exist', '/careers/does-not-exist']) {
    const res = await c.get(url);
    assert.equal(res.status, 404, url);
    assert.match(res.text_, /Page not found/);
  }
});

test('careers page shows an empty state when no jobs are open', async () => {
  const { text_: html } = await t.client().get('/careers');
  assert.match(html, /No open roles/);
  assert.match(html, /mailto:steel@bluemarsengg\.com/);
});

test('robots.txt and sitemap.xml', async () => {
  const c = t.client();
  const robots = await c.get('/robots.txt');
  assert.match(robots.text_, /Disallow: \/admin/);
  const sitemap = await c.get('/sitemap.xml');
  assert.match(sitemap.headers.get('content-type'), /xml/);
  assert.match(sitemap.text_, /\/projects\/industrial-platform-stair<\/loc>/);
});

test('static assets: fonts, css, js and logo are served with caching', async () => {
  const c = t.client();
  for (const url of ['/css/site.css', '/js/site.js', '/js/boot.js', '/fonts/geist.woff2', '/img/logo.png', '/img/icons.svg']) {
    const res = await c.get(url);
    assert.equal(res.status, 200, url);
  }
  const { text_: html } = await c.get('/');
  const img = html.match(/\/uploads\/projects\/([a-f0-9]{24}-t\.webp)/)[1];
  const up = await c.get('/uploads/projects/' + img);
  assert.equal(up.status, 200);
  assert.match(up.headers.get('cache-control'), /max-age=31536000.*immutable/);
});

test('responses are compressed when the client accepts gzip', async () => {
  const res = await fetch(t.base + '/', { headers: { 'accept-encoding': 'gzip' } });
  assert.equal(res.headers.get('content-encoding'), 'gzip');
});

test('contact form pre-selects a service from the query string', async () => {
  const { text_: html } = await t.client().get('/contact?service=' + encodeURIComponent('BIM Services'));
  assert.match(html, /<option selected>BIM Services<\/option>/);
  for (const s of ['Structural Steel Detailing', 'Misc Steel Detailing', 'Main + Misc Steel Detailing', 'Material Take-Off', 'Connection Design']) assert.ok(html.includes(`<option >${s}</option>`), `contact offers ${s}`);
});
