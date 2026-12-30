# Tasks

## 1. Base visual i estat compartit

- [x] 1.1 Definir tokens de superfície, contrast, focus, estats i espaiat a `public/styles.css` i verificar-los amb una inspecció visual en admin, mòbil i TV.
- [x] 1.2 Afegir helpers de presentació per als estats `preparing`, `lobby`, `playing`, `paused`, `revealing`, `reconnecting` i `finished`, i verificar que no modifiquen les respostes de l’API.
- [x] 1.3 Crear el patró de feedback `idle/pending/success/error` per a mutacions i verificar que evita dobles activacions i restaura el control en error.

## 2. Entrada i lobby del jugador

- [x] 2.1 Redissenyar la vista d’entrada per prioritzar QR, codi i nom en aquest ordre, i verificar-la en una amplada mòbil estreta sense scroll horitzontal.
- [x] 2.2 Afegir missatges d’error locals i estats de càrrega per a codi invàlid, nom duplicat, càmera denegada i xarxa, i verificar que el formulari continua recuperable.
- [x] 2.3 Redissenyar la sala d’espera amb confirmació del nom, estat de connexió i instrucció d’espera, i verificar que el jugador no veu una pantalla buida.

## 3. Cartró i modes de jugador

- [x] 3.1 Fer persistent la zona de cançó actual i reforçar la diferència entre casella marcada, no marcada i lliure, incloent text o icona a més del color.
- [x] 3.2 Garantir àrees tàctils de com a mínim 44 CSS px i focus visible per a les caselles, i verificar el marcatge amb teclat i pantalla estreta.
- [x] 3.3 Aplicar el patró d’estats a Bingo, Hitster, Descobriment i Karaoke sense eliminar les accions específiques, i verificar cada ruta amb una partida de prova.

## 4. Panell de l’organitzador

- [x] 4.1 Reorganitzar el wizard en passos amb resum persistent, una acció de continuació principal i opcions secundàries separades, i verificar que la configuració existent es conserva.
- [x] 4.2 Reorganitzar el panell de joc en estat actual, control principal, participants i historial, i verificar que pausa, represa, revelació i nova cançó segueixen funcionant.
- [x] 4.3 Afegir feedback accessible a les mutacions i missatges recuperables sense `alert()` per als errors d’ús, i verificar la recuperació després d’un error simulat.

## 5. Lobby i joc a la TV

- [x] 5.1 Redissenyar el lobby TV amb QR i codi llegibles a distància, instrucció curta, recompte estable i zona d’estat, i verificar-lo en 16:9 i finestra reduïda.
- [x] 5.2 Estabilitzar el layout TV per a cançó, lletra, llista, jugadors i controls vinculats, i verificar que el QR no canvia de posició quan entra un jugador.
- [x] 5.3 Fer explícit el focus i l’estat dels controls navegables amb comandament, i verificar pausa, represa, revelació, nova cançó i controls de Karaoke.

## 6. Verificació transversal

- [x] 6.1 Actualitzar o afegir proves de smoke per a entrada, lobby, partida, reconexió, error de xarxa i finalització, i verificar que passen amb el runner definit pel projecte.
- [x] 6.2 Fer una revisió manual de les captures resultants amb els tres rols i comprovar contrast, focus, jerarquia i absència de desbordament horitzontal.
- [x] 6.3 Executar `openspec validate "redissenyar-experiencia-multidispositiu" --type change --strict` i corregir qualsevol error o advertència de l’especificació.
