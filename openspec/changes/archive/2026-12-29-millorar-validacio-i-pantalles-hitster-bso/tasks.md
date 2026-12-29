# Tasks

## 1. Model de validació de rondes

- [x] 1.1 Separar el resultat automàtic del resultat validat a les respostes Hitster i afegir l’estat de confirmació de ronda; verificar persistència en memòria i Supabase.
- [x] 1.2 Fer que les respostes automàtiques inicialitzin el resultat validat i que els títols quedin pendents; verificar els cinc colors i la compatibilitat amb rondes antigues.
- [x] 1.3 Bloquejar el marcatge al servidor fins que la ronda tingui la validació confirmada; verificar que un jugador no pot saltar-se el bloqueig manipulant la petició.

## 2. API d’edició i confirmació

- [x] 2.1 Afegir l’acció autenticada per canviar el resultat validat d’una resposta, inclosos els automàtics; verificar permisos d’organitzador i persistència del canvi.
- [x] 2.2 Afegir l’acció autenticada de confirmar una ronda només quan totes les respostes enviades estiguin resoltes; permetre-la a l’organitzador i a la TV vinculada; verificar el rebuig amb respostes pendents i la idempotència.
- [x] 2.3 Actualitzar les vistes `admin`, `screen` i `player` amb els camps de validació; exposar controls d’edició només a l’organitzador i a la TV vinculada; verificar el filtratge per audiència.

## 3. Panell d’administració

- [x] 3.1 Mostrar a l’administració grups diferenciats de jugadors que han contestat i pendents durant la ronda; verificar el canvi en temps real amb polling.
- [x] 3.2 Mostrar després del deadline una targeta per resposta amb checkbox OK editable, resultat automàtic i estat validat; verificar que una correcció manual actualitza la targeta en verd o la treu del verd.
- [x] 3.3 Afegir el botó de confirmació de ronda, desactivat mentre hi hagi respostes pendents; verificar que després de confirmar els jugadors correctes poden marcar.

## 4. Pantalla TV

- [x] 4.1 Mostrar a la TV els jugadors contestats i pendents durant la ronda sense revelar la solució; verificar que la separació canvia quan arriben respostes.
- [x] 4.2 Mostrar després del deadline la resposta de cada jugador i l’estat OK/incorrecta validat per l’administrador; verificar que les respostes correctes tenen targeta verda.
- [x] 4.3 Afegir a la TV vinculada els controls OK, confirmació de ronda i «Nova pregunta»; verificar que una TV no vinculada només pot consultar i que no pot executar accions fora de Hitster.
- [x] 4.4 Actualitzar la TV quan l’administrador o una altra TV vinculada modifica o confirma una resposta; verificar que tots els clients reflecteixen el mateix estat.

## 5. Pantalla del jugador i responsive

- [x] 5.1 Eliminar el bloc de salutació extens i posar la pregunta i el taulell al principi de la pantalla; verificar que el jugador veu el grid sense desplaçament horitzontal.
- [x] 5.2 Superposar el compte enrere sobre la part superior del taulell i bloquejar l’enviament quan expira; verificar-ho en portrait i en una pantalla mòbil estreta.
- [x] 5.3 Ajustar el grid perquè sigui quadrat, fluid i amb cinc colors saturats diferenciables; verificar que les 25 caselles caben en l’amplada disponible i que la pàgina permet scroll vertical.
- [x] 5.4 Permetre marcar només quan la resposta és OK i la ronda està confirmada, mostrant el resultat de victòria o error; verificar rollback visual i bloqueig de colors incorrectes.

## 6. Proves i regressió

- [x] 6.1 Afegir proves de domini i HTTP per correcció manual d’automàtics, validació de títol, confirmació, persistència i bloqueig de marcatge; verificar el flux complet en mode simple.
- [x] 6.2 Executar la prova Hitster BSO existent i la suite de regressió del mode simple; verificar que Bingo, Karaoke, Descobriment, TV i jugador tardà continuen passant.
- [x] 6.3 Executar `openspec validate "millorar-validacio-i-pantalles-hitster-bso" --strict` i revisar el diff abans de començar l’aplicació.
