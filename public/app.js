const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const room = params.get('room');
let pollTimer;
let state = { game: null, player: null, card: null };

const esc = value => String(value).replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]));
const api = async (url, options = {}) => { const headers = new Headers(options.headers || {}); const token = localStorage.getItem('bingo-organizer-access-token'); if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`); const response = await fetch(url, { ...options, headers }); const raw = await response.text(); let data = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { if (!response.ok) throw new Error(raw || `Error HTTP ${response.status}`); throw new Error('Resposta invàlida del servidor'); } if (!response.ok) throw new Error(data.error || raw || 'Hi ha hagut un error'); return data; };
async function restoreOAuthSession() { const fragment = new URLSearchParams(location.hash.replace(/^#/, '')); const token = fragment.get('access_token'); if (!token) return; localStorage.setItem('bingo-organizer-access-token', token); history.replaceState({}, document.title, `${location.pathname}${location.search}`); }
async function signInWithGoogle() { const config = await api('/api/auth/config'); if (!config.configured || !window.supabase?.createClient) throw new Error('Google Auth no està configurat'); const client = window.supabase.createClient(config.url, config.publishableKey, { auth: { flowType: 'implicit', persistSession: false } }); const result = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } }); if (result.error) throw result.error; }
async function connectSpotify(returnTo = '/') { const result = await api('/api/spotify/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ returnTo }) }); location.href = result.url; }

function brand() { return `<a class="brand" href="/"><span class="brand-mark">♫</span><span>Bingo <em>Musical</em></span></a>`; }

async function home() {
  let playlists;
  const spotify = await api('/api/spotify/status');
  const auth = await api('/api/auth/me');
  playlists = await api('/api/playlists');
  const authPanel = auth.authenticated
    ? `<div class="panel auth-panel"><strong>Sessió d’organitzador activa</strong><span>${esc(auth.user.displayName || auth.user.email)}</span><button class="button secondary" id="logout-organizer">Tancar sessió</button></div>`
    : `<div class="panel auth-panel"><h2>Accés d’organitzador</h2><p class="sub">Inicia sessió per crear i controlar partides.</p><form id="organizer-auth"><div class="inline-form"><input name="email" type="email" placeholder="correu@exemple.com" required /><input name="password" type="password" placeholder="Contrasenya" minlength="6" required /><button class="button primary" data-auth-action="login">Entrar</button><button class="button secondary" type="button" data-auth-action="signup">Crear compte</button></div><button class="button secondary" type="button" id="google-auth" style="margin-top:12px;width:100%">Continuar amb Google</button><small id="auth-status" class="form-hint"></small></form></div>`;
  app.innerHTML = `<main>${authPanel}
    <section class="hero"><div class="eyebrow">Una festa. Una playlist. Un guanyador.</div><h1>El teu bingo,<br><span>amb ritme.</span></h1><p>Tria una playlist, afegeix els jugadors i deixa que els cartrons es generin automàticament amb els seus temes.</p></section>
    <section class="layout"><div class="panel"><h2>Prepara una nova partida</h2><p class="sub">Selecciona la playlist, els camps del cartró i els participants.</p><form id="new-game"><div class="form-grid"><div class="field full"><label for="spotify-playlist-url">Carregar una playlist de Spotify</label><div class="inline-form"><input id="spotify-playlist-url" type="url" placeholder="https://open.spotify.com/playlist/..." /><button type="button" class="button secondary" id="import-playlist">Carregar</button><button type="button" class="button secondary" id="spotify-login-home">${spotify.authenticated ? 'Reconnectar Spotify' : 'Connectar Spotify'}</button></div><small id="playlist-import-status" class="form-hint">${spotify.authenticated ? 'Spotify està connectat.' : 'Connecta Spotify abans de carregar una playlist.'} També pots continuar seleccionant una playlist local.</small></div><div class="field full"><label>Playlist</label><div class="playlist-table-wrap"><table class="playlist-table"><thead><tr><th></th><th>Nom</th><th>Temes</th></tr></thead><tbody id="playlist-list">${playlists.map((playlist, i) => `<tr class="playlist-row ${i === 0 ? 'selected' : ''}" data-playlist="${esc(playlist.id)}"><td><input type="radio" name="playlist" value="${esc(playlist.id)}" ${i === 0 ? 'checked' : ''} /></td><td><strong>${esc(playlist.name)}</strong><small>${esc(playlist.description)}</small></td><td>${playlist.songCount}</td></tr>`).join('')}</tbody></table></div></div><div class="field full"><label>Text visible al cartró</label><div class="card-fields"><label class="checkbox-option"><input type="checkbox" name="card-field" value="number" checked /><span>Numero</span></label><label class="checkbox-option"><input type="checkbox" name="card-field" value="title" checked /><span>Titol</span></label><label class="checkbox-option"><input type="checkbox" name="card-field" value="artist" checked /><span>Autor</span></label></div></div><div class="field full"><label for="player-count">Nombre de jugadors</label><input id="player-count" type="number" min="1" max="40" value="4" /></div><div class="field full"><label>Qui juga?</label><div class="players-input" id="players-input"></div></div></div><div class="form-actions"><button class="button primary">Crear partida</button></div></form></div><aside class="panel"><h2>Com funciona</h2><p class="sub">Tres passos i la sala ja està en marxa.</p><div class="feature-list"><div class="feature"><div class="feature-icon">01</div><div><strong>Tria la playlist</strong><p>Els temes de la playlist seran els del sorteig i els cartrons.</p></div></div><div class="feature"><div class="feature-icon">02</div><div><strong>Convida la colla</strong><p>Comparteix el QR perquè cadascú triï el seu nom.</p></div></div><div class="feature"><div class="feature-icon">03</div><div><strong>Fes sonar la música</strong><p>Prem el botó i deixa que els cartrons facin la resta.</p></div></div></div></aside></section>
  </main>`;
  document.querySelector('#logout-organizer')?.addEventListener('click', () => { localStorage.removeItem('bingo-organizer-access-token'); location.reload(); });
  document.querySelector('#google-auth')?.addEventListener('click', async () => { const status = document.querySelector('#auth-status'); status.textContent = 'Obrint Google...'; try { await signInWithGoogle(); } catch (error) { status.textContent = error.message; } });
  document.querySelector('#organizer-auth')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget; const status = document.querySelector('#auth-status'); const action = event.submitter?.dataset.authAction || 'login';
    status.textContent = 'Connectant...';
    try { const result = await api(`/api/auth/${action}`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ email: form.email.value, password: form.password.value }) }); if (result.access_token) { localStorage.setItem('bingo-organizer-access-token', result.access_token); location.reload(); } else status.textContent = action === 'signup' ? 'Compte creat. Revisa el correu de verificació abans d’entrar.' : 'No s’ha rebut cap sessió.'; } catch (error) { status.textContent = error.message; }
  });
  const selectPlaylist = row => { document.querySelectorAll('.playlist-row').forEach(item => item.classList.remove('selected')); row.classList.add('selected'); row.querySelector('input').checked = true; };
  const bindPlaylistRows = () => document.querySelectorAll('.playlist-row').forEach(row => row.addEventListener('click', () => selectPlaylist(row)));
  bindPlaylistRows();
  document.querySelector('#spotify-login-home')?.addEventListener('click', async () => { if (!spotify.configured) { document.querySelector('#playlist-import-status').textContent = 'Falta configurar Spotify al servidor.'; return; } try { await connectSpotify('/'); } catch (error) { document.querySelector('#playlist-import-status').textContent = error.message; } });
  document.querySelector('#import-playlist').addEventListener('click', async () => {
    const button = document.querySelector('#import-playlist');
    const status = document.querySelector('#playlist-import-status');
    const url = document.querySelector('#spotify-playlist-url').value.trim();
    if (!url) { status.textContent = 'Enganxa una URL de playlist de Spotify.'; return; }
    if (!spotify.configured) { status.textContent = 'Falta configurar Spotify al servidor.'; return; }
    if (!spotify.authenticated) {
      sessionStorage.setItem('pending-spotify-playlist-url', url);
      status.textContent = 'Cal connectar Spotify. Redirigint...';
      try { await connectSpotify('/'); } catch (error) { status.textContent = error.message; }
      return;
    }
    button.disabled = true; button.textContent = 'Carregant...'; status.textContent = 'Connectant amb Spotify i llegint les cançons...';
    try {
      const playlist = await api('/api/playlists/import', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({url}) });
      playlists = playlists.filter(item => item.id !== playlist.id).concat(playlist);
      document.querySelector('#playlist-list').insertAdjacentHTML('beforeend', `<tr class="playlist-row" data-playlist="${esc(playlist.id)}"><td><input type="radio" name="playlist" value="${esc(playlist.id)}" /></td><td><strong>${esc(playlist.name)}</strong><small>${esc(playlist.description)}</small></td><td>${playlist.songCount}</td></tr>`);
      const row = document.querySelector(`.playlist-row[data-playlist="${CSS.escape(playlist.id)}"]`);
      selectPlaylist(row); bindPlaylistRows();
      status.textContent = `Playlist carregada: ${playlist.songCount} cançons disponibles.`;
      button.textContent = 'Carregada ✓'; button.classList.add('feedback-success');
    } catch (error) { status.textContent = error.message; button.textContent = 'Carregar'; }
    button.disabled = false;
  });
  const pendingPlaylistUrl = sessionStorage.getItem('pending-spotify-playlist-url');
  if (pendingPlaylistUrl && spotify.authenticated) {
    sessionStorage.removeItem('pending-spotify-playlist-url');
    document.querySelector('#spotify-playlist-url').value = pendingPlaylistUrl;
    document.querySelector('#import-playlist').click();
  }
  const count = document.querySelector('#player-count');
  const renderPlayers = () => { const n = Math.max(1, Math.min(40, Number(count.value) || 1)); document.querySelector('#players-input').innerHTML = Array.from({length:n}, (_, i) => `<div class="player-input"><span>${String(i+1).padStart(2,'0')}</span><input name="player" placeholder="Nom del jugador ${i+1}" required /></div>`).join(''); };
  count.addEventListener('input', renderPlayers); renderPlayers();
  document.querySelector('#new-game').addEventListener('submit', async e => { e.preventDefault(); const players = [...document.querySelectorAll('[name=player]')].map(i => i.value.trim()).filter(Boolean); const cardFields = [...document.querySelectorAll('[name=card-field]:checked')].map(i => i.value); if (!players.length || !cardFields.length) { alert(!players.length ? 'Afegeix com a mínim un jugador' : 'Selecciona com a mínim un camp del cartró'); return; } const adminTab = window.open('about:blank', 'bingo-admin'); try { const game = await api('/api/games', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playlistId:document.querySelector('[name=playlist]:checked').value, players, cardFields})}); if (adminTab) adminTab.location.href = `/?admin=${game.id}`; location.href = `/?screen=${game.id}`; } catch (error) { if (adminTab) adminTab.close(); alert(error.message); } });
}

async function hostView(id) {
  document.title = 'Admin · Bingo Musical';
  let game = await api(`/api/games/${id}`); state.game = game;
  const spotify = await api('/api/spotify/status');
  app.innerHTML = `<main><div class="game-head"><div><div class="eyebrow">Panell d’administració · <span class="room-code">${id}</span></div><h1 style="margin:10px 0 0;font-size:2.8rem;letter-spacing:-.06em">Controla la partida.</h1><p class="game-playlist">Playlist: <strong>${esc(game.playlist.name)}</strong> · ${game.playlist.songCount} temes</p></div><div class="host-actions"><button class="button secondary" id="spotify-login">${spotify.authenticated ? 'Reconnectar Spotify' : 'Connectar Spotify'}</button><button class="button secondary" id="sync-playlist">Sincronitzar playlist</button><button class="button secondary" id="open-screen">Obrir pantalla QR</button><button class="button secondary" id="new-room">Nova partida</button></div></div><div class="admin-layout"><section class="panel"><div class="current-song"><div class="label">Cançó privada de l’administrador</div><div class="current-number" id="current-number"></div><h2 id="current-title">Preparats?</h2><p id="current-artist">El primer tema encara està per descobrir.</p><div class="song-owners"><strong>La tenen al cartró:</strong><span id="current-owners">—</span></div></div><div class="stats"><div class="stat"><b id="draw-count">0</b><span>cançons sonades</span></div><div class="stat"><b id="connected-count">0/${game.players.length}</b><span>jugadors connectats</span></div></div><div class="admin-controls"><button class="button secondary" id="pause-song">Pausar</button><button class="button secondary" id="reveal-song">Ha estat endevinada!!</button><button class="button primary draw-button" id="draw-song">Següent cançó</button></div><div class="history"><h3>Historial de la partida</h3><div class="history-list" id="history-list"><span class="empty">Encara no hi ha cançons.</span></div></div></section></div></main>`;
  const render = data => { state.game = data; const last = data.drawn.at(-1); const revealButton = document.querySelector('#reveal-song'); const drawButton = document.querySelector('#draw-song'); const owners = last ? data.players.filter(player => player.card?.cells?.some(cell => !cell.empty && String(cell.number) === String(last.playlistNumber))).map(player => player.name) : []; document.querySelector('#current-number').textContent = last ? `Número ${last.playlistNumber}` : ''; document.querySelector('#current-title').textContent = last?.title || 'Preparats?'; document.querySelector('#current-artist').textContent = last?.artist || 'El primer tema encara està per descobrir.'; document.querySelector('#current-owners').textContent = owners.length ? owners.join(', ') : (last ? 'Cap jugador connectat amb aquest tema' : '—'); document.querySelector('#draw-count').textContent = data.drawn.length; document.querySelector('#connected-count').textContent = `${data.players.filter(p=>p.connected).length}/${data.players.length}`; document.querySelector('#pause-song').textContent = data.paused ? 'Reprendre' : 'Pausar'; document.querySelector('#pause-song').disabled = !last; revealButton.disabled = data.revealed || !last; revealButton.textContent = data.revealed ? 'Endevinada ✓' : 'Ha estat endevinada!!'; revealButton.classList.toggle('feedback-success', data.revealed); drawButton.disabled = false; document.querySelector('#history-list').innerHTML = data.drawn.length ? data.drawn.slice().reverse().map(s=>`<span class="history-chip"><b>${esc(s.playlistNumber || s.number)}</b> · ${esc(s.title)} <small>${esc(s.artist)}</small></span>`).join('') : '<span class="empty">Encara no hi ha cançons.</span>'; };
  render(game);
  document.querySelector('#spotify-login').addEventListener('click', async () => { try { await connectSpotify(`/?admin=${id}`); } catch (error) { alert(error.message); } });
  document.querySelector('#sync-playlist').addEventListener('click', async () => { const button = document.querySelector('#sync-playlist'); button.disabled = true; button.textContent = 'Sincronitzant...'; try { const result = await api('/api/spotify/sync-playlist', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playlistId:game.playlist.id})}); button.textContent = `Playlist sincronitzada ✓ (${result.count})`; button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.textContent = 'Sincronitzar playlist'; alert(error.message); } });
  document.querySelector('#open-screen').addEventListener('click', () => window.open(`/?screen=${id}`, '_blank'));
  document.querySelector('#pause-song').addEventListener('click', async () => { try { render(await api(`/api/games/${id}/${state.game.paused ? 'resume' : 'pause'}`, {method:'POST'})); } catch (error) { alert(error.message); } });
  document.querySelector('#reveal-song').addEventListener('click', async () => { const button = document.querySelector('#reveal-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Revelant...'; try { render(await api(`/api/games/${id}/reveal`, {method:'POST'})); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en revelar'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Ha estat endevinada!!'; }, 1800); alert(error.message); } });
  document.querySelector('#draw-song').addEventListener('click', async () => { const button = document.querySelector('#draw-song'); button.disabled = true; button.classList.add('feedback-loading'); button.textContent = 'Reproduint...'; try { const updated = await api(`/api/games/${id}/draw`, {method:'POST'}); render(updated); button.classList.remove('feedback-loading'); button.classList.add('feedback-success'); button.textContent = 'Cançó sonant ✓'; setTimeout(() => { button.classList.remove('feedback-success'); button.textContent = 'Següent cançó'; }, 1800); } catch (error) { button.disabled = false; button.classList.remove('feedback-loading'); button.classList.add('feedback-error'); button.textContent = 'Error en reproduir'; setTimeout(() => { button.classList.remove('feedback-error'); button.textContent = 'Següent cançó'; }, 1800); alert(error.message); } });
  document.querySelector('#new-room').addEventListener('click', () => location.href = '/');
  pollTimer = setInterval(async () => { try { render(await api(`/api/games/${id}`)); } catch {} }, 1800);
}

async function screenView(id) {
  document.title = 'Screen · Bingo Musical';
  const network = await api('/api/network');
  const isLocalhost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const joinBase = isLocalhost ? network.origin : location.origin;
  const joinUrl = `${joinBase}/?room=${id}`;
  app.innerHTML = `<main class="screen-page"><section class="screen-layout"><div class="screen-qr"><div class="eyebrow">Uneix-te al bingo musical</div><img alt="QR per unir-se a la partida" src="https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=8&data=${encodeURIComponent(joinUrl)}" /><strong>Escaneja per triar el teu nom</strong><div class="join-url">${esc(joinUrl)}</div></div><div class="screen-status"><div class="eyebrow">Jugadors connectats</div><div class="screen-players" id="screen-players"></div><div class="screen-reveal" id="screen-reveal"><span>La cançó sonarà aquí</span><b>Esperant la següent cançó…</b></div></div></section></main>`;
  const render = data => { document.querySelector('#screen-players').innerHTML = data.players.map(p=>`<div class="screen-player"><span class="player-dot ${p.connected?'connected':''}"></span>${esc(p.name)}</div>`).join(''); const last = data.drawn.at(-1); const reveal = document.querySelector('#screen-reveal'); if (data.revealed && last?.title) { reveal.className = 'screen-reveal revealed'; reveal.innerHTML = `${last.image ? `<img src="${esc(last.image)}" alt="" />` : ''}<span>Cançó ${esc(last.playlistNumber || last.number)}</span><b>${esc(last.title)}</b><strong>${esc(last.artist)}</strong>`; } else { reveal.className = 'screen-reveal'; reveal.innerHTML = '<span>Cançó en joc</span><b>Endevina-la!</b>'; } };
  render(await api(`/api/games/${id}?view=screen`));
  pollTimer = setInterval(async () => { try { render(await api(`/api/games/${id}?view=screen`)); } catch {} }, 1200);
}

async function mobileView(id) {
  const game = await api(`/api/games/${id}?view=player`); state.game = game;
  const savedPlayer = sessionStorage.getItem(`bingo-player-${id}`);
  if (savedPlayer && game.players.some(p => p.id === savedPlayer)) {
    try { const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:savedPlayer, joinToken:sessionStorage.getItem(`bingo-token-${id}`)})}); sessionStorage.setItem(`bingo-token-${id}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game; renderCard(id); return; } catch { sessionStorage.removeItem(`bingo-player-${id}`); sessionStorage.removeItem(`bingo-token-${id}`); }
  }
  app.innerHTML = `<main class="mobile-page">${brand()}<a class="back" href="/">← Crear una partida</a><div class="eyebrow" style="margin-top:38px">Partida ${id}</div><h1 class="mobile-title">Tria el teu<br><span>nom de jugador.</span></h1><p style="color:var(--muted);line-height:1.5">El teu cartró apareixerà aquí quan t’hagis unit a la sala.</p><div class="choice-list">${game.players.map(p=>`<button class="choice" data-player="${p.id}" ${p.connected?'disabled':''}><span>${esc(p.name)}</span><small>${p.connected?'Ja està jugant':'Disponible'}</small></button>`).join('')}</div><div id="mobile-error"></div></main>`;
  document.querySelectorAll('.choice:not([disabled])').forEach(button => button.addEventListener('click', async () => { try { const joined = await api(`/api/games/${id}/join`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:button.dataset.player})}); sessionStorage.setItem(`bingo-player-${id}`, button.dataset.player); sessionStorage.setItem(`bingo-token-${id}`, joined.joinToken); state.player = joined.player; state.card = joined.card; state.game = joined.game; renderCard(id); } catch (error) { document.querySelector('#mobile-error').innerHTML = `<div class="notice">${esc(error.message)}</div>`; } }));
}

