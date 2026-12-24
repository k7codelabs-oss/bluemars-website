'use strict';
const Project = require('../../models/project.model');
const Drawing = require('../../models/drawing.model');
const { PROJECT_CATEGORIES } = require('../../database/content');
const { oneOf } = require('../../utils/validate');

exports.index = (req, res) => {
  const category = oneOf(req.query.category, PROJECT_CATEGORIES);
  const counts = Object.fromEntries(Project.publishedCategories().map((c) => [c.category, c.n]));
  res.render('site/pages/projects', {
    title: category ? `${category} Projects` : 'Projects',
    category,
    categories: PROJECT_CATEGORIES.map((c) => ({ category: c, n: counts[c] || 0 })),
    projects: Project.listPublished(category),
    drawings: Drawing.listPublished(),
  });
};

exports.show = (req, res, next) => {
  const project = Project.findPublishedBySlug(req.params.slug);
  if (!project) return next();
  res.render('site/pages/project', {
    title: project.title,
    description: project.summary,
    project,
    images: Project.images(project.id, project.cover_image || 0),
    related: Project.listRelated(project, 3),
  });
};
