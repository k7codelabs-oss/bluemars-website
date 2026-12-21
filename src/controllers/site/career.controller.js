'use strict';
const Job = require('../../models/job.model');
const Application = require('../../models/application.model');
const Setting = require('../../models/setting.model');
const resumes = require('../../services/resume.service');
const mail = require('../../services/mail.service');
const { str, line, isEmail, isPhone } = require('../../utils/validate');

const renderJob = (res, job, extra = {}) =>
  res.render('site/pages/job', { title: job.title, description: job.summary, job, errors: [], values: {}, sent: false, ...extra });

exports.index = (req, res) => res.render('site/pages/careers', { title: 'Careers', jobs: Job.listOpen() });

exports.show = (req, res, next) => {
  const job = Job.findBySlug(req.params.slug);
  if (!job) return next();
  renderJob(res, job, { sent: req.query.sent === '1' });
};

exports.apply = (req, res, next) => {
  const job = Job.findBySlug(req.params.slug);
  if (!job) return next();
  const done = () => res.redirect(303, `/careers/${job.slug}?sent=1#apply`);
  if (str(req.body.website)) return done(); // honeypot: pretend success to bots

  const values = {
    name: line(req.body.name, 120), email: line(req.body.email, 254), phone: line(req.body.phone, 25),
    experience: line(req.body.experience, 60), cover_letter: str(req.body.cover_letter, 5000),
  };
  const errors = [];
  if (job.status !== 'open') errors.push('This position is no longer accepting applications.');
  if (values.name.length < 2) errors.push('Please enter your full name.');
  if (!isEmail(values.email)) errors.push('Please enter a valid email address.');
  if (!isPhone(values.phone)) errors.push('Please enter a valid phone number.');
  let resumeFile;
  if (!errors.length) {
    try { resumeFile = resumes.save(req.file); } catch (e) { errors.push(e.message); }
  }
  if (errors.length) return renderJob(res.status(400), job, { errors, values });

  Application.create({
    ...values, job_id: job.id, job_title: job.title, resume_file: resumeFile,
    resume_original: str(req.file.originalname, 150), ip: req.ip || '',
  });

  const s = Setting.all();
  mail.send({
    to: s.notify_email || s.email,
    subject: `New application: ${job.title} — ${values.name}`,
    text: `${values.name} <${values.email}> ${values.phone}\nExperience: ${values.experience}\n\n${values.cover_letter}\n\nReview it in the admin panel.`,
    replyTo: values.email,
  });
  done();
};
