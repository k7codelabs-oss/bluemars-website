'use strict';
const config = require('../config');
const format = require('../utils/format');
const Setting = require('../models/setting.model');
const { version } = require('../../package.json');

function notFound(req, res) {
  res.status(404).render('site/pages/error', { title: 'Page not found', status: 404, message: "The page you're looking for doesn't exist or has been moved." });
}

function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let status = err.status || err.statusCode || 500;
  let message = err.expose || status < 500 ? err.message : 'Something went wrong on our side. Please try again later.';
  if (err.code === 'LIMIT_FILE_SIZE') { status = 413; message = 'The uploaded file is too large.'; }
  if (status >= 500) console.error(err);
  // Errors raised before the locals middleware still need what the layout uses.
  res.locals = { site: Setting.all(), u: format, v: version, path: req.path, siteUrl: config.siteUrl, navServices: [], csrfToken: '', ...res.locals };
  res.status(status).render('site/pages/error', { title: status === 403 ? 'Request blocked' : 'Error', status, message });
}

module.exports = { notFound, errorHandler };
