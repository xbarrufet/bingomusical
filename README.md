# Bingo Musical

Un bingo musical per a festes: una persona organitza, la música sona des de Spotify
i tothom juga amb el seu mòbil.

**Una festa. Una playlist. Un guanyador.**

## Què fa

L'aplicació té tres rols, tots dins del mateix domini:

| Rol | Pantalla | Què fa |
|---|---|---|
| **Organitzador** | `/admin` (PC) o `/admin/mobile` (mòbil) | Connecta el seu Spotify, crea la partida i va extraient cançons (en mode Supabase, inicia sessió abans). |
| **Pantalla TV** | `/?screen=<codi>` | Es projecta a la sala: codi de sala, QR per entrar, cançó que sona i, opcionalment, la lletra. |
| **Smart TV** | `/smarttv` | Una TV amb navegador la vincula amb un codi i permet pausar, reprendre, revelar i passar de cançó amb el comandament. |
| **Jugadors** | `/player` | Entren amb nom i codi de sala, reben un cartró i el marquen a mesura que sonen les cançons. |

### Com es juga

1. L'organitzador connecta el seu compte de Spotify (en mode Supabase, abans inicia sessió amb Google o correu i contrasenya).
2. Prem **Nova Partida** i tria el joc, la mida del cartró i una playlist de Spotify.
3. Es crea una sala amb un **codi**. Els jugadors hi entren escrivint el codi, escanejant el QR de la pantalla TV, o prement «Escaneja QR» dins de l'app de jugador.
4. Cada jugador rep un cartró aleatori fet amb cançons de la playlist.
5. L'organitzador extreu cançons: sona la música al seu dispositiu de Spotify i els jugadors marquen el cartró.
6. Qui completa el cartró ho canta i l'organitzador decideix qui guanya: l'aplicació no valida guanyadors.

Es pot entrar a una partida ja començada: un nom nou rep un cartró i un nom que ja hi era recupera el seu.

### Joc «Descobriment» (cartrons físics)

Per a quan el grup ja té cartrons físics (de bingo o Hitster) i només cal anar descobrint les cançons. Al wizard tria **Descobriment** i una playlist:

- No hi ha sala, jugadors ni cartrons: la partida comença directament al control de l'organitzador (cançó següent, pausa, revela, lletra, finalitzar).
- Al pas de playlist, **Mostrar playlist** fa que la TV mostri un QR cap a `/player?room=<codi>`, una pàgina de només lectura amb `número - títol - intèrpret` ordenat per número. Amb **Mostrar només cançons ja descobertes** només hi surten les revelades; sense aquesta opció hi surt tota la playlist, com a pistes.
- La llista pública es serveix a `GET /api/games/:id/songs` i només existeix per a partides de Descobriment amb la playlist visible.

## Dos modes de funcionament

L'aplicació és la mateixa; el mode es tria amb `BINGO_MODE` (vegeu `.env.example`).

| | **Mode local** (`BINGO_MODE=local`) | **Mode Supabase** (`BINGO_MODE=supabase`) |
|---|---|---|
| Pensat per a | Allotjar-la tu mateix (casa, servidor propi) | Servei amb diversos organitzadors |
| Login | Usuari i contrasenya propis (alta oberta, es pot tancar amb `BINGO_ALLOW_SIGNUP=0`) | Google o correu (Supabase Auth) |
| Spotify | Cada usuari desa les seves credencials des de la interfície, xifrades | Cada organitzador desa les seves credencials, xifrades |
| Dades | **SQLite local** (`data/bingo.sqlite`): usuaris, sessions, credencials, partides en curs, cache de lletres i TV vinculades sobreviuen a un reinici; no hi ha historial de partides acabades | Persistents a Supabase, amb recuperació de partides |
| Desplegament | Node o Docker, procés de llarga durada | Local o Vercel |
| Requereix | Node 22.13+ i un compte de Spotify Premium | A més, un projecte de Supabase |

Si `BINGO_MODE` no està definit: mode Supabase quan hi ha `SUPABASE_URL`, mode local en cas contrari. `simple` s'accepta temporalment com a àlies de `local`.

