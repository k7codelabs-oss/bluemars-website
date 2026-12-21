'use strict';

/** Trimmed form value, at most `max` characters. */
function str(v, max = 255) {
  if (Array.isArray(v)) v = v[0];
  return String(v ?? '').trim().slice(0, max);
}
/** Single-line value: control characters (incl. CR/LF) collapsed, which blocks email header injection. */
const line = (v, max = 255) => str(String(Array.isArray(v) ? v[0] : v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' '), max);
const int = (v) => Number.parseInt(v, 10) || 0;
const bool = (v) => (v === 'on' || v === '1' || v === true ? 1 : 0);
const oneOf = (v, allowed, fallback = '') => (allowed.includes(v) ? v : fallback);
const ids = (v) => [].concat(v || []).map(int).filter(Boolean);

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;
const isEmail = (v) => typeof v === 'string' && v.length <= 254 && EMAIL_RE.test(v);
const isPhone = (v) => v === '' || /^[+()\d\s.-]{6,25}$/.test(v);
const isHttpsUrl = (v) => /^https:\/\/[^\s"'<>]+$/i.test(v);
const isIsoDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');

module.exports = { str, line, int, bool, oneOf, ids, isEmail, isPhone, isHttpsUrl, isIsoDate };
