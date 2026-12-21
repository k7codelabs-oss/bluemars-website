'use strict';
const Job = require('../../models/job.model');
const { str, int, oneOf, isIsoDate } = require('../../utils/validate');
const { uniqueSlug } = require('../../utils/slug');

const renderForm = (res, job, errors = []) =>
  res.render('admin/pages/job-form', { title: job.id ? 'Edit job' : 'Post a job', job, types: Job.TYPES, errors });

exports.index = (req, res) => res.render('admin/pages/jobs', { title: 'Jobs', jobs: Job.listAll() });

exports.create = (req, res) => renderForm(res, { status: 'open', type: 'Full-time' });

exports.edit = (req, res, next) => {
  const job = Job.findById(int(req.params.id));
  if (!job) return next();
  renderForm(res, job);
};

exports.save = (req, res, next) => {
  const id = int(req.body.id);
  if (id && !Job.findById(id)) return next();
  const b = req.body;
  const data = {
    title: str(b.title, 160), department: str(b.department, 80), location: str(b.location, 120),
    type: oneOf(b.type, Job.TYPES, 'Full-time'), experience: str(b.experience, 60), salary: str(b.salary, 80),
    summary: str(b.summary, 400), description: str(b.description, 20000), requirements: str(b.requirements, 10000),
    status: b.status === 'closed' ? 'closed' : 'open', closing_date: isIsoDate(b.closing_date) ? b.closing_date : '',
  };
  if (!data.title) return renderForm(res.status(400), { ...data, id }, ['Job title is required.']);
  data.slug = uniqueSlug(data.title, (s) => Job.slugTaken(s, id));
  const jobId = id || Job.create(data);
  if (id) Job.update(id, data);
  req.flash(id ? 'Job updated.' : 'Job posted.');
  res.redirect(303, `/admin/jobs/${jobId}`);
};

exports.destroy = (req, res) => {
  Job.remove(int(req.params.id));
  req.flash('Job deleted. Existing applications were kept.');
  res.redirect(303, '/admin/jobs');
};
