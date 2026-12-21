'use strict';
const Enquiry = require('../../models/enquiry.model');
const { pageSize } = require('../../config');
const { str, int, oneOf } = require('../../utils/validate');
const { toCsv } = require('../../utils/csv');

const filterFrom = (q) => ({ status: oneOf(q.status, Enquiry.STATUSES), q: str(q.q, 100) });

exports.index = (req, res) => {
  const filter = filterFrom(req.query);
  const page = Math.max(1, int(req.query.page));
  const result = Enquiry.search(filter, page, pageSize);
  res.render('admin/pages/enquiries', { title: 'Enquiries', ...result, page, status: filter.status, q: filter.q, statuses: Enquiry.STATUSES });
};

exports.exportCsv = (req, res) => {
  const rows = Enquiry.exportRows(filterFrom(req.query));
  res.type('text/csv').attachment(`enquiries-${new Date().toISOString().slice(0, 10)}.csv`).send(toCsv(rows));
};

exports.show = (req, res, next) => {
  const e = Enquiry.findById(int(req.params.id));
  if (!e) return next();
  res.render('admin/pages/enquiry', { title: `Enquiry #${e.id}`, e, statuses: Enquiry.STATUSES });
};

exports.update = (req, res) => {
  const id = int(req.params.id);
  Enquiry.update(id, { status: oneOf(req.body.status, Enquiry.STATUSES, 'new'), notes: str(req.body.notes, 5000) });
  req.flash('Enquiry updated.');
  res.redirect(303, `/admin/enquiries/${id}`);
};

exports.destroy = (req, res) => {
  Enquiry.remove(int(req.params.id));
  req.flash('Enquiry deleted.');
  res.redirect(303, '/admin/enquiries');
};
