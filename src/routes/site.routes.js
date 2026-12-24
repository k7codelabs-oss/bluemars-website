'use strict';
const { Router } = require('express');
const { csrfCheck } = require('../middleware/csrf');
const { formLimiter } = require('../middleware/rate-limit');
const upload = require('../middleware/upload');
const page = require('../controllers/site/page.controller');
const project = require('../controllers/site/project.controller');
const career = require('../controllers/site/career.controller');
const contact = require('../controllers/site/contact.controller');
const drawing = require('../controllers/site/drawing.controller');

const router = Router();

router.get('/', page.home);
router.get('/about', page.about);
router.get('/services', page.services);

router.get('/projects', project.index);
router.get('/projects/:slug', project.show);

router.get('/drawings', drawing.index);
router.get('/drawings/:slug', drawing.show);

router.get('/careers', career.index);
router.get('/careers/:slug', career.show);
router.post('/careers/:slug/apply', formLimiter, upload.resume, csrfCheck, career.apply);

router.get('/contact', contact.show);
router.post('/contact', formLimiter, csrfCheck, contact.submit);

router.get('/robots.txt', page.robots);
router.get('/sitemap.xml', page.sitemap);

module.exports = router;