## Mode local (self-hosting)

### Preparació pas a pas

Segueix aquests passos per ordre la primera vegada. Al final tindràs l'aplicació funcionant, un usuari creat, Spotify connectat i el catàleg de Hitster BSO carregat.

#### Pas 1. Instal·la les dependències

Cal **Node.js 22.13 o superior** (`node -v`) i un compte de **Spotify Premium**.

```bash
npm ci --omit=optional   # el mode local no necessita Supabase
```

#### Pas 2. Configura l'entorn (`.env` o `config.env`)

L'aplicació llegeix `.env` o, si no existeix, `config.env` a l'arrel del projecte (tots dos estan ignorats per git; no els pugis mai al repositori). No sobreescriu variables que ja estiguin definides a l'entorn.

```bash
cp .env.example .env
```

Per al mode local, el fitxer mínim és:

```bash
BINGO_MODE=local          # força el mode local (si no hi ha SUPABASE_URL, ja és el valor per defecte)
PORT=3000                 # opcional; per defecte 3000
BINGO_ALLOW_SIGNUP=1      # alta d'usuaris oberta; posa 0 per tancar-la un cop creats els usuaris
```

| Variable | Per a què serveix |
|---|---|
| `BINGO_MODE` | `local` o `supabase`. Si està buida i no hi ha `SUPABASE_URL`, es fa servir el mode local. |
| `PORT` | Port del servidor (per defecte `3000`). Si no és `3000`, defineix també `SPOTIFY_REDIRECT_URI`. |
| `BINGO_ALLOW_SIGNUP` | `1` (per defecte) permet crear usuaris des de la pantalla de login; `0` ho tanca. |
| `BINGO_SQLITE_PATH` | Ruta de la base SQLite (per defecte `data/bingo.sqlite`). |
| `SPOTIFY_REDIRECT_URI` | Només si el servidor no és `http://127.0.0.1:<PORT>`. Ha de coincidir amb la de l'app de Spotify. |
| `SPOTIFY_TOKEN_ENCRYPTION_KEY`, `SPOTIFY_STATE_SECRET` | Opcionals en mode local: si falten, es generen i es desen a `data/secrets.json`. Per definir-les tu: `openssl rand -base64 32`. |
| `BINGO_MIN_PLAYLIST_SONGS`, `BINGO_MAX_PLAYLIST_SONGS`, `BINGO_NUM_COLUMS`, `BINGO_NUM_ROWS` | Regles del bingo (valors per defecte a `.env.example`). |

Les credencials de Spotify (**Client ID** i **Client Secret**) **no van al fitxer d'entorn**: s'introdueixen per usuari a la interfície (pas 5). Les variables `SUPABASE_*` no s'han de definir en mode local: si hi són, l'aplicació arrenca en mode Supabase tret que fixis `BINGO_MODE=local`.

#### Pas 3. Arrenca l'aplicació

```bash
npm start
```

Obre `http://127.0.0.1:3000/admin` (fes servir `127.0.0.1`, no `localhost`, perquè coincideixi amb la Redirect URI de Spotify). A la primera arrencada es crea `data/bingo.sqlite` (i `data/secrets.json` si no has definit les claus).

#### Pas 4. Crea els usuaris

1. A `/admin` prem **Login** i després **Sign up**. Indica el nom d'usuari i una contrasenya d'almenys 8 caràcters.
2. Repeteix-ho per a cada organitzador. Cada usuari té les seves pròpies credencials de Spotify i les seves partides.
3. Quan tinguis tots els usuaris, tanca l'alta: posa `BINGO_ALLOW_SIGNUP=0` a l'entorn i reinicia el servidor. Els usuaris existents continuen entrant amb normalitat.

