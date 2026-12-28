const { body, send } = require('../response');
const { createGroup, getGroup, addMember } = require('../services/group-service');
const { requireOrganizer } = require('../auth/organizer-auth');

async function handle(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  if (req.method === 'POST' && parts.length === 2) {
    const organizer = await requireOrganizer(req, res);
    if (!organizer) return true;
    return send(res, 201, await createGroup((await body(req)).name, organizer.testBypass ? null : organizer.id));
  }
  if (parts.length >= 3) {
    const group = await getGroup(parts[2]);
    if (!group) return send(res, 404, { error: 'Grup no trobat' });
    if (req.method === 'GET') return send(res, 200, group);
    if (req.method === 'POST' && parts[3] === 'members') return send(res, 201, await addMember(group, (await body(req)).name));
  }
  return false;
}
module.exports = { handle };
