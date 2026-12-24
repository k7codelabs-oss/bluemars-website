'use strict';
const Project = require('../../models/project.model');
const images = require('../../services/image.service');
const { PROJECT_CATEGORIES } = require('../../database/content');
const { str, int, bool, ids, oneOf } = require('../../utils/validate');
const { uniqueSlug } = require('../../utils/slug');

function renderForm(res, project, errors = []) {
  res.render('admin/pages/project-form', {
    title: project.id ? 'Edit project' : 'New project',
    project,
    images: project.id ? Project.images(project.id) : [],
    categories: PROJECT_CATEGORIES,
    errors,
  });
}

function fromBody(body) {
  return {
    title: str(body.title, 160), category: oneOf(body.category, PROJECT_CATEGORIES, 'Other'), client: str(body.client, 120),
    location: str(body.location, 120), year: str(body.year, 10), scope: str(body.scope, 300), tonnage: str(body.tonnage, 40),
    summary: str(body.summary, 400), description: str(body.description, 20000),
    featured: bool(body.featured), published: bool(body.published), sort_order: int(body.sort_order),
  };
}

exports.index = (req, res) => res.render('admin/pages/projects', { title: 'Projects', projects: Project.listAll() });

exports.create = (req, res) => renderForm(res, { published: 1 });

exports.edit = (req, res, next) => {
  const project = Project.findById(int(req.params.id));
  if (!project) return next();
  renderForm(res, project);
};

exports.save = async (req, res, next) => {
  try {
    const id = int(req.body.id);
    if (id && !Project.findById(id)) return next();
    const data = fromBody(req.body);
    if (!data.title) return renderForm(res.status(400), { ...data, id }, ['Title is required.']);

    data.slug = uniqueSlug((id && str(req.body.slug, 80)) || data.title, (s) => Project.slugTaken(s, id));
    const projectId = id || Project.create(data);
    if (id) Project.update(id, data);

    // Gallery changes: delete ticked images, set cover, add new uploads.
    for (const imageId of ids(req.body.delete_images)) {
      const img = Project.findImage(imageId, projectId);
      if (img) { Project.removeImage(img.id); images.deleteProjectImage(img); }
    }
    const cover = int(req.body.cover_image);
    if (cover && Project.findImage(cover, projectId)) Project.setCover(projectId, cover);
    Project.fixCover(projectId);

    let failed = 0;
    for (const file of req.files || []) {
      try { Project.addImage(projectId, await images.saveProjectImage(file.buffer)); } catch { failed++; }
    }
    req.flash(failed ? `Project saved, but ${failed} file(s) were not valid images and were skipped.` : 'Project saved.', failed ? 'warn' : 'ok');
    res.redirect(303, `/admin/projects/${projectId}`);
  } catch (e) { next(e); }
};

exports.destroy = (req, res) => {
  const id = int(req.params.id);
  const gallery = Project.images(id);
  Project.remove(id);
  gallery.forEach(images.deleteProjectImage);
  req.flash('Project deleted.');
  res.redirect(303, '/admin/projects');
};
