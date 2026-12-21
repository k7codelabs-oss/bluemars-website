'use strict';
// Runs with the real production limits (8 submissions / 10 failed logins per 15 minutes).
process.env.FORM_RATE_LIMIT = '8';
process.env.LOGIN_RATE_LIMIT = '10';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start } = require('./helpers');

let t;
before(async () => { t = await start(); });
after(() => t.stop());

test('public forms are rate limited per IP', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  const statuses = [];
  for (let i = 0; i < 10; i++) {
    const res = await c.post('/contact', { _csrf, name: 'Flood', email: `f${i}@example.com`, message: 'Spam message number ' + i });
    statuses.push(res.status);
  }
  assert.deepEqual(statuses.slice(0, 8), Array(8).fill(303));
  assert.equal(statuses[8], 429);
  const blocked = await c.post('/contact', { _csrf, name: 'Flood', email: 'x@example.com', message: 'one more try' });
  assert.match(blocked.text_, /Too many submissions/);
  assert.ok(blocked.headers.get('ratelimit-policy') || blocked.headers.get('ratelimit'), 'standard RateLimit headers');
});

test('failed logins are rate limited (brute-force protection)', async () => {
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push((await t.client().login('admin@test.local', 'wrong-password-' + i)).status);
  assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
  assert.equal(statuses[10], 429);
  // Even the correct password is refused while the IP is locked out.
  assert.equal((await t.client().login()).status, 429);
});
