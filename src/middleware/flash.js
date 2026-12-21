'use strict';
// One-shot messages shown after a redirect (stored in the admin session).

function flash(req, res, next) {
  res.locals.flash = req.session?.flash || null;
  if (req.session?.flash) delete req.session.flash;
  req.flash = (msg, type = 'ok') => { req.session.flash = { msg, type }; };
  next();
}

module.exports = flash;
