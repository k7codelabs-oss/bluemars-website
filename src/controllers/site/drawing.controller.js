'use strict';
const Drawing = require('../../models/drawing.model');
const drawings = require('../../services/drawing.service');

exports.index = (req, res) => res.render('site/pages/drawings', {
  title: 'Sample Drawings',
  description: 'PDF samples of our steel detailing work: ISO views, erection drawings, detail sheets, joist & deck and truss drawings.',
  drawings: Drawing.listPublished(),
});

/** Open the PDF in the browser; sets without a file yet go to the request form. */
exports.show = (req, res, next) => {
  const d = Drawing.findPublishedBySlug(String(req.params.slug));
  if (!d) return next();
  const file = drawings.filePath(d.file);
  if (!file) return res.redirect(302, `/drawings#${d.slug}`);
  res.sendFile(file, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Blue-Mars-${d.slug}.pdf"`,
      'Cache-Control': 'public, max-age=3600',
    },
  }, (err) => { if (err && !res.headersSent) next(err); });
};
