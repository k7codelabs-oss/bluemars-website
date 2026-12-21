'use strict';
const config = require('./config');
const app = require('./app');
const User = require('./models/user.model');
const { bootstrapFromEnv } = require('./services/user.service');

async function start() {
  try { await bootstrapFromEnv(config.admin); } catch (e) { console.warn('Admin not created from env:', e.message); }
  app.listen(config.port, () => {
    console.log(`Site running on http://localhost:${config.port}  (admin: /admin)`);
    if (config.isProd && !config.siteUrl) console.warn('SITE_URL is not set: canonical links and the sitemap will use the request Host header. Set SITE_URL in .env.');
    if (!User.exists()) console.warn('No admin user yet. Create one with:  npm run create-admin -- you@company.com "StrongPassword"');
  });
}

start();
