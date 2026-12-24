'use strict';
// Sample drawing PDFs: uploaded by admins, stored outside the public folder and
// streamed by /drawings/:slug, so only files we generated can ever be served.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { paths } = require('../config');

const FILE_RE = /^[a-f0-9]{24}\.pdf$/;
const PDF_MAGIC = Buffer.from('%PDF-');
const badRequest = (msg) => Object.assign(new Error(msg), { status: 400 });

/** Validate (by content, not by name or MIME type) and store a PDF; returns { file, size }. */
function save(file) {
  if (!file || !file.buffer?.length) throw badRequest('Please choose a PDF file.');
  if (!file.buffer.subarray(0, 5).equals(PDF_MAGIC)) throw badRequest('Sample drawings must be PDF files.');
  const name = `${crypto.randomBytes(12).toString('hex')}.pdf`;
  fs.writeFileSync(path.join(paths.drawings, name), file.buffer, { mode: 0o644 });
  return { file: name, size: file.buffer.length };
}

/** Absolute path of a stored PDF, or null if the name is not one we generated. */
function filePath(name) {
  if (!FILE_RE.test(name || '')) return null;
  const full = path.join(paths.drawings, name);
  return fs.existsSync(full) ? full : null;
}

function remove(name) {
  const full = filePath(name);
  if (full) fs.rm(full, { force: true }, () => {});
}

module.exports = { save, filePath, remove };
