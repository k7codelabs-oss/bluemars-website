'use strict';
// Formatting helpers, also exposed to templates as `u`.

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

module.exports = { esc, accent, isCountable, paras, bullets, formatDate, formatNumber };
