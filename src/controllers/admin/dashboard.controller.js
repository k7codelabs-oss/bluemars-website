'use strict';
const Project = require('../../models/project.model');
const Job = require('../../models/job.model');
const Enquiry = require('../../models/enquiry.model');
const Application = require('../../models/application.model');

exports.index = (req, res) => {
  res.render('admin/pages/dashboard', {
    title: 'Dashboard',
    stats: {
      projects: Project.count(),
      jobs: Job.countOpen(),
      enquiries: Enquiry.count(),
      newEnquiries: Enquiry.count('new'),
      applications: Application.count(),
      newApplications: Application.count('new'),
    },
    enquiries: Enquiry.latest(6),
    applications: Application.latest(6),
  });
};

/** Badge counts for the sidebar, on every admin page. */
exports.navCounts = (req, res, next) => {
  res.locals.counts = { enquiries: Enquiry.count('new'), applications: Application.count('new') };
  next();
};
