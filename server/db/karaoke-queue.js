// FAÇANA de la cua de peticions de Karaoke: Supabase si està configurat, la implementació local si no.
const { supabaseConfigured } = require('./supabase');
const { KARAOKE_MAX_QUEUE } = require('../config');
const impl = supabaseConfigured ? require('./karaoke-queue-supabase') : require('./karaoke-queue-local');

module.exports = {
  KARAOKE_MAX_QUEUE,
  loadQueue: impl.loadQueue,
  enqueueRequest: impl.enqueueRequest,
  cancelRequest: impl.cancelRequest,
  takeNextRequest: impl.takeNextRequest,
  restoreRequest: impl.restoreRequest
};
