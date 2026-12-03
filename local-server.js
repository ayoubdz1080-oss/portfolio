/**
 * ====================================================================
 * AYOUB VIDEO EDITOR & CMS - LOCAL DEVELOPMENT ENTRYPOINT
 * Delegates directly to the backend engine in api/_server.js
 * ====================================================================
 */
const path = require('path');
module.exports = require(path.join(__dirname, 'api', '_server.js'));
