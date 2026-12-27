const crypto = require('crypto');
const { groups, supabase, supabaseConfigured } = require('../db/repositories');

async function createGroup(name = 'Nova família', hostId = null) {
  const id = crypto.randomBytes(3).toString('hex').toUpperCase();
  const group = { id, name: String(name).trim() || 'Nova família', members: [], createdAt: Date.now() };
  if (supabaseConfigured) {
    const result = await supabase.from('groups').insert({ id, host_id: hostId, name: group.name, status: 'lobby' });
    if (result.error) throw result.error;
  } else groups.set(id, group);
  return group;
}

async function getGroup(id) {
  const key = String(id).toUpperCase();
  if (!supabaseConfigured) return groups.get(key);
  const group = await supabase.from('groups').select('*').eq('id', key).maybeSingle();
  if (group.error) throw group.error;
  if (!group.data) return null;
  const members = await supabase.from('participants').select('id,name,connected_at,last_seen_at').eq('group_id', key).order('created_at');
  if (members.error) throw members.error;
  return { id: group.data.id, name: group.data.name, status: group.data.status, members: (members.data || []).map(member => ({ id: member.id, name: member.name, connected: Boolean(member.last_seen_at && Date.now() - new Date(member.last_seen_at).getTime() < 30000) })), createdAt: new Date(group.data.created_at).getTime() };
}
async function addMember(group, name) {
  const member = { id: crypto.randomUUID(), name: String(name).trim() };
  if (supabaseConfigured) {
    const result = await supabase.from('participants').insert({ id: member.id, group_id: group.id, name: member.name });
    if (result.error) throw result.error;
  } else group.members.push(member);
  return member;
}

module.exports = { createGroup, getGroup, addMember };
