'use strict';
// Values every template can use.
const config = require('../config');
const format = require('../utils/format');
const Setting = require('../models/setting.model');
const Service = require('../models/service.model');
const { version } = require('../../package.json');

function locals(req, res, next) {
  res.locals.site = Setting.all();
  res.locals.u = format;
  res.locals.v = version;
  res.locals.path = req.path;
  res.locals.siteUrl = config.siteUrl || `${req.protocol}://${req.get('host')}`;
  res.locals.navServices = Service.listPublished();
  next();
}

module.exports = locals;
