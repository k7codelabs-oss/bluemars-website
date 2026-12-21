'use strict';
const { Router } = require('express');

const router = Router();
router.use('/admin', require('./admin.routes'));
router.use('/', require('./site.routes'));

module.exports = router;
