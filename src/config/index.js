'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const STORAGE_DIR = path.resolve(ROOT, process.env.STORAGE_DIR || 'storage');
const UPLOADS_DIR = path.resolve(ROOT, process.env.UPLOADS_DIR || 'public/uploads');
const paths = {
  root: ROOT,
  views: path.join(ROOT, 'views'),
  public: path.join(ROOT, 'public'),
  uploads: UPLOADS_DIR,
  projectImages: path.join(UPLOADS_DIR, 'projects'),
  backgrounds: path.join(UPLOADS_DIR, 'backgrounds'),
  storage: STORAGE_DIR,
  database: path.join(STORAGE_DIR, 'database', 'app.db'),
  resumes: path.join(STORAGE_DIR, 'private', 'resumes'),
  drawings: path.join(STORAGE_DIR, 'private', 'drawings'), // sample PDFs: streamed by /drawings/:slug, backed up with resumes
  secretKey: path.join(STORAGE_DIR, 'secret.key'),
};
for (const dir of [path.dirname(paths.database), paths.resumes, paths.drawings, paths.projectImages, paths.backgrounds]) fs.mkdirSync(dir, { recursive: true });

const isProd = process.env.NODE_ENV === 'production';

// Secret for signing sessions and CSRF tokens. Prefer the env var; otherwise
// generate one once and persist it so restarts don't sign everyone out.
function loadSecret() {
  const env = process.env.SESSION_SECRET;
  if (env && env.length >= 32) return env;
  if (env) throw new Error('SESSION_SECRET must be at least 32 characters');
  if (fs.existsSync(paths.secretKey)) return fs.readFileSync(paths.secretKey, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(paths.secretKey, secret, { mode: 0o600 });
  return secret;
}

module.exports = {
  paths,
  isProd,
  port: Number(process.env.PORT) || 3000,
  trustProxy: process.env.TRUST_PROXY || (isProd ? '1' : ''),
  secret: loadSecret(),
  siteUrl: (process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, ''),
  session: { ttlMs: 8 * 60 * 60 * 1000, cookieName: isProd ? '__Host-sid' : 'sid' },
  csrfCookie: isProd ? '__Host-csrf' : 'csrf',
  pageSize: 25,
  rateLimits: {
    forms: Number(process.env.FORM_RATE_LIMIT) || 8, // public submissions per IP / 15 min
    login: Number(process.env.LOGIN_RATE_LIMIT) || 10, // failed sign-ins per IP / 15 min
  },
  admin: { email: process.env.ADMIN_EMAIL || '', password: process.env.ADMIN_PASSWORD || '' },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || '',
  },
};
