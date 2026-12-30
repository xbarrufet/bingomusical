// COSTURA: tria la implementació d'autenticació de l'organitzador segons BINGO_MODE.
const { isLocal } = require('../mode');

module.exports = isLocal ? require('./local-auth') : require('./supabase-auth');
