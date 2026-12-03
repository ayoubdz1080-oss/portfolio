/**
 * Vercel Serverless Function Entrypoint
 * Forwards all /api/* requests to the portfolio backend handler
 */
process.env.VERCEL = process.env.VERCEL || '1';
const app = require('./_server.js');
const handler = app.handleRequest || app;

module.exports = (req, res) => {
  return handler(req, res);
};
module.exports.default = module.exports;
