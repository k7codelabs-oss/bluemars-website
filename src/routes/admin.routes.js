'use strict';
const { Router } = require('express');
const { csrfCheck } = require('../middleware/csrf');
const { requireAdmin } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rate-limit');
const flash = require('../middleware/flash');
const upload = require('../middleware/upload');
const auth = require('../controllers/admin/auth.controller');
const dashboard = require('../controllers/admin/dashboard.controller');
const projects = require('../controllers/admin/project.controller');
const services = require('../controllers/admin/service.controller');
const jobs = require('../controllers/admin/job.controller');
const enquiries = require('../controllers/admin/enquiry.controller');
const applications = require('../controllers/admin/application.controller');
const settings = require('../controllers/admin/settings.controller');
const account = require('../controllers/admin/account.controller');
const drawings = require('../controllers/admin/drawing.controller');
const backgrounds = require('../controllers/admin/background.controller');

const router = Router();

// Admin pages are never cached or indexed.
router.use((req, res, next) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' });
  next();
});
router.use(flash);

// ---- Public (sign in)
router.get('/login', auth.showLogin);
router.post('/login', loginLimiter, csrfCheck, auth.login);
router.post('/logout', csrfCheck, auth.logout);

// ---- Everything below requires a signed-in admin
router.use(requireAdmin, dashboard.navCounts);

router.get('/', dashboard.index);

router.get('/projects', projects.index);
router.get('/projects/new', projects.create);
router.get('/projects/:id', projects.edit);
router.post('/projects/save', upload.projectImages, csrfCheck, projects.save);
router.post('/projects/:id/delete', csrfCheck, projects.destroy);

router.get('/services', services.index);
router.post('/services/save', csrfCheck, services.save);
router.post('/services/:id/delete', csrfCheck, services.destroy);

router.get('/drawings', drawings.index);
router.post('/drawings/save', upload.drawing, csrfCheck, drawings.save);
router.post('/drawings/:id/delete', csrfCheck, drawings.destroy);

router.get('/backgrounds', backgrounds.index);
router.post('/backgrounds/upload', upload.backgrounds, csrfCheck, backgrounds.upload);
router.post('/backgrounds/:id/delete', csrfCheck, backgrounds.destroy);

router.get('/jobs', jobs.index);
router.get('/jobs/new', jobs.create);
router.get('/jobs/:id', jobs.edit);
router.post('/jobs/save', csrfCheck, jobs.save);
router.post('/jobs/:id/delete', csrfCheck, jobs.destroy);

router.get('/enquiries', enquiries.index);
router.get('/enquiries/export.csv', enquiries.exportCsv);
router.get('/enquiries/:id', enquiries.show);
router.post('/enquiries/:id', csrfCheck, enquiries.update);
router.post('/enquiries/:id/delete', csrfCheck, enquiries.destroy);

router.get('/applications', applications.index);
router.get('/applications/:id', applications.show);
router.get('/applications/:id/resume', applications.downloadResume);
router.post('/applications/:id', csrfCheck, applications.update);
router.post('/applications/:id/delete', csrfCheck, applications.destroy);

router.get('/settings', settings.show);
router.post('/settings', csrfCheck, settings.update);

router.get('/account', account.show);
router.post('/account', csrfCheck, account.changePassword);

module.exports = router;