Les contrasenyes es desen amb `scrypt`, les sessions duren 30 dies i no hi ha recuperació de contrasenya (si cal, afegeix un usuari nou o esborra'l de la base SQLite).

#### Pas 5. Crea l'aplicació de Spotify i connecta-la

1. Entra a [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) i prem **Create app**. Posa-hi un nom qualsevol.
2. A **Redirect URI** posa `http://127.0.0.1:3000/api/spotify/callback`. Ha de coincidir **exactament** amb la que mostra l'aplicació al pas «Spotify»: Spotify només accepta `http://` per a `127.0.0.1`, per a qualsevol altre domini cal `https://`. Si el port no és el 3000, defineix `SPOTIFY_REDIRECT_URI`.
3. Marca l'API **Web API** i desa. A **Settings** de l'app copia el **Client ID** i el **Client Secret** (*View client secret*).
4. Si l'app és en mode desenvolupament, a **User Management** afegeix el correu del teu compte de Spotify (si no, Spotify respon 403 en reproduir).
5. A Bingo Musical, amb la sessió iniciada, enganxa el Client ID i el Client Secret al pas «Spotify» de la pantalla principal i prem **Desa les credencials**. Es validen amb Spotify abans de desar-se.
6. Prem **Connecta Spotify** i accepta els permisos.

Les credencials i el refresh token es desen **xifrats** (AES-256-GCM) a SQLite i associats al teu usuari: només cal connectar una vegada, també després d'un reinici.

> **Connecta Spotify des de la mateixa màquina** on has registrat la Redirect URI (el navegador és qui fa la redirecció). Un cop connectat, pots fer servir l'aplicació des de qualsevol dispositiu.

#### Pas 6. Carrega el catàleg de Hitster BSO (JSON)

El joc **Hitster BSO** no fa servir una playlist: utilitza totes les entrades actives del catàleg de bandes sonores, que cal carregar abans de crear la primera partida d'aquest tipus.

1. Inicia sessió a `/admin` des del PC i prem la roda ⚙ de la barra superior, o obre directament `http://127.0.0.1:3000/settings`.
2. Enganxa el JSON a l'àrea de text i prem **Importar JSON**. Accepta un objecte o un array no buit, ja sigui amb el format dels JSON de pel·lícules/sèries (`spotify_id`, `pista`, `titulo`, `anio`, `director`, `reparto`, `tmdb_tipo`...) o amb el format normalitzat:

   ```json
   [{ "media_type": "movie", "spotify_id": "<id de la pista a Spotify>", "track_title": "<títol de la pista>", "title": "<pel·lícula o sèrie>" }]
   ```

   Camps obligatoris: `media_type` (`movie` o `series`), `spotify_id`, `track_title` i `title`. Els JSON de pel·lícules (`titulo_es`/`titulo_en`) i de sèries (`serie`) ja generats es poden enganxar tal qual; a `tools/catalog-prep/hister/game_series.json` hi ha un exemple de sèries.
3. La importació és **atòmica**: si una entrada és invàlida o el `spotify_id` ja existeix, no s'importa res i es mostra l'error. Corregeix el JSON i torna-ho a provar.
4. A la llista de la dreta pots cercar, filtrar per tipus i activar o desactivar entrades (no s'esborren).
5. El catàleg de Hits (Hitster Custom) es manté a `/settings/music`: s'hi importa i exporta un array JSON de cançons (`spotify_id`, `cancion`, `nombre`, `tipo`, `anio_publicacion`). `tools/catalog-prep/flatten_hitster_blocks.py` converteix els JSON antics per blocs.

> **Important (mode local):** els catàlegs de Hitster es guarden **en memòria**, no a SQLite. Es perden en reiniciar el servidor i cal tornar a importar els JSON cada vegada que arrenquis. Guarda els JSON a mà per enganxar-los de nou.

#### Pas 7. Comprova-ho i juga

1. **Obre Spotify en un dispositiu** (mòbil, PC o altaveu) i deixa'l actiu: la música sona allà, no a l'aplicació.
2. A `/admin` prem **Nova Partida**, tria el joc (Bingo, Descobriment, Hitster BSO...), el cartró i, si cal, la playlist.
3. Els jugadors entren des de `http://<ip-del-pc>:3000/player` amb el codi de sala (vegeu «Executar-la des del mòbil»).

### Amb Docker

```bash
docker build -t bingo-musical .
docker run -d --name bingo -p 3000:3000 --env-file .env -v bingo-data:/data bingo-musical
```

El volum `/data` conserva la base SQLite (usuaris, credencials, partides, lletres, TV vinculades) i el fitxer `secrets.json` amb les claus de xifratge.

### Claus, seguretat i limitacions del mode local

- **Claus de xifratge.** `SPOTIFY_TOKEN_ENCRYPTION_KEY` i `SPOTIFY_STATE_SECRET` es llegeixen de l'entorn; si falten, es generen una vegada i es desen a `secrets.json` al costat de la base SQLite (permís `0600`). **Fes còpia de tot `data/`**: si perds aquest fitxer, hauràs de tornar a introduir les credencials de Spotify.
- **Alta oberta.** Per defecte qualsevol persona que arribi al servidor pot crear un usuari. Si l'exposes fora de la teva xarxa, defineix `BINGO_ALLOW_SIGNUP=0` després de crear els usuaris necessaris.
- Les contrasenyes es desen amb `scrypt` i les sessions duren 30 dies; hi ha un límit de 5 intents de login fallits cada 15 minuts. No hi ha recuperació de contrasenya.
- **Les dades es desen en un fitxer SQLite** (`data/bingo.sqlite`, o `BINGO_SQLITE_PATH`). En arrencar s'esborren les partides acabades i les inactives des de fa 7 dies (no hi ha historial); els usuaris es conserven. Amb Docker, munta el volum `/data`. El mode local no és per a Vercel (no té disc persistent): allà usa el mode Supabase.
- Per al mòbil i les PWA cal HTTPS: posa-hi un proxy invers (Caddy, nginx) o un túnel.

### Migració des del mode simple

El mode simple ja no existeix com a organitzador únic. Crea un usuari i introdueix les credencials de Spotify a la interfície; `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `SPOTIFY_REFRESH_TOKEN` i `spotify-token.json` ja no es llegeixen (pots esborrar-los). Les partides creades abans no tenen propietari i s'esborraran amb la neteja habitual.

## Requisits (mode Supabase)

- **Node.js 18 o superior** (`node -v`).
- Un projecte de **Supabase** (gratuït). Fa servir l'autenticació i la base de dades; sense ell no es pot iniciar sessió com a organitzador.
- Un compte de **Spotify Premium** per a cada organitzador, amb una aplicació creada a [Spotify for Developers](https://developer.spotify.com/dashboard) (la crea cada organitzador, vegeu més avall).
- Per al mòbil i les PWA: un lloc amb **HTTPS**. El pla escollit és [Vercel](https://vercel.com) (gratuït).

## 1. Mode Supabase: configuració inicial (una sola vegada)

### 1.1 Supabase

1. Crea un projecte a [supabase.com](https://supabase.com).
2. A **Project Settings → API**, copia la URL del projecte, la clau *publishable* i la clau *secret*.
3. A **SQL Editor**, executa les migracions de `supabase/migrations/` **per ordre de nom de fitxer**:

   ```text
   202612270001_initial.sql
   202612270002_phase4_data_model.sql
   202612270003_phase5_persistent_games.sql
   202612270003_spotify_credentials.sql
   202612270004_phase8_presence.sql
   202612270005_game_type_config.sql
   202612270006_song_lyrics.sql
   202612280001_tv_sessions.sql
   202612280002_karaoke_requests.sql
   ```

4. A **Authentication → Providers**, activa **Email**. Si **Confirm email** està activat, «Sign up» crea el compte però cal confirmar el correu abans d'iniciar sessió.
5. *(Opcional)* **Google**: a Google Cloud crea un OAuth Client ID de tipus *Web* i afegeix com a *Authorized redirect URI* `https://<project-ref>.supabase.co/auth/v1/callback`. Després, a Supabase, a **Authentication → Providers → Google**, activa'l i enganxa-hi el Client ID i el Client Secret de Google.
6. A **Authentication → URL Configuration**, posa el *Site URL* de producció i afegeix com a Redirect URLs les adreces des d'on s'entrarà: `http://localhost:3000/`, i quan despleguis, `https://<projecte>.vercel.app/` i `https://<projecte>.vercel.app/admin/mobile`.

### 1.2 Fitxer `config.env`

Copia `config.example copy.env` a `config.env` (o a `.env`) a l'arrel del projecte i omple'l:

```bash
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...          # només backend, mai al navegador

# Claus pròpies, obligatòries. Genera cada una amb:  openssl rand -base64 32
SPOTIFY_TOKEN_ENCRYPTION_KEY=...           # ESTABLE: si la perds, cal tornar a introduir les credencials de Spotify
SPOTIFY_STATE_SECRET=...                   # es pot canviar sense perdre dades

SPOTIFY_REDIRECT_URI=http://127.0.0.1:3000/api/spotify/callback
```

`config.env` està ignorat per git: no el pugis mai al repositori. Pots comprovar la configuració amb:

```bash
npm run deploy:check      # valida variables i fitxers, sense mostrar cap secret
npm run test:supabase     # comprova que les taules existeixen i que la clau pública no llegeix credencials
```

### 1.3 Spotify (cada organitzador, des de l'aplicació)

Les credencials de Spotify **no van a l'`config.env`**: cada organitzador introdueix les seves a l'aplicació i es guarden xifrades a Supabase.

1. Entra a [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) i prem **Create app**.
2. Posa-hi un nom qualsevol i, a **Redirect URI**, la mateixa que mostra l'aplicació al pas «Spotify» (en local: `http://127.0.0.1:3000/api/spotify/callback`; a Vercel: `https://<projecte>.vercel.app/api/spotify/callback`). Ha de coincidir exactament.
3. A l'app de Spotify, copia el **Client ID** i el **Client Secret** (*View client secret*).
4. A Bingo Musical, inicia sessió i, al pas «Spotify», enganxa-les i prem **Desa les credencials**. Es validen amb Spotify abans de desar-se.
5. Prem **Connecta Spotify** i accepta els permisos.

Si l'app de Spotify és en mode desenvolupament, només hi poden entrar els usuaris que afegeixis a **User Management** al Dashboard. Detalls tècnics: [docs/tecnic.md](docs/tecnic.md#4-spotify).

## 2. Executar-la des del PC

```bash
npm install     # només la primera vegada
npm start
```

L'aplicació queda disponible a `http://localhost:3000`:

| URL | Ús |
|---|---|
| `http://localhost:3000/admin` (o `/`) | Organitzador des del PC. En crear la partida s'obre la pantalla TV en una finestra pròpia, per projectar-la. |
| `http://localhost:3000/player` | Jugador (per provar des del mateix PC). |
| `http://localhost:3000/?screen=<codi>` | Pantalla TV d'una partida (només lectura, pensada per a un PC o un mirall de pantalla). |
| `http://localhost:3000/smarttv` | Pantalla per a una Smart TV, amb controls pel comandament (vegeu més avall). |

Per organitzar una partida:

1. Obre `http://localhost:3000/admin`, connecta Spotify (en mode Supabase, inicia sessió abans; apartat 1.3).
2. **Obre Spotify en algun dispositiu** (mòbil, PC o altaveu) i deixa'l actiu: la música sona allà, no a l'aplicació.
3. Prem **Nova Partida**, tria el joc, el cartró i la playlist, i prem **Inici Partida** quan els jugadors hagin entrat.
4. Arrossega la finestra de la pantalla TV al projector o a la televisió.

### Controlar la partida des d'una Smart TV

Si la TV té navegador, no cal portar-hi la finestra des del PC: pots vincular-la a la partida i controlar-la amb el comandament.

1. A la TV, obre l'adreça de l'aplicació seguida de `/smarttv` (ha de ser accessible des de la TV; en una xarxa local, l'IP del PC, p. ex. `http://192.168.1.20:3000/smarttv`). Surt un **codi de 6 caràcters**. No cal iniciar cap sessió a la TV.
2. Al panell de la partida (a `/admin` o `/admin/mobile`) prem **Vincular TV**, escriu el codi i prem **Vincula**. El codi caduca als 10 minuts si no es fa servir.
3. La TV passa a mostrar la partida (cançó, QR i lletra) i, en prémer qualsevol tecla del comandament, una barra amb **Pausa/Reprèn**, **Revela** i **Nova cançó**. Es mou amb les fletxes esquerra i dreta i s'activa amb OK; s'amaga sola als 7 segons.

La vinculació dona a la TV un permís limitat: només pot pausar, reprendre, revelar, passar de cançó i ajustar la sincronització de la lletra, i només sobre aquesta partida. No pot tancar-la, canviar-ne la playlist ni tocar Spotify o el compte de l'organitzador; la música continua sonant al dispositiu de Spotify de l'organitzador. La vinculació es manté si la TV es reinicia i es revoca en tancar la partida, moment en què la TV torna a mostrar un codi nou. A les partides de Descobriment funciona igual.

En mode Supabase cal aplicar la migració `supabase/migrations/202612280001_tv_sessions.sql` (taula `tv_sessions`).

## 3. Executar-la des del mòbil

Hi ha dues maneres, segons què vulguis fer. **Per instal·lar les PWA i usar tot, cal HTTPS (opció B).**

### Opció A — Mateixa xarxa Wi-Fi (només per provar)

El servidor escolta a totes les interfícies (`0.0.0.0`). Amb `npm start` al PC, des del mòbil connectat a la mateixa Wi-Fi obre `http://<ip-del-pc>:3000/player` (la IP la dona `GET /api/network`, o `ipconfig`/`ifconfig`).

Limitacions de `http://` fora de `localhost`:

- **No es pot instal·lar** com a PWA (els navegadors ho exigeixen sobre HTTPS).
- **El botó «Escaneja QR» no funciona**: la càmera només va amb HTTPS. El jugador ha d'escriure el codi o escanejar el QR amb la càmera nativa del mòbil.
- **No es pot connectar Spotify des del mòbil**: Spotify només accepta redirect URIs `http://` de loopback (`127.0.0.1`), no una IP de la xarxa.

Serveix perquè els jugadors entrin a una partida organitzada des del PC.

### Opció B — Vercel (HTTPS, recomanada)

1. Puja el repositori a GitHub i **importa'l a Vercel**.
2. A **Settings → Environment Variables** (Preview i Production) afegeix:

   ```text
   SUPABASE_URL
   SUPABASE_PUBLISHABLE_KEY
   SUPABASE_SECRET_KEY
   SPOTIFY_TOKEN_ENCRYPTION_KEY
   SPOTIFY_STATE_SECRET
   SPOTIFY_REDIRECT_URI        # https://<projecte>.vercel.app/api/spotify/callback
   ```

3. Comprova que les migracions de Supabase estan aplicades i fes el deploy.
4. Verifica `https://<projecte>.vercel.app/api/health`.
5. Afegeix `https://<projecte>.vercel.app/` i `https://<projecte>.vercel.app/admin/mobile` a les Redirect URLs de Supabase (apartat 1.1) i la Redirect URI de Spotify (apartat 1.3).

Un cop desplegada, les URLs són:

| URL | Per a qui | Instal·lable |
|---|---|---|
| `https://<projecte>.vercel.app/admin` | Organitzador des del PC | No |
| `https://<projecte>.vercel.app/admin/mobile` | Organitzador només amb mòbil | **Sí (PWA Admin)** |
| `https://<projecte>.vercel.app/player` | Jugadors | **Sí (PWA Player)** |

Des de `/admin/mobile` no hi ha pantalla TV ni QR: es mostra el codi de sala en gran perquè els jugadors l'escriguin. Si un desplegament falla, torna al *deployment* anterior des de Vercel (vegeu [docs/tecnic.md](docs/tecnic.md#12-desplegament-i-rollback)).

## 4. Les PWA

Una PWA és una pàgina web que s'instal·la a la pantalla d'inici i s'obre a pantalla completa, com una app. Aquí n'hi ha **dues, independents**, dins del mateix domini:

| | PWA Player | PWA Admin Mòbil |
|---|---|---|
| Ruta (`start_url` i `scope`) | `/player` | `/admin/mobile` |
| Nom | Bingo Musical Player | Bingo Musical Admin Mòbil |
| Manifest | `public/player.webmanifest` | `public/admin.webmanifest` |
| Service worker | `public/player-sw.js` | `public/admin-sw.js` |
| Icones | `public/icons/player-*.png` | `public/icons/admin-*.png` |

`/admin` (PC) **no** és una PWA.

### Instal·lar-les

Obre la URL **sobre HTTPS** (opció B de l'apartat 3):

- **Android (Chrome):** menú ⋮ → **Instal·la l'aplicació** o **Afegeix a la pantalla d'inici**.
- **iPhone/iPad (Safari):** botó Compartir → **Afegeix a la pantalla d'inici**.

S'instal·la amb la icona i el nom de cada PWA. Per desinstal·lar-la, esborra la icona com qualsevol altra app.

### Com estan construïdes

Cada PWA té tres peces:

1. **Manifest** (`*.webmanifest`): nom, colors (`#08090b`), `display: standalone`, `start_url`, `scope` i icones de 192 px, 512 px i una *maskable* de 512 px.
2. **Service worker** (`*-sw.js`): guarda en caché l'esquelet de l'app (`index.html`, `app.js`, `styles.css`, imatges, icones) i el serveix si no hi ha xarxa. Mai guarda cap petició a `/api/*`: l'estat de la partida sempre és el del servidor. Per a les pàgines i els fitxers usa **xarxa primer, caché de reserva**.
3. **Registre**: la funció `setupPwa()` de `public/js/core/pwa.js` decideix segons la ruta. Només a `/player` i `/admin/mobile` afegeix l'enllaç al manifest, la icona d'iOS (`apple-touch-icon`, 180 px) i registra el service worker amb el seu `scope`. A `/admin` treu el manifest i desregistra qualsevol service worker anterior.

A més, `vercel.json` fa que qualsevol ruta que no sigui `/api/*` serveixi `index.html`, de manera que `/player` i `/admin/mobile` funcionen en obrir-les directament.

### Actualitzar una PWA

Com que el service worker va amb xarxa primer, els canvis es veuen en tornar a obrir l'app amb connexió. Si canvies la llista d'arxius en caché o vols forçar una neteja, **incrementa el nom de la caché** a `public/player-sw.js` (`bingo-player-shell-vN`) o `public/admin-sw.js` (`bingo-admin-shell-vN`): en activar-se, esborra les versions antigues.

### Crear-ne una de nova

1. Crea `public/<nom>.webmanifest` copiant un dels existents i canviant `name`, `short_name`, `start_url`, `scope` i les icones.
2. Afegeix les icones a `public/icons/` (`<nom>-180.png`, `-192.png`, `-512.png` i `-maskable-512.png`).
3. Crea `public/<nom>-sw.js` a partir d'un dels existents, amb un nom de caché propi.
4. A `setupPwa()` (`public/app.js`), afegeix la ruta a la condició `installable` i fes que triï el manifest, la icona i el service worker nous, amb el `scope` de la ruta.
5. Prova-ho sobre HTTPS i comprova a DevTools → **Application → Manifest** que no hi ha avisos.

## 5. Proves

```bash
npm test                         # tots els tests, en els dos modes (local i Supabase simulat)
npm run test:local               # només el mode local
npm run test:supabase-mode       # només el mode Supabase (sense base de dades real)
npm run test:persistence         # integració: necessita un Supabase REAL (config.env); escriu a la base de dades

# Els tests es descobreixen sols: qualsevol scripts/<nom>-test.js entra a `npm test`.
# Si només té sentit en un mode, la seva primera línia és `require('./helpers/only-mode')('local' | 'supabase')`.

# Tests individuals (p. ex. npm run test:discovery per al joc Descobriment):
npm run test:mode                # selecció de BINGO_MODE
npm run test:local-mode          # usuaris, sessions i claus en procés real
npm run test:local-accounts      # registre, login, propietat de partides i credencials per usuari
npm run test:smoke               # partida completa (SQLite en memòria)
npm run test:wizard              # configuració del cartró
npm run test:lyrics              # lletres (LRCLIB simulat)
npm run test:lrclib-client       # límits de LRCLIB: ritme, 429, prioritats
npm run test:lyrics-limits       # 429 sense cache i precàrrega amb pausa
npm run test:lyrics-prefetch     # bucle de precàrrega del wizard
npm run test:persistence         # reconstrucció de partides
npm run test:auth                # rutes protegides sense sessió
npm run test:tv-sessions          # sessions i codis de vinculació de la Smart TV
npm run test:smarttv              # vinculació, permisos del token i revocació de la Smart TV
npm run test:finished            # final de partida
npm run test:late-join           # entrada amb la partida començada
npm run test:spotify-secrets     # xifratge de secrets de Spotify
npm run test:spotify-credentials # credencials per organitzador (Supabase i Spotify simulats)
npm run test:spotify-playback    # reintents de dispositiu de Spotify
npm run test:vercel-health       # Function de salut
npm run test:supabase            # esquema de Supabase (necessita config.env)
```

## Problemes freqüents

| Símptoma | Causa probable |
|---|---|
| La home demana les credencials de Spotify (mode local) | Cada usuari les introdueix al pas «Spotify» de la pantalla principal; ja no es llegeixen de l'entorn. |
| «BINGO_MODE invàlid» en arrencar | El valor ha de ser `local` (o l'àlies `simple`) o `supabase`. |
| «Falta SPOTIFY_TOKEN_ENCRYPTION_KEY» (mode Supabase) o «SPOTIFY_STATE_SECRET» | Falta una de les dues claus a `config.env` o a Vercel. |
| «Torna-les a introduir» en connectar Spotify | Han canviat o s'ha perdut `SPOTIFY_TOKEN_ENCRYPTION_KEY`: cal tornar a enganxar les credencials. |
| Spotify diu *INVALID_CLIENT: Invalid redirect URI* | La Redirect URI de l'app de Spotify no coincideix exactament amb la que mostra l'aplicació. |
| Spotify respon 403 en reproduir | L'usuari no és a **User Management** de l'app en mode desenvolupament, o no és Premium. |
| «Obre Spotify en un dispositiu actiu» | No hi ha cap dispositiu de Spotify obert: obre'l i inicia una cançó. L'aplicació ja reintenta sola uns instants abans de mostrar-ho. |
| No apareix «Instal·la l'aplicació» | No s'està usant HTTPS, o s'ha obert `/admin` (que no és PWA). |
| El botó «Escaneja QR» avisa que no pot | La càmera només funciona amb HTTPS o `localhost`. |

## Documentació

- [docs/funcional.md](docs/funcional.md): què fa l'aplicació, rols, pantalles, regles del joc i límits.
- [docs/tecnic.md](docs/tecnic.md): arquitectura, model de dades, seguretat, fluxos i API.

## Qualitat de codi

```bash
npm run lint           # ESLint (només falla amb errors; la línia base de warnings és a docs/tecnic.md)
npm run format:check   # Prettier (server/, api/, scripts/); `npm run format` per aplicar-lo
npm run typecheck      # checkJs, manual (vegeu docs/tecnic.md)
git config blame.ignoreRevsFile .git-blame-ignore-revs   # opcional: que git blame ignori el commit de format
```

## Carpetes de suport

- `tools/catalog-prep/`: scripts Python i CSV font per generar el catàleg Hitster (vegeu `tools/catalog-prep/hister/PROCESO_MUSICBRAINZ.md`). No es desplega ni forma part de l'app.
- `scripts/fixtures/`: JSON de MusicBrainz que fan servir els tests `test:hitster-music` i `test:hitster-music-catalog`.
