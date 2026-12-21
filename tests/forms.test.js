'use strict';
const fs = require('node:fs');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, form, PDF } = require('./helpers');

let t, jobSlug;
before(async () => {
  t = await start();
  // Post a job through the admin panel so applications can be tested.
  const admin = t.client();
  await admin.login();
  const _csrf = await admin.csrf('/admin/jobs/new');
  await admin.post('/admin/jobs/save', { _csrf, title: 'Steel Detailer (SDS/2)', status: 'open', type: 'Full-time' });
  jobSlug = 'steel-detailer-sds-2';
});
after(() => t.stop());

const enquiry = (o = {}) => ({ name: 'Jane Fabricator', email: 'jane@example.com', phone: '+1 555 010 2030', company: 'Acme Steel', service: '3D Models for BIM', message: 'We need detailing for a 400 ton warehouse.', ...o });

test('enquiry: valid submission is stored and redirects to thank-you', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  const res = await c.post('/contact', { _csrf, ...enquiry() });
  assert.equal(res.status, 303);
  assert.match(res.headers.get('location'), /\/contact\?sent=1/);
  const thanks = await c.get('/contact?sent=1');
  assert.match(thanks.text_, /Thank you!/);
});

test('enquiry: invalid input is rejected with messages and values kept', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  const res = await c.post('/contact', { _csrf, name: 'J', email: 'not-an-email', phone: 'abc', message: 'short' });
  assert.equal(res.status, 400);
  for (const msg of ['Please enter your name', 'valid email', 'valid phone', 'a little more']) assert.ok(res.text_.includes(msg), msg);
  assert.match(res.text_, /value="not-an-email"/);
});

test('enquiry: honeypot submissions are silently discarded', async () => {
  const admin = t.client(); await admin.login();
  const before = (await admin.get('/admin/enquiries')).text_.match(/(\d+) enquiry/)[1];
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  const res = await c.post('/contact', { _csrf, ...enquiry({ website: 'http://spam.example' }) });
  assert.equal(res.status, 303);
  const after = (await admin.get('/admin/enquiries')).text_.match(/(\d+) enquiry/)[1];
  assert.equal(after, before);
});

test('enquiry: HTML is escaped everywhere it is shown (stored XSS)', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  await c.post('/contact', { _csrf, ...enquiry({ name: '<img src=x onerror=alert(1)>', message: '<script>alert("xss")</script> hello there' }) });
  const admin = t.client(); await admin.login();
  const list = await admin.get('/admin/enquiries');
  assert.ok(!list.text_.includes('<script>alert("xss")</script>'));
  assert.ok(!list.text_.includes('<img src=x'));
  assert.ok(list.text_.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('enquiry: line breaks are stripped from single-line fields (email header injection)', async () => {
  const c = t.client();
  const _csrf = await c.csrf('/contact');
  await c.post('/contact', { _csrf, ...enquiry({ name: 'Eve\r\nBcc: victim@example.com', email: 'eve@example.com' }) });
  const admin = t.client(); await admin.login();
  const csv = await admin.get('/admin/enquiries/export.csv?q=Eve');
  assert.match(csv.text_, /Eve Bcc: victim@example\.com/);
  assert.ok(!/Eve\r\nBcc/.test(csv.text_));
});

test('application: valid PDF resume is accepted and stored privately', async () => {
  const c = t.client();
  const _csrf = await c.csrf(`/careers/${jobSlug}`);
  const res = await c.post(`/careers/${jobSlug}/apply`, form({ _csrf, name: 'Ravi Kumar', email: 'ravi@example.com', experience: '4 years' }, [['resume', PDF, 'Ravi CV.pdf', 'application/pdf']]));
  assert.equal(res.status, 303);
  const stored = fs.readdirSync(t.paths.resumes);
  assert.equal(stored.length, 1);
  assert.match(stored[0], /^[a-f0-9]{24}\.pdf$/, 'random file name, original name not used on disk');
  assert.ok(!t.paths.resumes.startsWith(t.paths.uploads), 'resumes are outside the public folder');
});

test('application: files are validated by content, not extension or MIME type', async () => {
  const cases = [
    [Buffer.from('MZ\x90\x00 fake exe'), 'cv.pdf', 'application/pdf'],
    [Buffer.from('<?php system($_GET[c]); ?>'), 'cv.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    [PDF, 'cv.exe', 'application/pdf'],
    [PDF, 'cv.pdf.html', 'text/html'],
  ];
  for (const [buf, name, type] of cases) {
    const c = t.client();
    const _csrf = await c.csrf(`/careers/${jobSlug}`);
    const res = await c.post(`/careers/${jobSlug}/apply`, form({ _csrf, name: 'Bad Actor', email: 'bad@example.com' }, [['resume', buf, name, type]]));
    assert.equal(res.status, 400, name);
    assert.match(res.text_, /Resume must be a PDF, DOC or DOCX/, name);
  }
  assert.equal(fs.readdirSync(t.paths.resumes).length, 1, 'nothing extra written to disk');
});

test('application: missing resume and oversized resume are rejected', async () => {
  let c = t.client();
  let _csrf = await c.csrf(`/careers/${jobSlug}`);
  let res = await c.post(`/careers/${jobSlug}/apply`, form({ _csrf, name: 'No File', email: 'nofile@example.com' }));
  assert.equal(res.status, 400);
  assert.match(res.text_, /Please attach your resume/);

  c = t.client();
  _csrf = await c.csrf(`/careers/${jobSlug}`);
  const big = Buffer.concat([PDF, Buffer.alloc(6 * 1024 * 1024)]);
  res = await c.post(`/careers/${jobSlug}/apply`, form({ _csrf, name: 'Big File', email: 'big@example.com' }, [['resume', big, 'big.pdf', 'application/pdf']]));
  assert.equal(res.status, 413);
});

test('application: closed jobs refuse applications', async () => {
  const admin = t.client(); await admin.login();
  const _csrfA = await admin.csrf('/admin/jobs/new');
  const r = await admin.post('/admin/jobs/save', { _csrf: _csrfA, title: 'Closed Role', status: 'closed' });
  const id = r.headers.get('location').split('/').pop();
  assert.ok(id);
  const c = t.client();
  const page = await c.get('/careers/closed-role');
  assert.match(page.text_, /position is closed/);
  const _csrf = (await c.csrf('/contact'));
  const res = await c.post('/careers/closed-role/apply', form({ _csrf, name: 'Late Comer', email: 'late@example.com' }, [['resume', PDF, 'cv.pdf', 'application/pdf']]));
  assert.equal(res.status, 400);
  assert.match(res.text_, /no longer accepting/);
});
