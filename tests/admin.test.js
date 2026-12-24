'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, form, makeImage, PDF, ADMIN } = require('./helpers');

let t, admin;
before(async () => {
  t = await start();
  admin = t.client();
  const res = await admin.login();
  assert.equal(res.status, 303);
});
after(() => t.stop());

const files = () => new Set(fs.readdirSync(t.paths.projectImages));

test('every admin page renders for a signed-in admin', async () => {
  for (const url of ['/admin', '/admin/projects', '/admin/projects/new', '/admin/projects/1', '/admin/jobs', '/admin/jobs/new',
    '/admin/enquiries', '/admin/applications', '/admin/services', '/admin/settings', '/admin/account', '/admin/drawings', '/admin/backgrounds']) {
    const res = await admin.get(url);
    assert.equal(res.status, 200, url);
    assert.match(res.text_, /Signed in as/, url);
  }
  assert.equal((await admin.get('/admin/projects/9999')).status, 404);
});

test('projects: create with images, choose cover, delete image, delete project', async () => {
  const before = files();
  let _csrf = await admin.csrf('/admin/projects/new');
  const res = await admin.post('/admin/projects/save', form(
    { _csrf, title: 'Hospital Wing', category: 'Healthcare', location: 'Toronto', year: '2025', published: 'on', featured: 'on', description: 'First para.\n\nSecond para.' },
    [['images', await makeImage('jpeg', 2400, 1600), 'a.jpg', 'image/jpeg'], ['images', await makeImage('png'), 'b.png', 'image/png'], ['images', Buffer.from('not an image'), 'c.jpg', 'image/jpeg']],
  ));
  assert.equal(res.status, 303);
  const id = res.headers.get('location').split('/').pop();
  const added = [...files()].filter((f) => !before.has(f));
  assert.equal(added.length, 4, 'two valid images -> full + thumb each; invalid one skipped');
  assert.ok(added.every((f) => /^[a-f0-9]{24}(-t)?\.webp$/.test(f)), 'images re-encoded to WebP with random names');

  const sharp = require('sharp');
  const full = added.find((f) => !f.includes('-t'));
  const meta = await sharp(path.join(t.paths.projectImages, full)).metadata();
  assert.ok(meta.width <= 1800 && meta.height <= 1800, 'large images are downscaled');

  let page = await admin.get(`/admin/projects/${id}`);
  assert.match(page.text_, /1 file\(s\) were not valid images/);
  const imageIds = [...page.text_.matchAll(/name="delete_images" value="(\d+)"/g)].map((m) => m[1]);
  assert.equal(imageIds.length, 2);

  const pub = await t.client().get('/projects/hospital-wing');
  assert.equal(pub.status, 200);
  assert.match(pub.text_, /<p>First para\.<\/p><p>Second para\.<\/p>/);

  _csrf = await admin.csrf(`/admin/projects/${id}`);
  await admin.post('/admin/projects/save', form({ _csrf, id, title: 'Hospital Wing', published: 'on', cover_image: imageIds[1], delete_images: imageIds[0] }));
  page = await admin.get(`/admin/projects/${id}`);
  assert.equal([...page.text_.matchAll(/name="delete_images"/g)].length, 1);
  assert.match(page.text_, new RegExp(`value="${imageIds[1]}" checked`));
  await new Promise((r) => setTimeout(r, 100));
  assert.equal([...files()].filter((f) => !before.has(f)).length, 2, 'deleted image files removed from disk');

  _csrf = await admin.csrf('/admin/projects');
  await admin.post(`/admin/projects/${id}/delete`, { _csrf });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal((await t.client().get('/projects/hospital-wing')).status, 404);
  assert.equal([...files()].filter((f) => !before.has(f)).length, 0, 'all files of a deleted project removed');
});

test('projects: unpublished projects are hidden from the public site', async () => {
  const _csrf = await admin.csrf('/admin/projects/new');
  await admin.post('/admin/projects/save', form({ _csrf, title: 'Secret Draft' }));
  assert.equal((await t.client().get('/projects/secret-draft')).status, 404);
  assert.ok(!(await t.client().get('/projects')).text_.includes('Secret Draft'));
  assert.ok(!(await t.client().get('/sitemap.xml')).text_.includes('secret-draft'));
});

