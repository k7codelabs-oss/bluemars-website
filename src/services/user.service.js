'use strict';
const User = require('../models/user.model');
const { hashPassword } = require('../utils/password');
const { isEmail } = require('../utils/validate');

/** Create an admin, or reset the password (and sessions) of an existing one. */
async function createOrReset(email, password, name = 'Administrator') {
  if (!isEmail(email)) throw new Error('A valid email is required.');
  if (!password || password.length < 10) throw new Error('Password must be at least 10 characters.');
  const passwordHash = await hashPassword(password);
  const existing = User.findByEmail(email);
  if (existing) {
    User.update(existing.id, { name, passwordHash });
    User.revokeSessions(existing.id);
    return 'reset';
  }
  User.create({ email, name, passwordHash });
  return 'created';
}

/** On first boot, create the admin from ADMIN_EMAIL / ADMIN_PASSWORD if no user exists. */
async function bootstrapFromEnv({ email, password }) {
  if (!email || !password || User.exists()) return;
  await createOrReset(email, password);
  console.log(`Admin user ${email} created from environment.`);
}

module.exports = { createOrReset, bootstrapFromEnv };
