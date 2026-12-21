'use strict';
const express = require('express');
const compression = require('compression');
const session = require('express-session');

const config = require('./config');
const SqliteSessionStore = require('./database/session-store');
const securityHeaders = require('./middleware/security-headers');
const { csrfToken } = require('./middleware/csrf');
const locals = require('./middleware/locals');
const { notFound, errorHandler } = require('./middleware/error-handler');
const routes = require('./routes');

const app = express();

app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', /^\d+$/.test(config.trustProxy) ? Number(config.trustProxy) : config.trustProxy);
app.set('view engine', 'ejs');
app.set('views', config.paths.views);
if (config.isProd) app.set('view cache', true);

app.use(securityHeaders);
app.use(compression());

// Static files. Uploads have random names, so they can be cached forever.
app.use('/uploads', express.static(config.paths.uploads, { maxAge: '365d', immutable: true, index: false }));
app.use(express.static(config.paths.public, { maxAge: config.isProd ? '30d' : 0, index: false }));

app.use(express.urlencoded({ extended: false, limit: '200kb', parameterLimit: 100 }));

// Sessions exist only for signed-in admins (never created for visitors).
app.use(session({
  name: config.session.cookieName,
  store: new SqliteSessionStore(config.session.ttlMs),
  secret: config.secret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: config.session.ttlMs, path: '/' },
}));

app.use(csrfToken);
app.use(locals);
app.use(routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
