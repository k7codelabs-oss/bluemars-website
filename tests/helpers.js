'use strict';
// Test harness: boots the app on a random port with an isolated temp database and
// upload folder, and provides a small cookie-aware HTTP client.
// Must be required BEFORE anything from src/ (config reads env at load time).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-test-'));
process.env.STORAGE_DIR = path.join(TMP, 'storage');
process.env.UPLOADS_DIR = path.join(TMP, 'uploads');
process.env.FORM_RATE_LIMIT ??= '1000';
process.env.LOGIN_RATE_LIMIT ??= '1000';
delete process.env.SMTP_HOST;

const ADMIN = { email: 'admin@test.local', password: 'Correct-Horse-42' };

async function start() {
  const app = require('../src/app');
  await require('../src/services/user.service').createOrReset(ADMIN.email, ADMIN.password, 'Test Admin');
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    paths: require('../src/config').paths,
    client: () => new Client(base),
    async stop() {
      await new Promise((r) => server.close(r));
      server.closeAllConnections?.();
      require('../src/database/connection').db.close();
      try { fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* temp dir; OS cleans up */ }
    },
  };
}

class Client {
  constructor(base) { this.base = base; this.jar = new Map(); }

  cookieHeader() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }

  async request(method, url, { body, headers = {}, redirect = 'manual' } = {}) {
    const h = { ...headers };
    if (this.jar.size) h.cookie = this.cookieHeader();
    if (body && !(body instanceof FormData) && typeof body === 'object') {
      body = new URLSearchParams(body).toString();
      h['content-type'] = 'application/x-www-form-urlencoded';
    }
    const res = await fetch(this.base + url, { method, body, headers: h, redirect });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i), value = pair.slice(i + 1);
      if (/expires=Thu, 01 Jan 1970/i.test(c) || value === '') this.jar.delete(name); else this.jar.set(name, value);
    }
    res.text_ = await res.text();
    return res;
  }
  get(url, opts) { return this.request('GET', url, opts); }
  post(url, body, opts = {}) { return this.request('POST', url, { ...opts, body }); }

  /** Load a page and return the CSRF token embedded in its form. */
  async csrf(url) {
    const res = await this.get(url);
    const m = res.text_.match(/name="_csrf" value="([^"]+)"/);
    if (!m) throw new Error(`No CSRF token on ${url} (status ${res.status})`);
    return m[1];
  }

  async login(email = ADMIN.email, password = ADMIN.password) {
    const _csrf = await this.csrf('/admin/login');
    return this.post('/admin/login', { _csrf, email, password });
  }
}

/** Build multipart form data; files are [field, buffer, filename, type]. */
function form(fields = {}, files = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) [].concat(v).forEach((x) => fd.append(k, String(x)));
  for (const [field, buf, name, type] of files) fd.append(field, new Blob([buf], { type }), name);
  return fd;
}

/** Small valid images generated on the fly. */
async function makeImage(format = 'jpeg', w = 800, h = 600) {
  const sharp = require('sharp');
  return sharp({ create: { width: w, height: h, channels: 3, background: '#2058d6' } })[format]().toBuffer();
}

const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

module.exports = { start, form, makeImage, PDF, ADMIN };
