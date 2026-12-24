'use strict';
const Background = require('../../models/background.model');
const images = require('../../services/image.service');
const { int, oneOf } = require('../../utils/validate');

exports.index = (req, res) => {
  const all = Background.listAll();
  const pages = Background.PAGES.map(([key, label]) => ({ key, label, images: all.filter((b) => b.page === key) }));
  res.render('admin/pages/backgrounds', { title: 'Page backgrounds', pages });
};

exports.upload = async (req, res, next) => {
  try {
    const page = oneOf(req.body.page, Background.PAGE_KEYS);
    if (!page) return next();
    let ok = 0, failed = 0;
    for (const file of req.files || []) {
      try { Background.create(page, await images.saveBackground(file.buffer)); ok++; } catch { failed++; }
    }
    if (!ok && !failed) req.flash('Choose at least one image (JPG, PNG or WebP).', 'warn');
    else req.flash(failed ? `${ok} image(s) added; ${failed} file(s) were not valid images.` : `${ok} image(s) added.`, failed ? 'warn' : 'ok');
    res.redirect(303, `/admin/backgrounds#bg-${page}`);
  } catch (e) { next(e); }
};

exports.destroy = (req, res) => {
  const b = Background.findById(int(req.params.id));
  if (b) { Background.remove(b.id); images.deleteBackground(b); }
  req.flash('Background removed.');
  res.redirect(303, `/admin/backgrounds${b ? `#bg-${b.page}` : ''}`);
};
