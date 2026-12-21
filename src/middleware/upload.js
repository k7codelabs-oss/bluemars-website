'use strict';
// Multipart parsing. Files stay in memory and are written to disk only after validation
// (see services/image.service.js and services/resume.service.js).
const multer = require('multer');

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);

const images = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 20, fields: 40, fieldSize: 200 * 1024 },
  fileFilter: (req, file, cb) => cb(null, IMAGE_TYPES.has(file.mimetype)),
});

const resume = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, fieldSize: 20 * 1024 },
});

module.exports = {
  projectImages: images.array('images', 20),
  resume: resume.single('resume'),
};
