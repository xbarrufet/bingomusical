// COSTURA: tria la implementació d'autenticació de l'organitzador segons BINGO_MODE.
const { isSimple } = require('../mode');

module.exports = isSimple ? require('./simple-auth') : require('./supabase-auth');
