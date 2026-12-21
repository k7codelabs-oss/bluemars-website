'use strict';
const Setting = require('../../models/setting.model');
const { str, isEmail, isHttpsUrl } = require('../../utils/validate');

const LONG_TEXT = /about|hero_text|address|description|mission|vision|sectors/;
const SOCIAL = ['linkedin', 'facebook', 'instagram', 'youtube', 'x'];

exports.show = (req, res) => res.render('admin/pages/settings', { title: 'Site settings', s: Setting.all(), social: SOCIAL });

exports.update = (req, res) => {
  const values = {};
  for (const key of Setting.KEYS) {
    if (key in req.body) values[key] = str(req.body[key], LONG_TEXT.test(key) ? 5000 : 300);
  }
  for (const k of SOCIAL) if (values[k] && !isHttpsUrl(values[k])) values[k] = '';
  if (values.notify_email && !isEmail(values.notify_email)) values.notify_email = '';
  Setting.save(values);
  req.flash('Settings saved.');
  res.redirect(303, '/admin/settings');
};
