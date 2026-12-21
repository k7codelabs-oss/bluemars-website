'use strict';

function slugify(s) {
  return String(s || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'item';
}

/** Slug for `title` made unique with a numeric suffix; `taken(slug)` reports clashes. */
function uniqueSlug(title, taken) {
  const base = slugify(title);
  let slug = base, n = 2;
  while (taken(slug)) slug = `${base}-${n++}`;
  return slug;
}

module.exports = { slugify, uniqueSlug };
