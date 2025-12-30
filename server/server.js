
/**
 * Redirect to the main application entry point.
 * This ensures that regardless of whether `npm start` (index.js) or `npm run server` (server.js) is used,
 * the correct MariaDB-backed application is launched.
 */
require('./index');
