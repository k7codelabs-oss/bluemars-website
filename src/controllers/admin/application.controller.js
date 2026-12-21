'use strict';
const path = require('node:path');
const Application = require('../../models/application.model');
const Job = require('../../models/job.model');
const resumes = require('../../services/resume.service');
const { pageSize } = require('../../config');
const { int, oneOf } = require('../../utils/validate');

exports.index = (req, res) => {
  const status = oneOf(req.query.status, Application.STATUSES);
  const jobId = int(req.query.job);
  const page = Math.max(1, int(req.query.page));
  const result = Application.search({ status, jobId }, page, pageSize);
  res.render('admin/pages/applications', { title: 'Applications', ...result, page, status, jobId, jobs: Job.listTitles(), statuses: Application.STATUSES });
};

exports.show = (req, res, next) => {
  const a = Application.findById(int(req.params.id));
  if (!a) return next();
  res.render('admin/pages/application', { title: `Application #${a.id}`, a, statuses: Application.STATUSES });
};

exports.downloadResume = (req, res, next) => {
  const a = Application.findById(int(req.params.id));
  const file = a && resumes.filePath(a.resume_file);
  if (!file) return next();
  const safeName = (a.name.replace(/[^\w\- ]+/g, '').trim() || 'candidate').replace(/\s+/g, '_') + '_resume' + path.extname(file);
  res.download(file, safeName);
};

exports.update = (req, res) => {
  const id = int(req.params.id);
  Application.updateStatus(id, oneOf(req.body.status, Application.STATUSES, 'new'));
  req.flash('Application updated.');
  res.redirect(303, `/admin/applications/${id}`);
};

exports.destroy = (req, res) => {
  const a = Application.findById(int(req.params.id));
  if (a) { Application.remove(a.id); resumes.remove(a.resume_file); }
  req.flash('Application deleted.');
  res.redirect(303, '/admin/applications');
};
