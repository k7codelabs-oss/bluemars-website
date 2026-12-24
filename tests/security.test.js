'use strict';
const fs = require('node:fs');
const http = require('node:http');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, form, makeImage, PDF } = require('./helpers');

let t;
before(async () => { t = await start(); });
after(() => t.stop());

/** Raw GET without URL normalisation (fetch would collapse "../"). */
function rawGet(rawPath) {
  const { hostname, port } = new URL(t.base);
  return new Promise((resolve, reject) => {
    http.get({ hostname, port, path: rawPath }, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject);
  });
}

/** All routes declared on a router, with :params filled in. */
function routesOf(router) {
  return router.stack.filter((l) => l.route).flatMap((l) =>
    Object.keys(l.route.methods).map((m) => ({ method: m.toUpperCase(), path: l.route.path.replace(/:id/g, '1').replace(/:slug/g, 'x') })));
}

// ---- Headers ----------------------------------------------------------------
test('security headers on every response', async () => {
  for (const url of ['/', '/contact', '/admin/login', '/css/site.css', '/nope']) {
    const res = await t.client().get(url);
    const h = Object.fromEntries(res.headers);
    const csp = h['content-security-policy'];
    assert.ok(csp, `${url} has CSP`);
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'(;|$)/, 'no inline or eval scripts');
    assert.match(csp, /style-src 'self'(;|$)/, 'no inline styles');
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/, 'clickjacking protection');
    assert.match(csp, /base-uri 'self'/);
    assert.match(csp, /form-action 'self'/);
    assert.equal(h['x-content-type-options'], 'nosniff');
    assert.equal(h['x-frame-options'], 'SAMEORIGIN');
    assert.equal(h['referrer-policy'], 'strict-origin-when-cross-origin');
    assert.equal(h['cross-origin-opener-policy'], 'same-origin');
    assert.equal(h['cross-origin-resource-policy'], 'same-origin');
    assert.match(h['permissions-policy'], /camera=\(\)/);
    assert.equal(h['x-powered-by'], undefined, 'framework not disclosed');
  }
});

