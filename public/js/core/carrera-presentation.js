export function carreraRankings(players = [], scores = {}) {
  return players
    .map(player => ({ ...player, score: Number(scores[player.id]) || 0 }))
    .sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)));
}
