/**
 * ====================================================================
 * AYOUB VIDEO EDITOR & CMS - PRODUCTION / RENDER ENTRYPOINT
 * Launches the full enterprise CMS server and API engine.
 * Compatible with Render Web Services, Docker, and local development.
 * ====================================================================
 */
const path = require('path');
module.exports = require(path.join(__dirname, 'api', '_server.js'));
