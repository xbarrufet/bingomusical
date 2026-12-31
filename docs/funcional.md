# Bingo Musical — Document funcional

Què és l'aplicació, qui l'utilitza i com es comporta, sense entrar en la implementació
(per a això, vegeu [tecnic.md](tecnic.md)). Per instal·lar-la i executar-la, vegeu el [README](../README.md).

## 1. Visió general

Bingo Musical és un bingo per a festes en què **les caselles del cartró són cançons**.
Una persona organitza la partida, la música sona des del seu Spotify i cada jugador
marca el seu cartró al mòbil a mesura que van sonant les cançons.

A més del Bingo, l'aplicació inclou el **Joc de descobrir**, tres variants de **Hitster** (BSO, Musical i Custom) i una sala de **Karaoke** (vegeu els apartats 5, 8, 9 i 11).

Pensat per a ús familiar i d'amics: sales petites (fins a **40 jugadors**), sense instal·lar
res (funciona des del navegador) i amb cost inicial zero.

## 2. Rols i pantalles

| Rol | Entrada | Què fa |
|---|---|---|
| **Organitzador (PC)** | `/admin` | Crea i controla la partida. Per projectar la **pantalla TV** té «Llençar SmartTV» (pestanya `/smarttv` vinculada sola) i «Vincular TV» (codi). |
| **Organitzador (mòbil)** | `/admin/mobile` | Crea i controla la partida només amb el mòbil. No té pantalla TV ni QR: mostra el codi de sala en gran. Instal·lable com a app (PWA). |
| **Pantalla TV** | `/?screen=<codi>` | Pantalla pública per projectar: codi de sala, QR per entrar, cançó que sona i, si s'activa, la lletra. |
| **Smart TV** | `/smarttv` | Pantalla per a una televisió amb navegador: mostra un codi de vinculació que l'organitzador escriu al seu panell; un cop vinculada, mostra la partida i, amb el comandament, en pot controlar la reproducció (vegeu l'apartat 12). |
| **Ajustos (PC)** | `/settings`, `/settings/music` | Manteniment dels catàlegs de Hitster BSO i de Hits (consulta, importació i exportació de JSON, activar i desactivar entrades). Requereix sessió d'organitzador. |
| **Jugador** | `/player` | Entra amb el nom i el codi de sala o escaneja el QR de la pantalla TV, rep un cartró i el marca. Instal·lable com a app (PWA). |

Cada rol només veu el que li correspon:

| Informació | Organitzador | Pantalla TV | Jugador |
|---|---|---|---|
| Cançons extretes, amb títol i artista | Totes | Només les **revelades** | Només el **número** |
| Llista de jugadors i qui és connectat | Sí | Sí | No |
| Cartró propi | — | — | Sí |
| Controls (extreure, pausar, revelar, finalitzar) | Sí | No | No |

## 3. Comptes i accés

L'aplicació funciona en dos modes (`BINGO_MODE`). El **mode local** és per a un servidor propi: l'organitzador crea un usuari amb nom i contrasenya (alta oberta, tancable amb `BINGO_ALLOW_SIGNUP=0`), cada usuari té les seves partides i credencials de Spotify (xifrades) i tot es desa en un fitxer SQLite local (una partida en curs sobreviu a un reinici; no hi ha historial de partides acabades). El **mode Supabase** usa Supabase per a les dades i el login, amb les regles següents.

**Mode Supabase:**

- L'organitzador **ha d'iniciar sessió**: amb **Google** o amb **correu i contrasenya**. Els comptes nous amb correu poden requerir confirmar l'adreça.
- Els jugadors **no tenen compte**: només escriuen un nom.
- Cada partida pertany a l'organitzador que la crea; un altre organitzador no la pot controlar.
- Es pot tancar la sessió des del botó «Tanca sessió» de la barra superior.

## 4. Spotify

La música sona a **Spotify de l'organitzador**, no a l'aplicació.

En tots dos modes (local i Supabase) les credencials són **per organitzador**:

