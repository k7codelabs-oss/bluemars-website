'use strict';
// Stateless signed double-submit CSRF protection: the cookie holds a random nonce
// (HttpOnly, SameSite=Strict); forms carry HMAC(secret, nonce).
const crypto = require('node:crypto');
const { secret, isProd, csrfCookie } = require('../config');

const sign = (nonce) => crypto.createHmac('sha256', secret).update('csrf:' + nonce).digest('base64url');

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

/** Issue the nonce cookie if missing and expose `csrfToken` to templates. */
function csrfToken(req, res, next) {
  let nonce = readCookie(req, csrfCookie);
  if (!/^[A-Za-z0-9_-]{32,}$/.test(nonce)) {
    nonce = crypto.randomBytes(24).toString('base64url');
    res.cookie(csrfCookie, nonce, { httpOnly: true, sameSite: 'strict', secure: isProd, path: '/' });
  }
  res.locals.csrfToken = sign(nonce);
  next();
}

/** Reject state-changing requests without a valid token. Place after body parsing (incl. multer). */
function csrfCheck(req, res, next) {
  const nonce = readCookie(req, csrfCookie);
  const token = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  let ok = false;
  if (nonce && typeof token === 'string') {
    const a = Buffer.from(sign(nonce)), b = Buffer.from(token);
    ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (ok) return next();
  next(Object.assign(new Error('Your session expired or the form was tampered with. Please reload the page and try again.'), { status: 403 }));
}

module.exports = { csrfToken, csrfCheck };
