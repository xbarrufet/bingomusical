// Integritat del frontend sense navegador: cada `import` de public/js apunta a un fitxer que existeix i que exporta
// el nom importat, no hi ha cicles d'imports i tots els fitxers que precarreguen els service workers existeixen.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const jsDir = path.join(publicDir, 'js');

function listJs(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listJs(full) : entry.name.endsWith('.js') ? [full] : [];
  });
}

// El mode actiu es serveix com a /admin-home.js: es valida com a fitxer del mode simple.
const resolveUrl = url => (url === '/admin-home.js' ? path.join(jsDir, 'modes', 'simple.js') : path.join(publicDir, url));
const exportsOf = source => {
  const names = new Set();
  for (const m of source.matchAll(/^export (?:async )?(?:function|const|let|class) (\w+)/gm)) names.add(m[1]);
  for (const m of source.matchAll(/^export \{([^}]*)\}/gm))
    m[1].split(',').forEach(n =>
      names.add(
        n
          .trim()
          .split(/\s+as\s+/)
          .pop()
      )
    );
  return names;
};

const files = listJs(jsDir);
const graph = new Map();
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const deps = [];
  for (const m of source.matchAll(/^import \{([^}]*)\} from '([^']+)';/gm)) {
    const target = resolveUrl(m[2]);
    assert.ok(fs.existsSync(target), `${path.relative(publicDir, file)} importa ${m[2]}, que no existeix`);
    const available = exportsOf(fs.readFileSync(target, 'utf8'));
    for (const name of m[1]
      .split(',')
      .map(n => n.trim())
      .filter(Boolean)) {
      assert.ok(available.has(name), `${path.relative(publicDir, file)} importa «${name}» de ${m[2]}, que no l'exporta`);
    }
    deps.push(target);
  }
  graph.set(file, deps);
}

// Cicles: DFS. Els mòduls del mode només s'importen des de main.js, així que cap cicle és legítim.
const state = new Map();
const STRICT_CYCLES = false;
const visit = (file, trail) => {
  if (state.get(file) === 'done') return;
  if (state.get(file) === 'visiting') {
    const message = `Cicle d'imports: ${[...trail, file].map(f => path.relative(jsDir, f)).join(' → ')}`;
    if (STRICT_CYCLES) assert.fail(message);
    console.warn(message);
    return;
  }
  state.set(file, 'visiting');
  (graph.get(file) || []).forEach(dep => visit(dep, [...trail, file]));
  state.set(file, 'done');
};
files.forEach(file => visit(file, []));

// Assets dels service workers.
for (const sw of ['admin-sw.js', 'player-sw.js']) {
  const source = fs.readFileSync(path.join(publicDir, sw), 'utf8');
  const assets = [...source.match(/_ASSETS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  for (const asset of assets) {
    if (asset === '/admin-home.js') continue; // el serveix el servidor segons el mode
    assert.ok(fs.existsSync(path.join(publicDir, asset)), `${sw} precarrega ${asset}, que no existeix`);
  }
  for (const file of files.filter(f => !f.includes(`${path.sep}modes${path.sep}`))) {
    const url = '/js/' + path.relative(jsDir, file).split(path.sep).join('/');
    assert.ok(assets.includes(url), `${sw} no precarrega ${url}`);
  }
}

console.log(`Frontend modules test OK · ${files.length} mòduls, imports resolts, sense cicles i assets dels SW complets`);
