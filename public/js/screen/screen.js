// Pantalla pública de la partida (?screen=<id>) i vista de la Smart TV vinculada.
// Karaoke té el seu propi flux; la resta de jocs comparteixen el shell de la TV amb un adaptador per joc.
import { api } from '/js/core/api.js';
import { bingoAdapter } from '/js/screen/adapters/bingo.js';
import { hitsterAdapter } from '/js/screen/adapters/hitster.js';
import { karaokeScreenView } from '/js/screen/karaoke-screen.js';
import { mountTvShell } from '/js/screen/shell.js';

import { familyOf } from '/js/core/games.js';

// Adaptador de la TV de cada família (Karaoke té el seu propi flux).
const ADAPTERS = { hitster: () => hitsterAdapter(), bingo: (id, initial) => bingoAdapter({ id, initial }) };

export async function screenView(id, tv = null) {
  document.title = 'Screen · Bingo Musical';
  const initial = await api(`/api/games/${id}?view=screen`);
  if (familyOf(initial) === 'karaoke') return karaokeScreenView(id, tv, initial);
  const adapter = ADAPTERS[familyOf(initial)](id, initial);
  return mountTvShell({ id, tv, adapter });
}
