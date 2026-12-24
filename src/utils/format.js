'use strict';
// Formatting helpers, also exposed to templates as `u`.
const { slugify } = require('./slug');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Plain text -> escaped <p> paragraphs (escapes before formatting, so it is safe). */
function paras(text) {
  return String(text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
}

/** Plain text, one item per line -> escaped <ul>. */
function bullets(text) {
  const items = String(text || '').split('\n').map((l) => l.replace(/^[-*•\s]+/, '').trim()).filter(Boolean);
  return items.length ? `<ul class="ticks">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
}

/** Escaped text where *words* become <em>words</em> (used for accent styling in headings). */
const accent = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** Stat values that are plain numbers animate as counters. */
const isCountable = (v) => /^\d+$/.test(String(v));

function formatDate(d) {
  if (!d) return '';
  const s = String(d);
  const dt = new Date(s.replace(' ', 'T') + (s.length === 19 ? 'Z' : ''));
  return isNaN(dt) ? s : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatNumber(n) {
  const x = Number(n);
  return Number.isFinite(x) ? x.toLocaleString('en-US') : n;
}

/** "Blue Mars Private Limited" -> { main: 'Blue Mars', sub: 'Private Limited' } for the header lockup. */
function brandName(name) {
  const m = String(name || '').trim().match(/^(.+?)\s+((?:private|pvt\.?)\s+(?:limited|ltd\.?)|limited|ltd\.?|inc\.?|llc|llp)$/i);
  return m ? { main: m[1], sub: m[2] } : { main: String(name || ''), sub: '' };
}

// Detailing software we can show as a logo in the stats strip.
const SOFTWARE = [[/^sds\s*\/?\s*2$/i, 'SDS/2', '/img/software/sds2.svg'], [/^tekla(\s+structures)?$/i, 'Tekla', '/img/software/tekla.svg']];

/** "SDS/2, Tekla" -> [{ name, logo }, ...] when every item has a logo; otherwise null (show as text). */
function software(value) {
  const parts = String(value || '').split(/\s*[,+&·|]\s*|\s+and\s+/i).filter(Boolean);
  const found = parts.map((p) => SOFTWARE.find(([re]) => re.test(p))).filter(Boolean);
  return parts.length && found.length === parts.length ? found.map(([, name, logo]) => ({ name, logo })) : null;
}

function fileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

module.exports = { esc, accent, isCountable, paras, bullets, formatDate, formatNumber, brandName, software, fileSize, slug: slugify };
