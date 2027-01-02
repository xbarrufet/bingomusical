require('../server/state'); // Carrega config.env també quan s'executa com a funció serverless.

module.exports = function health(request, response) {
  response.status(200).json({
    ok: true,
    service: 'bingo-musical',
    environment: process.env.ENVIRONMENT || process.env.VERCEL_ENV || 'local',
    commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
    timestamp: new Date().toISOString()
  });
};
