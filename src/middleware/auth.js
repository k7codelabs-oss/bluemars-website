'use strict';

/** Only signed-in admins past this point. */
function requireAdmin(req, res, next) {
  if (req.session?.userId) {
    res.locals.userName = req.session.userName;
    return next();
  }
  res.redirect('/admin/login?next=' + encodeURIComponent(req.originalUrl));
}

/** Only allow redirects back into the admin area (prevents open redirects). */
const safeNext = (n) => (typeof n === 'string' && /^\/admin(\/[\w\-/?=&%.]*)?$/.test(n) ? n : '/admin');

module.exports = { requireAdmin, safeNext };
