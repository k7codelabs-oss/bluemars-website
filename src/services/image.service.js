'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sharp = require('sharp');
const { paths } = require('../config');

sharp.cache(false);
const FILE_RE = /^[a-f0-9]{24}(-t)?\.webp$/;

/**
 * Re-encode an uploaded image to WebP (full size + thumbnail).
 * Re-encoding strips metadata and defeats disguised/polyglot files. Throws if not an image.
 */
async function saveProjectImage(buffer) {
  const name = crypto.randomBytes(12).toString('hex');
  const img = sharp(buffer, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate();
  const meta = await img.metadata();
  if (!meta.width) throw new Error('Invalid image');
  const full = await img.clone().resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
  const thumb = await img.clone().resize({ width: 720, height: 540, fit: 'cover' }).webp({ quality: 74 }).toBuffer();
  fs.writeFileSync(path.join(paths.projectImages, `${name}.webp`), full.data);
  fs.writeFileSync(path.join(paths.projectImages, `${name}-t.webp`), thumb);
  return { file: `${name}.webp`, thumb: `${name}-t.webp`, width: full.info.width, height: full.info.height };
}

function deleteProjectImage({ file, thumb }) {
  for (const f of [file, thumb]) {
    if (f && FILE_RE.test(f)) fs.rm(path.join(paths.projectImages, f), { force: true }, () => {});
  }
}

module.exports = { saveProjectImage, deleteProjectImage };
