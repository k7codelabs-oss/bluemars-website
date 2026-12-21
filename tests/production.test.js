'use strict';
// Production mode: secure cookies, HSTS, strict transport.
process.env.NODE_ENV = 'production';
process.env.SESSION_SECRET = 'x'.repeat(64);
process.env.TRUST_PROXY = '1';
process.env.SITE_URL = 'https://www.example-company.test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers');

let t;
before(async () => { t = await start(); });
after(() => t.stop());

const https = { 'x-forwarded-proto': 'https' }; // as set by the reverse proxy

test('HSTS and upgrade-insecure-requests are enabled', async () => {
  const res = await t.client().get('/', { headers: https });
  assert.match(res.headers.get('strict-transport-security'), /max-age=31536000; includeSubDomains/);
  assert.match(res.headers.get('content-security-policy'), /upgrade-insecure-requests/);
});

test('cookies are Secure and use the __Host- prefix', async () => {
  const c = t.client();
  const page = await c.get('/admin/login', { headers: https });
  const csrf = page.headers.getSetCookie().find((x) => x.startsWith('__Host-csrf='));
  assert.ok(csrf, '__Host-csrf cookie');
  assert.match(csrf, /Secure/); assert.match(csrf, /Path=\//); assert.ok(!/Domain=/i.test(csrf));

  const _csrf = page.text_.match(/name="_csrf" value="([^"]+)"/)[1];
  const res = await c.post('/admin/login', { _csrf, email: 'admin@test.local', password: 'Correct-Horse-42' }, { headers: https });
  assert.equal(res.status, 303);
  const sid = res.headers.getSetCookie().find((x) => x.startsWith('__Host-sid='));
  assert.ok(sid, '__Host-sid cookie');
  assert.match(sid, /Secure/); assert.match(sid, /HttpOnly/); assert.match(sid, /SameSite=Lax/);
  assert.equal((await c.get('/admin', { headers: https })).status, 200);
});

test('canonical URLs and sitemap use SITE_URL', async () => {
  const home = await t.client().get('/', { headers: https });
  assert.match(home.text_, /<link rel="canonical" href="https:\/\/www\.example-company\.test\/">/);
  const sitemap = await t.client().get('/sitemap.xml', { headers: https });
  assert.match(sitemap.text_, /<loc>https:\/\/www\.example-company\.test\/projects<\/loc>/);
});

test('a weak SESSION_SECRET refuses to start', () => {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, ['-e', "require('./src/config')"], { env: { ...process.env, SESSION_SECRET: 'too-short' }, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /SESSION_SECRET must be at least 32 characters/);
});
