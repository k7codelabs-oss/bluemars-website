'use strict';
const Service = require('../../models/service.model');
const { str, int, bool, oneOf } = require('../../utils/validate');

exports.index = (req, res) => res.render('admin/pages/services', { title: 'Services', services: Service.listAll(), icons: Service.ICONS });

exports.save = (req, res) => {
  const id = int(req.body.id);
  const data = {
    title: str(req.body.title, 120), summary: str(req.body.summary, 400), description: str(req.body.description, 5000),
    icon: oneOf(req.body.icon, Service.ICONS, 'beam'), sort_order: int(req.body.sort_order), published: bool(req.body.published),
    menu_group: str(req.body.menu_group, 60), menu_label: str(req.body.menu_label, 60),
  };
  if (!data.title) req.flash('Service title is required.', 'warn');
  else { id ? Service.update(id, data) : Service.create(data); req.flash('Service saved.'); }
  res.redirect(303, '/admin/services');
};

exports.destroy = (req, res) => {
  Service.remove(int(req.params.id));
  req.flash('Service deleted.');
  res.redirect(303, '/admin/services');
};
