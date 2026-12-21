'use strict';

/** Rows -> CSV (UTF-8 BOM for Excel), neutralising spreadsheet formula injection. */
function toCsv(rows) {
  if (!rows.length) return '';
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(cell).join(','))].join('\r\n');
}

module.exports = { toCsv };
