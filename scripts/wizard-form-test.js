// Lògica del formulari de l'assistent (sense DOM): valors per defecte, validació per joc i dades de la petició.
const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const { registerHooks } = require('module');
const { publicCatalog } = require('../server/games-catalog');

// Els mòduls del navegador s'importen amb rutes absolutes (/js/...): aquí es resolen dins de public/.
const publicUrl = pathToFileURL(path.join(__dirname, '..', 'public')).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec.startsWith('/js/') ? publicUrl + spec : spec, ctx) });

(async () => {
  const { createWizard, isCarrera, isDiscovery, isHitster, isHitsterHits, songLimits } = await import('../public/js/admin/wizard/state.js');
  const { applyCatalogDefaults, configErrors, playlistGameConfig, playlistIssue, parse, switchGameGroup } =
    await import('../public/js/admin/wizard/config.js');

  const wizard = gameType => {
    const w = createWizard();
    w.catalog = JSON.parse(JSON.stringify(publicCatalog()));
    applyCatalogDefaults(w);
    w.gameType = gameType;
    return w;
  };

  // Defaults del catàleg i família de cada joc.
  const bingo = wizard('bingo');
  assert.deepStrictEqual([bingo.config.rows, bingo.config.columns, bingo.config.numbersPerRow], ['3', '9', '5']);
  assert.deepStrictEqual(configErrors(bingo), {});
  assert.ok(!isHitster(bingo) && !isDiscovery(bingo));
  assert.ok(isHitster(wizard('hitster-bso')) && !isHitsterHits(wizard('hitster-bso')));
  assert.ok(isHitster(wizard('hitster-hits')) && isHitsterHits(wizard('hitster-hits')));
  assert.ok(isDiscovery(wizard('discovery')));
  assert.ok(songLimits(bingo).max > 0);
  assert.strictEqual(songLimits(wizard('discovery')), null);
  const carrera = wizard('carrera');
  assert.ok(isCarrera(carrera));
  assert.deepStrictEqual(configErrors(carrera), {});
  assert.strictEqual(playlistIssue(carrera, { songCount: 1 }), '');
  assert.deepStrictEqual(playlistGameConfig(carrera), { lyrics: 'after-reveal', limitMode: 'points', limit: 100 });
  carrera.config.limit = '1000';
  assert.deepStrictEqual(Object.keys(configErrors(carrera)), ['limit']);
  carrera.config.limit = '100';

  // Sense catàleg (partida ja creada) la família ve de la partida.
  const existing = createWizard('ABC');
  existing.game = { family: 'hitster' };
  assert.ok(isHitster(existing));
  assert.strictEqual(existing.step, 3);

  // Validació de Bingo.
  bingo.config.rows = '1';
  assert.deepStrictEqual(Object.keys(configErrors(bingo)), ['rows']);
  bingo.config.rows = '3';
  bingo.config.columns = '5';
  bingo.config.numbersPerRow = '6';
  assert.deepStrictEqual(Object.keys(configErrors(bingo)), ['numbersPerRow']);
  bingo.config.numbersPerRow = '5';
  bingo.config.roundSeconds = '700';
  assert.deepStrictEqual(Object.keys(configErrors(bingo)), ['roundSeconds']);
  bingo.config.roundSeconds = '';
  assert.strictEqual(playlistIssue(bingo, { songCount: 4 }).includes('almenys 5'), true);
  assert.strictEqual(playlistIssue(bingo, { songCount: 30 }), '');

  // Hitster: dificultat i el mateix camp de temps que Bingo (opcional; buit = valor per defecte del servidor).
  const hitster = wizard('hitster-bso');
  assert.deepStrictEqual(configErrors(hitster), {});
  hitster.config.roundSeconds = '0';
  assert.deepStrictEqual(Object.keys(configErrors(hitster)), ['roundSeconds']);
  hitster.config.roundSeconds = '9999';
  assert.deepStrictEqual(Object.keys(configErrors(hitster)), ['roundSeconds']);
  hitster.config.roundSeconds = '25';
  hitster.config.difficulty = 'x';
  assert.deepStrictEqual(Object.keys(configErrors(hitster)), ['difficulty']);
  hitster.config.difficulty = 'expert';
  assert.deepStrictEqual(configErrors(hitster), {});
  assert.strictEqual(playlistGameConfig(hitster).songSeconds, 25);
  assert.strictEqual(playlistGameConfig(hitster).difficulty, 'expert');
  hitster.config.roundSeconds = '';
  assert.ok(!('songSeconds' in playlistGameConfig(hitster)), 'buit: el servidor aplica el valor per defecte');

  // El camp «Temps» és compartit: Hitster surt amb 25 i cada família recorda el seu valor en canviar de joc.
  const switching = wizard('bingo');
  assert.strictEqual(switching.config.roundSeconds, '');
  switching.config.roundSeconds = '40';
  switchGameGroup(switching, 'hitster');
  assert.strictEqual(switching.config.roundSeconds, '25');
  switching.config.roundSeconds = '30';
  switchGameGroup(switching, 'bingo');
  assert.strictEqual(switching.config.roundSeconds, '40');
  switchGameGroup(switching, 'hitster');
  assert.strictEqual(switching.config.roundSeconds, '30');

  // Descobriment: límit de cançons i cap comprovació de la mida de la playlist.
  const discovery = wizard('discovery');
  assert.deepStrictEqual(configErrors(discovery), {});
  discovery.config.songLimitEnabled = true;
  discovery.config.songLimit = '0';
  assert.deepStrictEqual(Object.keys(configErrors(discovery)), ['songLimit']);
  discovery.config.songLimitEnabled = false;
  assert.deepStrictEqual(configErrors(discovery), {});
  assert.strictEqual(playlistIssue(discovery, { songCount: 1 }), '');

  // Configuració enviada al servidor.
  bingo.config.roundSeconds = '30';
  assert.deepStrictEqual(playlistGameConfig(bingo), {
    rows: 3,
    columns: 5,
    numbersPerRow: 5,
    songLimitEnabled: false,
    songSeconds: 30,
    lyrics: 'after-reveal'
  });
  bingo.config.songLimitEnabled = true;
  bingo.config.songLimit = '4';
  assert.deepStrictEqual(Object.keys(configErrors(bingo)), ['songLimit']);
  bingo.config.songLimit = '20';
  assert.deepStrictEqual(configErrors(bingo), {});
  assert.deepStrictEqual(playlistGameConfig(bingo).songLimit, 20);
  assert.ok(playlistIssue(bingo, { songCount: 50 }) === '' && playlistIssue(bingo, { songCount: 3 }) !== '');
  assert.ok(Number.isNaN(parse('x')) && parse(' 12 ') === 12);

  console.log('Wizard form test OK · defaults, validació per joc i configuració de la petició');
})();
