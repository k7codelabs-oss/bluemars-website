# Blue Mars Private Limited: Website + CMS

The website of Blue Mars Private Limited, a steel detailing company. It is fast, secure and server-rendered, with an admin panel to:

- **Upload projects / portfolio** with image galleries (auto-converted to optimized WebP, cover image, categories, featured on home page)
- **Post jobs** and receive **applications with resume uploads**
- **Receive customer enquiries** (status tracking, internal notes, search, CSV export, optional email alerts)
- Edit **services**, home-page text, stats, about content, contact details and social links — no code changes needed

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js 22.13+ / 24 | LTS, built-in SQLite |
| Server | Express 5 + EJS (server-side rendering) | Pages arrive fully rendered: fast first paint, good SEO, tiny JS |
| Database | SQLite (`node:sqlite`, WAL mode) | Zero-config, no DB server, no native build, easy backup (one file) |
| Images | sharp | Re-encodes uploads to WebP (full + thumbnail), strips metadata |
| Security | helmet (strict CSP, HSTS), signed CSRF tokens, scrypt passwords, rate limiting | See below |

| Fonts | Geist + Instrument Serif, self-hosted | No third-party requests; strict CSP |

Only 9 runtime dependencies. No front-end build step. Animations are pure CSS plus about 4 KB of JavaScript, and the site works with JavaScript disabled.

## Quick start

```bash
npm install
npm run create-admin -- you@company.com "AStrongPassword"
npm run dev            # http://localhost:3000   admin: http://localhost:3000/admin
```

The first run creates `storage/database/app.db` with the company content from bluemarsengg.com, six services, and six sample projects (SDS/2 model views). Edit them in the admin panel. Set `SEED_SAMPLES=false` to start without sample projects.

## Tests

```bash
npm test                 # 53 tests: pages, forms, admin CRUD, security, rate limits, production mode
npm run audit:security   # dependency audit + security-focused tests only
```

Each test file runs against its own temporary database and upload folder, so your data is never touched.

## Deployment

See **[DEPLOY.md](DEPLOY.md)** for a step-by-step guide (Ubuntu + systemd + Caddy with automatic HTTPS, backups, updates, rollback). Ready-made config files are in [deploy/](deploy/).

**Backups:** back up the `storage/` folder (database, private resumes, secret key) and `public/uploads/`.

**Email alerts:** set the `SMTP_*` variables. Notifications go to the "Notification email" in Site settings, or to the public email if that is empty.

## Security measures

- Strict Content-Security-Policy (no inline scripts), HSTS, `frame-ancestors 'none'`, nosniff, referrer policy
- CSRF protection on every form (HMAC-signed double-submit cookie, `SameSite=Strict`)
- Admin passwords hashed with scrypt. Constant-time compare. Login rate-limited (10 attempts / 15 min)
- Session cookie `HttpOnly`, `Secure`, `__Host-` prefixed, regenerated at login. Password change signs out other sessions
- All SQL is parameterized. All output is HTML-escaped (descriptions are plain text converted to paragraphs)
- Uploaded images are fully re-encoded by sharp (defeats disguised or polyglot files). Random filenames
- Resumes are checked by file signature (PDF/DOC/DOCX), stored **outside** the public folder, and downloadable only by signed-in admins
- Public forms: rate limit (8 / 15 min per IP), honeypot spam field, server-side validation and length limits
- CSV export guards against spreadsheet formula injection. Admin pages are `no-store` and `noindex`

## Project structure

```
├── src/
│   ├── server.js               # entry point: bootstraps admin, starts HTTP server
│   ├── app.js                  # Express app: middleware pipeline, static files, sessions
│   ├── config/                 # environment variables, paths, constants
│   ├── database/
│   │   ├── schema.sql          # tables & indexes (idempotent)
│   │   ├── connection.js       # SQLite connection + transaction helper
│   │   ├── seed.js             # default content for a fresh install
│   │   └── session-store.js    # express-session store on SQLite
│   ├── models/                 # data access, one file per table (all SQL lives here)
│   ├── controllers/
│   │   ├── site/               # public pages: pages, projects, careers, contact
│   │   └── admin/              # admin panel: auth, dashboard, CRUD screens
│   ├── routes/                 # URL → middleware → controller wiring
│   │   ├── index.js
│   │   ├── site.routes.js
│   │   └── admin.routes.js
│   ├── middleware/             # auth, csrf, rate-limit, uploads, security headers, locals, flash, errors
│   ├── services/               # business logic with side effects: images, resumes, mail, users
│   └── utils/                  # pure helpers: validation, formatting, slugs, passwords, CSV
├── views/
│   ├── site/   {pages, partials}   # public website templates
│   └── admin/  {pages, partials}   # admin panel templates
├── public/                     # static assets served as-is
│   ├── css/  js/  img/
│   └── uploads/                # optimised project images (git-ignored)
├── scripts/                    # CLI tasks (create-admin)
├── tests/                      # node:test suites (npm test)
├── deploy/                     # systemd unit, Caddyfile, nginx config, backup script
├── brand-source/               # original logo file
└── storage/                    # runtime data, git-ignored: database, private resumes, secret key
```

**Request flow:** `routes` → `middleware` (rate limit, upload parsing, CSRF, auth) → `controllers` (validate input, call models and services) → `views`.

**Adding a feature** (for example "testimonials"): add the table to `database/schema.sql`, add `models/testimonial.model.js`, add `controllers/admin/testimonial.controller.js`, add routes in `routes/admin.routes.js`, and add templates in `views/admin/pages/`.
