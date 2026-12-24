'use strict';
const Drawing = require('../../models/drawing.model');
const drawings = require('../../services/drawing.service');
const { str, int, bool } = require('../../utils/validate');
const { uniqueSlug } = require('../../utils/slug');

exports.index = (req, res) => res.render('admin/pages/drawings', { title: 'Sample drawings', drawings: Drawing.listAll() });

exports.save = (req, res, next) => {
  const id = int(req.body.id);
  const existing = id ? Drawing.findById(id) : null;
  if (id && !existing) return next();
  const data = { title: str(req.body.title, 120), sort_order: int(req.body.sort_order), published: bool(req.body.published) };
  if (!data.title) { req.flash('A title is required.', 'warn'); return res.redirect(303, '/admin/drawings'); }

  let stored = null;
  if (req.file) {
    try { stored = drawings.save(req.file); } catch (e) { req.flash(e.message, 'warn'); return res.redirect(303, '/admin/drawings'); }
  }
  data.slug = existing && existing.title === data.title ? existing.slug : uniqueSlug(data.title, (s) => Drawing.slugTaken(s, id));
  const drawingId = id || Drawing.create(data);
  if (id) Drawing.update(id, data);

  if (stored || (existing?.file && bool(req.body.remove_file))) {
    if (existing?.file) drawings.remove(existing.file);
    Drawing.setFile(drawingId, stored?.file || '', stored?.size || 0);
  }
  req.flash(stored ? `"${data.title}" saved with the new PDF.` : `"${data.title}" saved.`);
  res.redirect(303, '/admin/drawings');
};

exports.destroy = (req, res) => {
  const d = Drawing.findById(int(req.params.id));
  if (d) { Drawing.remove(d.id); drawings.remove(d.file); }
  req.flash('Sample drawing deleted.');
  res.redirect(303, '/admin/drawings');
};
