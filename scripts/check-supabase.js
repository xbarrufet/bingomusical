const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

for (const line of fs.readFileSync('config.env', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
}

const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!process.env.SUPABASE_URL || !secretKey) {
  console.error('Falten SUPABASE_URL i SUPABASE_SECRET_KEY a config.env');
  process.exit(1);
}

const client = createClient(process.env.SUPABASE_URL, secretKey, { auth: { persistSession: false } });
(async () => {
  const tables = ['organizers', 'spotify_connections', 'groups', 'participants', 'games', 'cards', 'draws', 'marks'];
  for (const table of tables) {
    const { error } = await client.from(table).select('*', { count: 'exact', head: true });
    if (error) throw new Error(`${table}: ${error.message}`);
  }
  const phase4Checks = [
    ['groups', 'updated_at'],
    ['participants', 'last_seen_at'],
    ['games', 'updated_at'],
    ['cards', 'updated_at'],
    ['games', 'paused'],
    ['games', 'revealed']
  ];
  for (const [table, column] of phase4Checks) {
    const { error } = await client.from(table).select(column, { head: true, count: 'exact' });
    if (error) throw new Error(`fase 4 ${table}.${column}: ${error.message}`);
  }
  console.log(`Supabase schema OK · ${tables.length} taules · fases 4 i 5 aplicades`);
})().catch(error => {
  console.error(`Supabase schema ERROR: ${error.message}`);
  process.exitCode = 1;
});
