'use strict';
const Enquiry = require('../../models/enquiry.model');
const Setting = require('../../models/setting.model');
const Drawing = require('../../models/drawing.model');
const mail = require('../../services/mail.service');
const { str, line, isEmail, isPhone } = require('../../utils/validate');

const render = (res, extra) => res.render('site/pages/contact', { title: 'Contact Us', errors: [], values: {}, sent: false, ...extra });

exports.show = (req, res) => {
  // ?sample=<slug> pre-fills a request for a sample drawing set that has no PDF online yet.
  const sample = req.query.sample ? Drawing.findPublishedBySlug(str(req.query.sample, 80)) : null;
  const message = sample ? `Please send me your "${sample.title}" sample drawings.` : '';
  render(res, { values: { service: str(req.query.service, 120), message }, sent: req.query.sent === '1' });
};

exports.submit = (req, res) => {
  const done = () => res.redirect(303, '/contact?sent=1#enquiry');
  if (str(req.body.website)) return done(); // honeypot

  const values = {
    name: line(req.body.name, 120), email: line(req.body.email, 254), phone: line(req.body.phone, 25),
    company: line(req.body.company, 120), service: line(req.body.service, 120), message: str(req.body.message, 5000),
  };
  const errors = [];
  if (values.name.length < 2) errors.push('Please enter your name.');
  if (!isEmail(values.email)) errors.push('Please enter a valid email address.');
  if (!isPhone(values.phone)) errors.push('Please enter a valid phone number.');
  if (values.message.length < 10) errors.push('Please tell us a little more about your project (at least 10 characters).');
  if (errors.length) return render(res.status(400), { errors, values });

  Enquiry.create({ ...values, ip: req.ip || '' });

  const s = Setting.all();
  mail.send({
    to: s.notify_email || s.email,
    subject: `New enquiry from ${values.name}${values.company ? ` (${values.company})` : ''}`,
    text: `Name: ${values.name}\nEmail: ${values.email}\nPhone: ${values.phone}\nCompany: ${values.company}\nService: ${values.service}\n\n${values.message}`,
    replyTo: values.email,
  });
  done();
};
