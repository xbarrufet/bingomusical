# Tasks

## 1. Estat autoritatiu de Carrera

- [x] 1.1 Definir i persistir l’estat de ronda de Carrera (cançó, temps actiu, jugador amb torn, jugadors exclosos i puntuació) i verificar que es recupera després de tornar a carregar una partida
- [x] 1.2 Afegir accions de servidor autenticades per polsar i adjudicar, amb cua ordenada, una entrada per jugador i exclusió després d’una errada; verificar que peticions simultànies queden ordenades i només una resposta té el torn alhora
- [x] 1.3 Implementar i provar puntuació per ordre: 10, 7, 4 i mínim d’1 punt
- [x] 1.4 Connectar les adjudicacions amb pausa, pas automàtic al següent de la cua, represa quan la cua queda buida i inici manual de cançó nova en cas d’encert; verificar cada transició amb el playback de Spotify

## 2. Sincronització Supabase Realtime

- [x] 2.1 Publicar avisos Realtime després de cada transició confirmada de Carrera i verificar que no s’envien abans de persistir el canvi
- [x] 2.2 Subscriure les pantalles de Carrera als avisos i refrescar l’estat autoritatiu; verificar que un avís duplicat o fora d’ordre no canvia el guanyador ni els punts
- [x] 2.3 Afegir recuperació d’estat quan una subscripció cau i es reconnecta; verificar que el dispositiu recupera la ronda vigent i els controls correctes

## 3. Interfície exploratòria

- [x] 3.1 Crear l’entrada exploratòria de Carrera amb una vista d’administrador i sessions de jugador a `/player`; verificar que el POC no apareix al wizard de producció
- [x] 3.2 Afegir el polsador i els estats de torn, cua, exclusió i puntuació a `/player`; verificar-los des de dues sessions de jugador mentre la cançó està pausada
- [x] 3.3 Afegir a la vista d’administrador el nom del jugador amb el torn, els controls correcte/incorrecte i «Nova cançó»; verificar el flux complet de les dues adjudicacions

## 4. Prova del POC

- [ ] 4.1 Provar una cursa amb diversos mòbils connectats i verificar que tots els dispositius mostren la mateixa cua ordenada i que l’administrador pot resoldre-la amb la música pausada
- [x] 4.2 Verificar els punts per ordre de resposta incorrecta i correcte, incloent el mínim d’1 punt
- [ ] 4.3 Comparar el temps entre polsador i actualització de les pantalles amb el polling actual i deixar registrats els resultats observats del POC