function renderCard(id) {
  const cardFields = state.game.cardFields || ['number', 'title', 'artist'];
  const renderCell = c => {
    if (c.empty) return '<div class="cell empty" aria-hidden="true"></div>';
    const content = [
      cardFields.includes('number') ? `<span class="cell-number">${esc(c.number)}</span>` : '',
      cardFields.includes('title') ? `<span class="song-title">${esc(c.title)}</span>` : '',
      cardFields.includes('artist') ? `<span class="song-artist">${esc(c.artist)}</span>` : ''
    ].join('');
    return `<button class="cell ${c.marked ? 'marked' : ''}" data-cell="${c.id}">${content}</button>`;
  };
  app.innerHTML = `<main class="mobile-page card-page"><section class="card-sheet"><header class="card-header"><div class="card-series">BINGO MUSICAL</div><h1>BINGO MUSICAL - CARTRÓ ${esc(state.player.name)}</h1><div class="card-rule"></div></header><div class="card-meta"><span>PARTIDA ${esc(id)}</span><span>3 FILES · 15 TEMES</span></div><div class="bingo-grid" id="bingo-grid">${state.card.cells.map(renderCell).join('')}</div><footer class="card-footer">LÍNIA · BINGO · MARCA LES CANÇONS QUE SONIN</footer></section><div class="notice" style="margin-top:20px">Marca manualment les cançons que reconeguis. El cartró és teu i només tu el pots tocar.</div></main>`;
  document.querySelectorAll('.cell[data-cell]').forEach(button => button.addEventListener('click', () => { button.classList.toggle('marked'); }));
  const joinToken = sessionStorage.getItem(`bingo-token-${id}`);
  pollTimer = setInterval(async () => { try { await api(`/api/games/${id}/heartbeat`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({playerId:state.player.id, joinToken})}); } catch {} }, 10000);
}

(async function start() { try { if (pollTimer) clearInterval(pollTimer); await restoreOAuthSession(); if (room) await mobileView(room); else if (params.get('screen')) await screenView(params.get('screen')); else if (params.get('admin') || params.get('host')) await hostView(params.get('admin') || params.get('host')); else await home(); } catch (error) { app.innerHTML = `<main><div class="panel"><h2>No s’ha pogut obrir la partida</h2><p class="sub">${esc(error.message)}</p><a class="button primary" href="/" style="display:inline-block;text-decoration:none">Tornar a l’inici</a></div></main>`; } })();
