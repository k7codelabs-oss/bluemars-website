'use strict';
// Usage: npm run create-admin -- email@company.com "StrongPassword" ["Full Name"]
// Creates the admin, or resets the password if the email already exists.
const { createOrReset } = require('../src/services/user.service');

const [email, password, name] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: npm run create-admin -- you@company.com "StrongPassword" ["Full Name"]');
  process.exit(1);
}
createOrReset(email, password, name)
  .then((r) => console.log(r === 'created' ? `Admin ${email} created. Sign in at /admin` : `Password reset for ${email}.`))
  .catch((e) => { console.error(e.message); process.exit(1); });
