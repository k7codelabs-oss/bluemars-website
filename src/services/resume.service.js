'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { paths } = require('../config');

// Accepted types, verified by magic bytes rather than the client-supplied MIME type.
const SIGNATURES = { pdf: [0x25, 0x50, 0x44, 0x46], docx: [0x50, 0x4b, 0x03, 0x04], doc: [0xd0, 0xcf, 0x11, 0xe0] };
const FILE_RE = /^[a-f0-9]{24}\.(pdf|docx?)$/;
const badRequest = (msg) => Object.assign(new Error(msg), { status: 400 });

/** Validate and store a resume outside the public folder; returns the stored file name. */
function save(file) {
  if (!file) throw badRequest('Please attach your resume.');
  const ext = path.extname(file.originalname || '').slice(1).toLowerCase();
  const sig = SIGNATURES[ext];
  if (!sig || !sig.every((b, i) => file.buffer[i] === b)) throw badRequest('Resume must be a PDF, DOC or DOCX file.');
  const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(paths.resumes, name), file.buffer, { mode: 0o600 });
  return name;
}

/** Absolute path of a stored resume, or null if the name is not one we generated. */
function filePath(name) {
  if (!FILE_RE.test(name || '')) return null;
  const full = path.join(paths.resumes, name);
  return fs.existsSync(full) ? full : null;
}

function remove(name) {
  const full = filePath(name);
  if (full) fs.rm(full, { force: true }, () => {});
}

module.exports = { save, filePath, remove };
