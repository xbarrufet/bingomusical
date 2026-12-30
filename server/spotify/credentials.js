// COSTURA: tria on es guarden credencials, refresh token i state d'OAuth de Spotify segons BINGO_MODE.
const { isLocal } = require('../mode');

module.exports = isLocal ? require('./credentials-local') : require('./credentials-supabase');
