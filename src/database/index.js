'use strict';
// Opens the database, applies the schema and seeds default content.
const { db, transaction } = require('./connection');
require('./seed').run();

module.exports = { db, transaction };
