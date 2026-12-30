// COSTURA: tria on es guarden credencials, refresh token i state d'OAuth de Spotify segons BINGO_MODE.
const { isSimple } = require('../mode');

module.exports = isSimple ? require('./credentials-simple') : require('./credentials-supabase');
