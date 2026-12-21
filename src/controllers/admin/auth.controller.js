'use strict';
const User = require('../../models/user.model');
const { verifyPassword, DUMMY_HASH } = require('../../utils/password');
const { safeNext } = require('../../middleware/auth');
const { str } = require('../../utils/validate');
const config = require('../../config');

const render = (res, extra) => res.render('admin/pages/login', { title: 'Sign in', error: '', email: '', next: '/admin', ...extra });

exports.showLogin = (req, res) => {
  if (req.session.userId) return res.redirect('/admin');
  render(res, { next: safeNext(req.query.next) });
};

exports.login = async (req, res, next) => {
  try {
    const email = str(req.body.email, 254), password = str(req.body.password, 200);
    const user = User.findByEmail(email);
    const ok = await verifyPassword(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) return render(res.status(401), { error: 'Invalid email or password.', email, next: safeNext(req.body.next) });

    req.session.regenerate((err) => { // new session id: prevents session fixation
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.userName = user.name || user.email;
      res.redirect(303, safeNext(req.body.next));
    });
  } catch (e) { next(e); }
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie(config.session.cookieName, { path: '/' });
    res.redirect(303, '/admin/login');
  });
};
