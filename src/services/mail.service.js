'use strict';
const nodemailer = require('nodemailer');
const { smtp } = require('../config');

const transport = smtp.host
  ? nodemailer.createTransport({ host: smtp.host, port: smtp.port, secure: smtp.secure, auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined })
  : null;

/** Fire-and-forget email; failures are logged, never thrown into the request. */
function send({ to, subject, text, replyTo }) {
  if (!transport || !to) return;
  transport.sendMail({ from: smtp.from || smtp.user, to, subject, text, replyTo })
    .catch((e) => console.error('[mail] failed:', e.message));
}

module.exports = { send, enabled: !!transport };
