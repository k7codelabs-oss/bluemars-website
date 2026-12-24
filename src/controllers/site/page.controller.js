'use strict';
const Service = require('../../models/service.model');
const Project = require('../../models/project.model');
const Job = require('../../models/job.model');

exports.home = (req, res) => {
  res.render('site/pages/home', {
    title: '',
    services: Service.listPublished(),
    projects: Project.listFeatured(6),
    openJobs: Job.countOpen(),
  });
};

exports.about = (req, res) => res.render('site/pages/about', { title: 'About Us' });

exports.services = (req, res) => res.render('site/pages/services', { title: 'Services', groups: Service.groups(Service.listPublished()) });

exports.robots = (req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /admin\nSitemap: ${res.locals.siteUrl}/sitemap.xml\n`);
};

exports.sitemap = (req, res) => {
  const urls = ['', '/about', '/services', '/projects', '/drawings', '/careers', '/contact',
    ...Project.publishedSlugs().map((s) => '/projects/' + s),
    ...Job.openSlugs().map((s) => '/careers/' + s)];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${res.locals.siteUrl}${u}</loc></url>`).join('')}</urlset>`);
};