test('projects: duplicate titles get unique slugs; title is required', async () => {
  for (let i = 0; i < 2; i++) {
    const _csrf = await admin.csrf('/admin/projects/new');
    await admin.post('/admin/projects/save', form({ _csrf, title: 'Twin Towers Annex', published: 'on' }));
  }
  assert.equal((await t.client().get('/projects/twin-towers-annex')).status, 200);
  assert.equal((await t.client().get('/projects/twin-towers-annex-2')).status, 200);
  const _csrf = await admin.csrf('/admin/projects/new');
  const res = await admin.post('/admin/projects/save', form({ _csrf, title: '  ' }));
  assert.equal(res.status, 400);
  assert.match(res.text_, /Title is required/);
});

test('jobs: post, edit, close, delete', async () => {
  let _csrf = await admin.csrf('/admin/jobs/new');
  let res = await admin.post('/admin/jobs/save', { _csrf, title: 'BIM Coordinator', department: 'BIM', location: 'Remote', type: 'Contract', description: 'Run clash detection\nPrepare reports', requirements: 'Navisworks', status: 'open', closing_date: '2027-01-31' });
  const id = res.headers.get('location').split('/').pop();
  let pub = await t.client().get('/careers');
  assert.match(pub.text_, /BIM Coordinator/);
  const detail = await t.client().get('/careers/bim-coordinator');
  assert.match(detail.text_, /<li>Run clash detection<\/li><li>Prepare reports<\/li>/);
  assert.match(detail.text_, /31 Jan 2027/);

  _csrf = await admin.csrf(`/admin/jobs/${id}`);
  await admin.post('/admin/jobs/save', { _csrf, id, title: 'BIM Coordinator', status: 'closed', type: 'Not-a-type' });
  pub = await t.client().get('/careers');
  assert.ok(!pub.text_.includes('BIM Coordinator'), 'closed jobs are hidden from the list');
  assert.match((await admin.get(`/admin/jobs/${id}`)).text_, /<option selected>Full-time<\/option>/, 'invalid type falls back');

  _csrf = await admin.csrf('/admin/jobs');
  await admin.post(`/admin/jobs/${id}/delete`, { _csrf });
  assert.equal((await t.client().get('/careers/bim-coordinator')).status, 404);
});

