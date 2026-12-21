'use strict';
const Project = require('../../models/project.model');
const { str } = require('../../utils/validate');

exports.index = (req, res) => {
  const category = str(req.query.category, 80);
  res.render('site/pages/projects', {
    title: 'Projects',
    category,
    categories: Project.publishedCategories(),
    projects: Project.listPublished(category),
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
