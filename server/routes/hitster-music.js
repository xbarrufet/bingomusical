const { body, send } = require('../response');
const { requireOrganizer } = require('../auth/organizer-auth');
const store = require('../db/hitster-music');
const { normalizeDocument, validationError } = require('../services/hitster-music-service');
function errorResponse(res, error) {
  if (error?.code === 'validation_error') return send(res, 400, { error: error.message, code: error.code, field: error.field });
  if (store.isDuplicate(error) || error?.code === '23505')
    return send(res, 409, { error: 'La cançó ja existeix dins del bloc', code: 'spotify_id_conflict' });
  return send(res, 500, { error: error?.message || 'No s’ha pogut actualitzar el catàleg musical', code: 'hitster_music_catalog_error' });
}
const activeFilter = url => {
  const value = url.searchParams.get('active');
  return value === 'all' ? 'all' : value === 'false' ? false : true;
};
async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const action = parts[3];
  const id = parts[4];
  const organizer = await requireOrganizer(req, res);
  if (!organizer) return true;
  try {
    if (req.method === 'GET' && action === 'blocks') return send(res, 200, await store.listBlocks({ active: activeFilter(url) }));
    if (req.method === 'GET' && action === 'tracks')
      return send(
        res,
        200,
        await store.listTracks({
          blockId: url.searchParams.get('blockId') || '',
          active: activeFilter(url),
          search: url.searchParams.get('search') || ''
        })
      );
    if (req.method === 'POST' && action === 'import') {
      const result = await store.importDocument(normalizeDocument(await body(req)));
      return send(res, 201, { ...result, imported: result.tracks.length });
    }
    if (req.method === 'PATCH' && action === 'blocks' && id) {
      const payload = await body(req);
      if (typeof payload.isActive !== 'boolean') throw validationError('isActive', 'Ha de ser booleà');
      const result = await store.toggleBlock(id, payload.isActive);
      return result ? send(res, 200, result) : send(res, 404, { error: 'Bloc no trobat' });
    }
    if (req.method === 'PATCH' && action === 'tracks' && id) {
      const payload = await body(req);
      if (typeof payload.isActive !== 'boolean') throw validationError('isActive', 'Ha de ser booleà');
      const result = await store.toggleTrack(id, payload.isActive);
      return result ? send(res, 200, result) : send(res, 404, { error: 'Cançó no trobada' });
    }
    return false;
  } catch (error) {
    return errorResponse(res, error);
  }
}
module.exports = { handle };