test('enquiries: list, search, filter, update status and notes, export, delete', async () => {
  const c = t.client();
  let _csrf = await c.csrf('/contact');
  await c.post('/contact', { _csrf, name: 'Bob Builder', email: 'bob@example.com', company: '=HYPERLINK("http://evil")', message: 'Need a quote for a school gym.' });

  let list = await admin.get('/admin/enquiries?q=Bob');
  assert.match(list.text_, /Bob Builder/);
  const id = list.text_.match(/href="\/admin\/enquiries\/(\d+)"><b>Bob Builder/)[1];
  assert.match((await admin.get('/admin')).text_, /Bob Builder/, 'shown on dashboard');

  _csrf = await admin.csrf(`/admin/enquiries/${id}`);
  await admin.post(`/admin/enquiries/${id}`, { _csrf, status: 'in_progress', notes: 'Called back on Monday' });
  const detail = await admin.get(`/admin/enquiries/${id}`);
  assert.match(detail.text_, /Called back on Monday/);
  assert.match(detail.text_, /value="in_progress" selected/);
  assert.match((await admin.get('/admin/enquiries?status=in_progress')).text_, /Bob Builder/);
  assert.ok(!(await admin.get('/admin/enquiries?status=closed')).text_.includes('Bob Builder'));

  const csv = await admin.get('/admin/enquiries/export.csv?q=Bob');
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(csv.headers.get('content-disposition'), /attachment; filename="?enquiries-/);
  assert.match(csv.text_, /"'=HYPERLINK\(""http:\/\/evil""\)"/, 'formula injection neutralised');

  _csrf = await admin.csrf('/admin/enquiries');
  await admin.post(`/admin/enquiries/${id}/delete`, { _csrf });
  assert.equal((await admin.get(`/admin/enquiries/${id}`)).status, 404);
});

test('applications: view, download resume, update status, delete removes file', async () => {
  let _csrf = await admin.csrf('/admin/jobs/new');
  await admin.post('/admin/jobs/save', { _csrf, title: 'Checker', status: 'open' });
  const c = t.client();
  _csrf = await c.csrf('/careers/checker');
  await c.post('/careers/checker/apply', form({ _csrf, name: 'Anita Rao', email: 'anita@example.com', cover_letter: 'Hello <b>team</b>' }, [['resume', PDF, '../../etc/passwd.pdf', 'application/pdf']]));

  const list = await admin.get('/admin/applications');
  const id = list.text_.match(/href="\/admin\/applications\/(\d+)"><b>Anita Rao/)[1];
  const detail = await admin.get(`/admin/applications/${id}`);
  assert.match(detail.text_, /Hello &lt;b&gt;team&lt;\/b&gt;/);

  const dl = await admin.get(`/admin/applications/${id}/resume`);
  assert.equal(dl.status, 200);
  assert.match(dl.headers.get('content-disposition'), /attachment; filename="?Anita_Rao_resume\.pdf/);
  assert.ok(dl.text_.startsWith('%PDF'));

  _csrf = await admin.csrf(`/admin/applications/${id}`);
  await admin.post(`/admin/applications/${id}`, { _csrf, status: 'shortlisted' });
  assert.match((await admin.get('/admin/applications?status=shortlisted')).text_, /Anita Rao/);

  const before = fs.readdirSync(t.paths.resumes).length;
  await admin.post(`/admin/applications/${id}/delete`, { _csrf });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(fs.readdirSync(t.paths.resumes).length, before - 1);
  assert.equal((await admin.get(`/admin/applications/${id}/resume`)).status, 404);
});

test('services: add, edit, delete; invalid icon falls back', async () => {
  let _csrf = await admin.csrf('/admin/services');
  await admin.post('/admin/services/save', { _csrf, title: 'Steel Erection Support', summary: 'Engineered connections.', icon: '"><script>', published: 'on', menu_group: 'Steel Detailing', menu_label: 'Erection support' });
  const pub = await t.client().get('/services');
  assert.match(pub.text_, /Steel Erection Support/);
  assert.match(pub.text_, /class="dd__item" href="\/services#service-\d+"><span class="dd__ic">[\s\S]*?<\/span>Erection support<\/a>/, 'joins the Steel Detailing dropdown');
  assert.ok(!pub.text_.includes('"><script>'));
  const page = await admin.get('/admin/services');
  const id = page.text_.match(/name="id" value="(\d+)">\s*<h3>Steel Erection Support/)[1];
  _csrf = await admin.csrf('/admin/services');
  await admin.post(`/admin/services/${id}/delete`, { _csrf });
  assert.ok(!(await t.client().get('/services')).text_.includes('Steel Erection Support'));
});

test('settings: saved values appear on the site; unsafe social URLs are dropped', async () => {
  const _csrf = await admin.csrf('/admin/settings');
  await admin.post('/admin/settings', { _csrf, phone: '+91 98765 43210', hero_title: 'Precise *steel* drawings', linkedin: 'javascript:alert(1)', facebook: 'https://facebook.com/bluemars', unknown_key: 'ignored' });
  const home = await t.client().get('/');
  assert.match(home.text_, /\+91 98765 43210/);
  assert.match(home.text_, /Precise <em>steel<\/em> drawings/);
  assert.match(home.text_, /https:\/\/facebook\.com\/bluemars/);
  assert.ok(!home.text_.includes('javascript:alert'));
});

test('account: wrong current password rejected; change signs out other sessions', async () => {
  const other = t.client();
  await other.login();
  assert.equal((await other.get('/admin')).status, 200);

  let _csrf = await admin.csrf('/admin/account');
  let res = await admin.post('/admin/account', { _csrf, current: 'wrong', password: 'short', password2: 'different' });
  assert.equal(res.status, 400);
  for (const m of ['Current password is incorrect', 'at least 10 characters', 'do not match']) assert.ok(res.text_.includes(m));

  _csrf = await admin.csrf('/admin/account');
  res = await admin.post('/admin/account', { _csrf, current: ADMIN.password, password: 'New-Password-2026', password2: 'New-Password-2026' });
  assert.equal(res.status, 303);
  assert.equal((await admin.get('/admin')).status, 200, 'current session stays signed in');
  assert.equal((await other.get('/admin')).status, 302, 'other sessions are signed out');
  assert.equal((await t.client().login(ADMIN.email, ADMIN.password)).status, 401, 'old password no longer works');
  assert.equal((await t.client().login(ADMIN.email, 'New-Password-2026')).status, 303);
});

test('logout destroys the session', async () => {
  const c = t.client();
  await c.login(ADMIN.email, 'New-Password-2026');
  const _csrf = await c.csrf('/admin');
  const res = await c.post('/admin/logout', { _csrf });
  assert.equal(res.status, 303);
  assert.equal((await c.get('/admin')).status, 302);
});