test('templates contain no inline scripts or style attributes (CSP-compatible)', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
  for (const file of walk('views')) {
    const src = fs.readFileSync(file, 'utf8');
    assert.ok(!/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/i.test(src), `${file}: inline <script>`);
    assert.ok(!/\sstyle="/i.test(src), `${file}: style attribute`);
    assert.ok(!/\son[a-z]+="/i.test(src), `${file}: inline event handler`);
  }
});

test('admin pages are never cached or indexed', async () => {
  const c = t.client(); await c.login();
  for (const url of ['/admin/login', '/admin', '/admin/enquiries']) {
    const res = await c.get(url);
    assert.equal(res.headers.get('cache-control'), 'no-store', url);
    assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow', url);
  }
});

// ---- Authentication & authorisation ----------------------------------------
test('every admin route requires a signed-in admin', async () => {
  const routes = routesOf(require('../src/routes/admin.routes')).filter((r) => !/^\/(login|logout)$/.test(r.path));
  assert.ok(routes.length >= 25, `found ${routes.length} admin routes`);
  const anon = t.client();
  const _csrf = await anon.csrf('/contact'); // valid token, but no session
  for (const r of routes) {
    const res = r.method === 'GET' ? await anon.get('/admin' + r.path) : await anon.post('/admin' + r.path, { _csrf });
    assert.equal(res.status, 302, `${r.method} /admin${r.path} should redirect`);
    assert.match(res.headers.get('location'), /^\/admin\/login/, `${r.method} /admin${r.path}`);
  }
});

test('login: generic error, no user enumeration', async () => {
  const unknown = await t.client().login('nobody@test.local', 'whatever-123');
  const wrongPw = await t.client().login('admin@test.local', 'whatever-123');
  assert.equal(unknown.status, 401);
  assert.equal(wrongPw.status, 401);
  const msg = (r) => r.text_.match(/<div class="alert[^>]*>([^<]*)</)[1];
  assert.equal(msg(unknown), msg(wrongPw));
});

test('login: session id is regenerated (no session fixation) and cookie is HttpOnly + SameSite', async () => {
  const c = t.client();
  c.jar.set('sid', 's%3Aattacker-chosen-id.fake');
  const _csrf = await c.csrf('/admin/login');
  const res = await c.post('/admin/login', { _csrf, email: 'admin@test.local', password: 'Correct-Horse-42' });
  const cookie = res.headers.getSetCookie().find((x) => x.startsWith('sid='));
  assert.ok(cookie, 'new session cookie issued');
  assert.ok(!cookie.includes('attacker-chosen-id'));
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  const csrf = (await t.client().get('/')).headers.getSetCookie().find((x) => x.startsWith('csrf='));
  assert.match(csrf, /HttpOnly/i);
  assert.match(csrf, /SameSite=Strict/i);
});

test('visitors do not get a session (no tracking cookie, no session table growth)', async () => {
  const res = await t.client().get('/');
  assert.ok(!res.headers.getSetCookie().some((c) => c.startsWith('sid=')));
});

test('login redirect cannot be used as an open redirect', async () => {
  for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example', 'javascript:alert(1)', '/admin@evil.example']) {
    const c = t.client();
    const _csrf = await c.csrf('/admin/login');
    const res = await c.post('/admin/login', { _csrf, email: 'admin@test.local', password: 'Correct-Horse-42', next });
    const loc = res.headers.get('location');
    assert.ok(loc.startsWith('/admin') && !loc.startsWith('//'), `${next} -> ${loc}`);
    assert.ok(!/evil/.test(loc), `${next} -> ${loc}`);
  }
});

// ---- CSRF -------------------------------------------------------------------
test('every state-changing route rejects requests without a valid CSRF token', async () => {
  const admin = t.client(); await admin.login();
  const routes = [
    ...routesOf(require('../src/routes/admin.routes')).filter((r) => r.method === 'POST').map((r) => ({ ...r, path: '/admin' + r.path })),
    ...routesOf(require('../src/routes/site.routes')).filter((r) => r.method === 'POST'),
  ];
  assert.ok(routes.length >= 15, `found ${routes.length} POST routes`);
  for (const r of routes) {
    const missing = await admin.post(r.path, { name: 'x' });
    assert.equal(missing.status, 403, `${r.path} without token`);
    const forged = await admin.post(r.path, { _csrf: 'forged-token' });
    assert.equal(forged.status, 403, `${r.path} with forged token`);
  }
});

test('a token stolen from another browser is useless', async () => {
  const victim = t.client();
  const token = await victim.csrf('/contact');
  const attacker = t.client();
  await attacker.get('/'); // attacker has their own csrf cookie
  const res = await attacker.post('/contact', { _csrf: token, name: 'Mallory', email: 'm@example.com', message: 'forged request here' });
  assert.equal(res.status, 403);
});

// ---- Injection --------------------------------------------------------------
test('SQL injection attempts are treated as plain text', async () => {
  const admin = t.client(); await admin.login();
  for (const q of ["' OR 1=1 --", '"; DROP TABLE enquiries; --', "%' UNION SELECT password_hash FROM users --"]) {
    const res = await admin.get('/admin/enquiries?q=' + encodeURIComponent(q));
    assert.equal(res.status, 200);
    assert.ok(!res.text_.includes('scrypt$'), 'no hashes leaked');
  }
  const res = await t.client().get('/projects?category=' + encodeURIComponent("' OR '1'='1"));
  assert.equal(res.status, 200);
  assert.equal((res.text_.match(/class="pcard"/g) || []).length, 6, 'unknown category is ignored, not run as SQL');
  assert.equal((await admin.get('/admin/enquiries')).status, 200, 'tables intact');
});

test('reflected input is escaped (reflected XSS)', async () => {
  const res = await t.client().get('/contact?service=' + encodeURIComponent('"><script>alert(1)</script>'));
  assert.ok(!res.text_.includes('<script>alert(1)</script>'));
  const p = await t.client().get('/projects?category=' + encodeURIComponent('<svg onload=alert(1)>'));
  assert.ok(!p.text_.includes('<svg onload'));
});

// ---- Files ------------------------------------------------------------------
test('path traversal cannot reach source, database or private resumes', async () => {
  for (const p of ['/../src/app.js', '/uploads/../../storage/database/app.db', '/css/..%2f..%2fsrc%2fconfig%2findex.js',
    '/uploads/..%2f..%2fstorage%2fsecret.key', '/%2e%2e/package.json', '/.env', '/storage/database/app.db', '/package.json']) {
    const res = await rawGet(p);
    assert.notEqual(res.status, 200, p);
    assert.ok(!/loadSecret|SQLite format|"dependencies"/.test(res.body), `${p} leaked content`);
  }
});

test('uploaded images are re-encoded: SVG, HTML and script payloads never reach disk', async () => {
  const admin = t.client(); await admin.login();
  const before = new Set(fs.readdirSync(t.paths.projectImages));
  const polyglot = Buffer.concat([await makeImage('jpeg', 200, 200), Buffer.from('<script>alert(document.cookie)</script>')]);
  const _csrf = await admin.csrf('/admin/projects/new');
  await admin.post('/admin/projects/save', form({ _csrf, title: 'Upload Attack', published: 'on' }, [
    ['images', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'x.svg', 'image/svg+xml'],
    ['images', Buffer.from('<html><script>alert(1)</script></html>'), 'x.png', 'image/png'],
    ['images', polyglot, 'poly.jpg', 'image/jpeg'],
  ]));
  const added = fs.readdirSync(t.paths.projectImages).filter((f) => !before.has(f));
  assert.equal(added.length, 2, 'only the real JPEG survives (as full + thumbnail)');
  for (const f of added) {
    assert.match(f, /\.webp$/);
    assert.ok(!fs.readFileSync(`${t.paths.projectImages}/${f}`).includes('<script'), 'payload stripped by re-encoding');
  }
});

test('resumes are never publicly reachable', async () => {
  const admin = t.client(); await admin.login();
  let _csrf = await admin.csrf('/admin/jobs/new');
  await admin.post('/admin/jobs/save', { _csrf, title: 'Modeler', status: 'open' });
  const c = t.client();
  _csrf = await c.csrf('/careers/modeler');
  await c.post('/careers/modeler/apply', form({ _csrf, name: 'Sam Lee', email: 'sam@example.com' }, [['resume', PDF, 'cv.pdf', 'application/pdf']]));
  const [file] = fs.readdirSync(t.paths.resumes);
  for (const p of [`/uploads/${file}`, `/uploads/resumes/${file}`, `/private/resumes/${file}`, `/${file}`]) {
    assert.notEqual((await rawGet(p)).status, 200, p);
  }
  assert.equal((await t.client().get('/admin/applications/1/resume')).status, 302, 'download requires sign-in');
});

// ---- Limits & errors --------------------------------------------------------
test('oversized request bodies are rejected', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  const res = await c.post('/contact', { _csrf, name: 'Big', email: 'big@example.com', message: 'x'.repeat(300 * 1024) });
  assert.equal(res.status, 413);
});

test('overlong fields are truncated, not stored in full', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  await c.post('/contact', { _csrf, name: 'N'.repeat(5000), email: 'long@example.com', message: 'Long name test message' });
  const admin = t.client(); await admin.login();
  const csv = await admin.get('/admin/enquiries/export.csv?q=long%40example.com');
  assert.ok(csv.text_.includes('N'.repeat(120)) && !csv.text_.includes('N'.repeat(121)));
});

test('errors never leak stack traces or internals', async () => {
  for (const p of ['/%E0%A4%A', '/projects/%', '/admin/applications/abc/resume']) {
    const res = await rawGet(p);
    assert.ok(res.status >= 300, p);
    assert.ok(!/at [\w.]+ \(|node_modules|\\src\\|\/src\//.test(res.body), `${p} leaked a stack trace`);
  }
});
