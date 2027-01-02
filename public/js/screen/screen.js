// Pantalla pública de la partida (?screen=<id>) i vista de la Smart TV vinculada.
// Tots els jocs comparteixen el shell de la TV amb un adaptador per família.
import { api } from '/js/core/api.js';
import { bingoAdapter } from '/js/screen/adapters/bingo.js';
import { hitsterAdapter } from '/js/screen/adapters/hitster.js';
import { carreraAdapter } from '/js/screen/adapters/carrera.js';
import { mountTvShell } from '/js/screen/shell.js';

import { familyOf } from '/js/core/games.js';

// Adaptador de la TV de cada família.
const ADAPTERS = { hitster: (id, initial) => hitsterAdapter({ id, initial }), carrera: () => carreraAdapter(), bingo: (id, initial) => bingoAdapter({ id, initial }) };

export async function screenView(id, tv = null) {
  document.title = 'Screen · Bingo Musical';
  const initial = await api(`/api/games/${id}?view=screen`);
  const adapter = ADAPTERS[familyOf(initial)](id, initial);
  return mountTvShell({ id, tv, adapter });
}