- Cada organitzador té la seva **pròpia aplicació de Spotify Developer** i en introdueix el *Client ID* i el *Client Secret* al pas «Spotify» de la pantalla principal. Es guarden xifrats i no es tornen a mostrar.
- Després connecta el seu compte de Spotify (permisos de lectura de playlists i de control de reproducció).
- Cal **Spotify Premium** i tenir **Spotify obert en algun dispositiu** (mòbil, PC o altaveu): és allà on sona la cançó.
- A la pantalla de control hi ha el selector **Dispositiu Spotify**: pots triar on sona la música (útil si tens Spotify obert en una pestanya del navegador i vols que soni al mòbil o a l'altaveu). Per defecte és «Automàtic» (el dispositiu actiu de Spotify). El botó **Actualitza** torna a llegir la llista, i els dispositius que Spotify no deixa controlar apareixen deshabilitats. Pots canviar-lo a mitja partida; la tria es conserva si recuperes la partida. Si el dispositiu triat deixa d'estar disponible, la música sona al dispositiu actiu i es mostra un avís.
- Si l'organitzador canvia el Client ID o esborra les credencials, la connexió es desfà i cal tornar a connectar.
- Si l'app de Spotify és en mode desenvolupament, només hi poden entrar els usuaris autoritzats al Dashboard de Spotify.

## 5. Preparar una partida

**Nova Partida** obre un assistent de tres passos:

1. **Joc i configuració.**
   - Joc: **Bingo**, **Descobriment**, **Hitster BSO** o **Hitster Custom** (el Karaoke té el seu propi botó, vegeu l'apartat 11).
   - Bingo: **files** (1–6), **columnes** (3–15) i **cançons per fila** (entre 1 i el nombre de columnes). Per defecte 3 files, 9 columnes i 5 cançons per fila (15 cançons per cartró).
   - Hitster (els dos): **dificultat** (Basic o Expert) i **segons de reproducció** de cada cançó (1–600; 25 per defecte).
   - **Lletres a la TV** (Bingo i Descobriment): activades o no (vegeu l'apartat 8).
2. **Música.** Depèn del joc:
   - **Bingo, Descobriment i Hitster Custom:** l'organitzador tria una de les seves playlists de Spotify, o en carrega una per URL, amb un camp de cerca. A Hitster Custom l'assistent avisa que cada cançó es verificarà amb MusicBrainz (servei gratuït) i que s'hi enviarà el correu de l'organitzador com a contacte tècnic.
   - **Hitster BSO:** no cal triar playlist; s'utilitzen totes les entrades actives del catàleg de pel·lícules i sèries.
   - Al **Bingo** només es mostren per defecte les playlists de **25 a 90 cançons**; les massa curtes per a la graella també apareixen desactivades amb el motiu, i el checkbox «Filtre 25–90» (activat per defecte) permet veure també les de fora de rang. Si una playlist del Bingo té més cançons que el màxim, el sistema en tria el màxim a l'atzar (i l'assistent ho avisa); si en té menys que el mínim, no es pot triar. Als altres jocs no hi ha límit.
3. **Inici del joc.** Es crea la sala, es mostra el **codi** (6 caràcters) i els jugadors connectats, i es pot iniciar. La configuració ja no es pot canviar un cop creada la sala; sí es pot canviar la playlist mentre la partida no ha començat. El **Descobriment** no té sala ni jugadors: només es van descobrint les cançons (per a cartrons físics de bingo o Hitster), i pot mostrar a la TV la llista de cançons.

El botó d'inici **només s'activa quan hi ha almenys un jugador connectat**, i mostra quants n'hi ha.

## 6. Entrar com a jugador

Tres maneres equivalents, que porten al mateix formulari amb el codi omplert:

1. Escriure el codi de sala a `/player` o 
2. Escanejar el **QR** de la pantalla TV amb la càmera del mòbil.
3. Prémer **«Escaneja QR»** dins de l'app de jugador i apuntar a la TV (només amb HTTPS).

Normes d'entrada:

- Cal triar un **nom** diferent dels altres jugadors de la sala (no distingeix majúscules).
- Es pot **entrar amb la partida ja començada**: un nom nou rep un cartró i hi apareixen ja marcades les cançons que han sonat.
- Si un jugador **torna a entrar amb el mateix nom**, recupera el seu cartró i les seves marques. El dispositiu anterior perd l'accés.
- Si la sala té 40 jugadors, no s'hi pot entrar. Si la partida està finalitzada, es mostra «Partida finalitzada».
- Un jugador es considera **connectat** mentre el seu mòbil ha donat senyal fa menys de 30 segons.

## 7. El cartró

- És una graella de files × columnes. Les cançons de la playlist es **numeren de l'1 a N** en l'ordre de la playlist i es reparteixen en **rangs consecutius per columna**, com al bingo de 90 boles: cada columna només conté cançons del seu rang, ordenades de dalt a baix.
- Cada fila té el nombre fixat de cançons; la resta de caselles són buides. El patró de caselles ocupades és aleatori, però sempre vàlid (cada columna activa té almenys una cançó).
- Cada casella mostra, segons la configuració, el **número**, el **títol** i l'**artista**.
- El jugador **marca i desmarca les caselles manualment** tocant-les.
- Cada jugador rep un cartró diferent, amb cançons aleatòries de la playlist.

## 8. Durant la partida

L'organitzador té a la pantalla de control:

| Acció | Efecte |
|---|---|
| **Extreure cançó** | Tria a l'atzar una cançó que encara no ha sortit i la fa sonar a Spotify. Surt com a **no revelada**. |
| **Revelar** | Mostra a la TV el títol, l'artista, l'any i la portada de l'última cançó. |
| **Pausar / Represa** | Atura o continua la música. |
| **Finalitzar partida** | Demana confirmació, atura la música i tanca la partida. |

Mentre una cançó no es revela, els jugadors i la TV només en veuen el **número**: cal reconèixer-la d'oïda.

**Lletres a la TV** (opcionals): si s'activen, la TV mostra la lletra de la cançó amb el vers actiu il·luminat. Hi ha dos modes: **després de revelar** (per defecte) o **sempre**. Les lletres vénen d'un servei públic (LRCLIB) i no n'hi ha per a totes les cançons. L'organitzador pot avançar o endarrerir la lletra en ±0,5 s si va desfasada. Es poden precarregar abans de començar: l'aplicació demana les lletres a poc a poc per respectar els límits de LRCLIB (una playlist llarga pot trigar uns minuts) i, si LRCLIB demana esperar, el comptador ho indica i continua sol. La lletra de la cançó que sona sempre té prioritat.

**Guanyadors:** l'aplicació **no detecta ni valida** cap línia ni bingo. Els jugadors marquen el seu cartró i és l'organitzador qui decideix qui guanya, com en un bingo tradicional. Passa el mateix a Hitster (apartat 9).

## 9. Hitster

Tres jocs amb la mateixa mecànica, que només canvien d'on surten les cançons i les preguntes:

| Joc | Cançons | Preguntes |
|---|---|---|
| **Hitster BSO** | Catàleg de bandes sonores de pel·lícules i sèries | Sèrie o pel·lícula, any, títol, director, actor... |
| **Hitster Custom** | Qualsevol playlist de Spotify, verificada cançó a cançó amb MusicBrainz | Artista, any, dècada, títol... |

- **Taulell.** Cada jugador rep un taulell de **5×5** amb cinc caselles de cada color (verd, rosa, morat, groc i blau), repartides a l'atzar i diferents per a cada jugador.
- **Ronda.** L'organitzador prem «Nova pregunta»: el servidor tria una cançó que encara no ha sonat i un color, la fa sonar a Spotify (començant en un punt aleatori) i obre un temps per respondre (els segons configurats). Només hi pot haver una ronda activa. Si el catàleg s'esgota, no s'inicia cap ronda.
- **Preguntes per color.** Cada color porta un tipus de pregunta, que depèn del joc i de la dificultat (Basic o Expert). Als jocs musicals, a Basic: verd, persona sola o grup; rosa, abans o a partir del 2000; groc, any (±4); morat, dècada; blau, any (±2). A Expert: verd, títol exacte; rosa, any exacte; groc, artista; morat, dècada; blau, any (±3).
- **Respostes.** Cada jugador respon des del mòbil abans del límit. Algunes respostes tancades (sí/no, dècada, i l'any exacte a Expert) es corregeixen soles; les de text lliure (títol, director, actor...) i l'any a Basic queden **pendents**. En acabar la ronda, l'organitzador pot marcar cada resposta com a **correcta o incorrecta**.
- **Final de ronda.** La ronda acaba quan arriba el límit de temps o, abans, quan **tots els jugadors que hi eren en començar han respost**. Llavors la música es pausa i l'organitzador, la TV i els jugadors veuen la solució i qui ha encertat.
- **Colors encertats.** El sistema guarda, per a cada jugador, quins colors ha encertat (i, per tant, quants); l'organitzador pot ajustar aquest resum.
- **Marcar i guanyar.** El joc funciona **per confiança**: cada jugador marca i desmarca qualsevol casella del seu taulell quan vol, i el sistema no comprova el color, la resposta ni les línies, ni decideix el guanyador. Quan algú diu que ha guanyat, l'organitzador ho comprova a mà comparant el seu taulell amb els colors encertats, i finalitza la partida.
- **Hitster Custom.** Si MusicBrainz no troba una coincidència prou fiable (o només hi ha versions alternatives), la cançó s'omet i es passa a la següent. Com a any de publicació es fa servir el més antic disponible.

## 10. Estats d'una partida

```text
   lobby ──(inici)──> playing ──(finalitzar o tancar)──> finished
```

- **lobby**: sala oberta, els jugadors van entrant. Encara no hi ha cartrons de joc.
- **playing**: partida en marxa. Es poden extreure cançons i els jugadors marquen.
- **finished**: partida tancada. Ningú hi pot entrar ni marcar; jugadors i TV mostren «Partida finalitzada».

## 11. Recuperar una partida

Les partides **en joc** de l'organitzador apareixen a la pantalla d'inici, a «Partides obertes», amb el codi, la data, el nombre de jugadors i de cançons reproduïdes. Des d'allà es pot **recuperar** (per exemple, després de tancar la finestra o canviar de dispositiu) o **tancar**. Si una partida es tanca des d'un altre lloc, la pantalla de control ho detecta i torna a l'inici.

### Karaoke

El botó **Karaoke** de la pantalla d'inici, al costat de «Nova partida», no és un joc: crea una sala sense playlist ni cartrons; la pantalla es mostra amb «Llençar SmartTV» o «Vincular TV».

- **Demanar cançons.** Des de la consola d'administració o des de l'app de jugador (entrant amb el codi o el QR de la sala) hi ha un camp de cerca a Spotify. En triar un candidat es comprova que té lletra (amb o sense temps); si no en té, no s'afegeix. Les cançons entren al **final de la cua**, amb el nom de qui les demana.
- **Límits.** Cada jugador pot tenir **una** cançó a la cua, i la cua té com a màxim **5** peticions en total (les de l'organitzador també compten, però no tenen límit per persona). La cançó que sona no compta.
- **Reproduir.** La cua no avança sola: l'organitzador (consola) o la Smart TV (botó **Reprodueix** amb el comandament) fan sonar la primera petició. Si ja en sonava una, es substitueix.
- **Cancel·lar.** L'organitzador pot cancel·lar qualsevol petició; un jugador, només la seva. La TV no pot cancel·lar.
- **Pantalla.** Mostra la cançó que sona amb «Demanada per…», la lletra, les properes de la cua, i el QR i el codi de sala. La lletra amb temps s'il·lumina línia a línia; la lletra **sense temps** fa scroll proporcional a la durada de la cançó, amb l'indicador «Lletra sense sincronitzar» i els botons d'ajust (± 0,5 s).
- **Finalitzar.** «Finalitzar la sessió» a la consola atura la música i tanca la sala. Les sessions obertes surten a «Partides obertes» amb l'etiqueta Karaoke.

## 12. Dispositius i instal·lació

- **PC:** només cal el navegador. L'administració de PC **no** és instal·lable.
- **Mòbil:** l'**app de Jugador** i l'**app d'Administració mòbil** es poden instal·lar a la pantalla d'inici (PWA), cadascuna per separat. Requereix que l'aplicació estigui servida per HTTPS.
- La càmera per escanejar el QR només funciona amb HTTPS (o `localhost`).

### Smart TV

Una televisió amb navegador pot obrir `/smarttv`. No cal iniciar sessió a la TV.

Sense Smart TV, el panell de l'organitzador (PC) té el botó **Llençar SmartTV**: obre `/smarttv` en una pestanya nova i la vincula sola a la partida, per exemple per projectar-la o fer *mirror* del PC. «Vincular TV» (amb el codi) continua per a TV reals. No s'obre cap finestra en crear la partida.

1. La TV mostra un **codi de vinculació** curt i temporal (diferent del codi de sala); si caduca, en mostra un de nou.
2. L'organitzador l'escriu al panell d'administració de la seva partida. Només l'amfitrió pot vincular-hi una TV.
3. La TV passa a mostrar la partida amb una botonera que es maneja amb el comandament. Bingo, Descobriment i Hitster comparteixen la mateixa pantalla:
   - **Sala d'espera idèntica**: QR, jugadors connectats i el botó gran «Començar partida». Descobriment no té jugadors: en lloc del QR mostra «Aquesta partida no accepta jugadors» i el botó comença la primera cançó.
   - **Botons comuns** durant la partida: Pausa/Reprèn, Revela i Nova cançó (a Hitster, Nova pregunta), i l'ajust de la lletra de ±0,5 s a Bingo i Descobriment.
   - **Fitxa de la cançó revelada** igual a tots els jocs (portada, títol, artista i any). Sota, cada joc hi afegeix el seu contingut: lletra o llista de cançons a Bingo/Descobriment, informació de la pel·lícula a Hitster BSO.
   - La **revisió de dades** de Hitster Custom («Editar dades», «Dades OK») es fa només des del panell d'administració, no des de la TV.
   - A Karaoke la TV conserva el seu propi flux: cua de peticions i el botó «Reprodueix».
4. Els permisos de la TV estan limitats a aquella partida: no pot tancar-la, canviar la playlist ni accedir a Spotify.
5. La vinculació se sosté si la TV es reinicia, i es revoca quan la partida es tanca (la TV torna a mostrar un codi nou).

## 13. Límits i abast

| Aspecte | Valor |
|---|---|
| Jugadors per sala | 40 |
| Cançons per playlist (Bingo) | 25–90 (configurable pel servidor); la resta de jocs, sense límit |
| Codi de sala | 6 caràcters |
| Jugador connectat | senyal fa menys de 30 s |
| Files / columnes del cartró | 1–6 / 3–15 |

**Fora d'abast actual:** detecció automàtica de guanyadors (al Bingo i a Hitster), temps real per *websockets* (les pantalles es refresquen consultant el servidor cada pocs segons) i música diferent de Spotify.
