'use strict';
// Values every template can use.
const config = require('../config');
const format = require('../utils/format');
const Setting = require('../models/setting.model');
const Service = require('../models/service.model');
const Drawing = require('../models/drawing.model');
const Background = require('../models/background.model');
const { PROJECT_CATEGORIES } = require('../database/content');
const { version } = require('../../package.json');

/** Defaults for the layout, also used when rendering errors raised before this middleware. */
const fallback = () => ({
  site: Setting.all(), u: format, v: version, siteUrl: config.siteUrl,
  navServices: [], navGroups: [], navDrawings: [], projectCategories: PROJECT_CATEGORIES, bgSlides: () => [], csrfToken: '',
});

function locals(req, res, next) {
  res.locals.site = Setting.all();
  res.locals.u = format;
  res.locals.v = version;
  res.locals.path = req.path;
  res.locals.siteUrl = config.siteUrl || `${req.protocol}://${req.get('host')}`;
  res.locals.navServices = Service.listPublished();
  res.locals.navGroups = Service.groups(res.locals.navServices);
  res.locals.navDrawings = Drawing.listPublished();
  res.locals.projectCategories = PROJECT_CATEGORIES;
  res.locals.bgSlides = Background.slidesFor;
  next();
}

module.exports = locals;
module.exports.fallback = fallback;
