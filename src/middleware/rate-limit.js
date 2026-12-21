'use strict';
const { rateLimit } = require('express-rate-limit');
const { rateLimits } = require('../config');

const base = { windowMs: 15 * 60 * 1000, standardHeaders: 'draft-8', legacyHeaders: false };

/** Public forms (enquiries, job applications). */
const formLimiter = rateLimit({
  ...base, limit: rateLimits.forms,
  handler: (req, res) => res.status(429).render('site/pages/error', { title: 'Slow down', status: 429, message: 'Too many submissions from your network. Please try again in a few minutes.' }),
});

/** Admin sign-in; only failed attempts count. */
const loginLimiter = rateLimit({
  ...base, limit: rateLimits.login, skipSuccessfulRequests: true,
  handler: (req, res) => res.status(429).render('admin/pages/login', { title: 'Sign in', error: 'Too many attempts. Try again in 15 minutes.', email: '', next: '' }),
});

module.exports = { formLimiter, loginLimiter };
