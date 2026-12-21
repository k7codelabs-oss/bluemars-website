'use strict';
const User = require('../../models/user.model');
const { hashPassword, verifyPassword } = require('../../utils/password');
const { str } = require('../../utils/validate');

exports.show = (req, res) => res.render('admin/pages/account', { title: 'My account', errors: [] });

exports.changePassword = async (req, res, next) => {
  try {
    const user = User.findById(req.session.userId);
    const current = str(req.body.current, 200), pw = str(req.body.password, 200), pw2 = str(req.body.password2, 200);
    const errors = [];
    if (!(await verifyPassword(current, user.password_hash))) errors.push('Current password is incorrect.');
    if (pw.length < 10) errors.push('New password must be at least 10 characters.');
    if (pw !== pw2) errors.push('New passwords do not match.');
    if (errors.length) return res.status(400).render('admin/pages/account', { title: 'My account', errors });

    User.update(user.id, { passwordHash: await hashPassword(pw) });
    User.revokeSessions(user.id, req.sessionID); // sign out every other session
    req.flash('Password changed.');
    res.redirect(303, '/admin/account');
  } catch (e) { next(e); }
};
