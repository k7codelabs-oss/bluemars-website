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

// Admin only. The PDF is checked by its signature in services/drawing.service.js.
const drawing = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 20, fieldSize: 20 * 1024 },
});

const backgrounds = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 10, fields: 10, fieldSize: 20 * 1024 },
  fileFilter: (req, file, cb) => cb(null, IMAGE_TYPES.has(file.mimetype)),
});

module.exports = {
  projectImages: images.array('images', 20),
  resume: resume.single('resume'),
  drawing: drawing.single('pdf'),
  backgrounds: backgrounds.array('images', 10),
};
