# Design

## Context

El tancament comú posa la partida a `finished` i buida `rounds`, de manera que la vista final no pot reconstruir el resultat de Bingo ni el recompte d'encerts de Hitster. La SmartTV crida `renderFinished('screen')`, que només dibuixa un missatge estàtic. Carrera desa les puntuacions en un estat separat i ja pot acabar quan s'assoleix el límit configurat.

## Goals / Non-Goals

**Goals:**

- Proporcionar el mateix model de resultats a TV i administració.
- Calcular i preservar la classificació abans que les rondes es netegin.
- Mantenir els activadors manuals i automàtics de cada joc descrits a les specs.
- Fer que la pantalla final tingui un únic layout, amb classificació i confeti.

**Non-Goals:**

- Canviar les regles de puntuació durant una partida.
- Afegir classificació persistent entre partides.
- Mostrar resultats personals a la pantalla de jugador.

## Decisions

- Desar un resum `finalResults` a la partida abans de netejar rondes. Inclourà files ordenades amb `playerId`, nom i puntuació; Descobriment només exposarà els noms. Les vistes `admin` i `screen` el rebran quan la partida sigui `finished`.
- Calcular Bingo a partir de les cançons sortides i els cartrons dels jugadors. Calcular Hitster a partir dels encerts agregats conservats a l'estat Hitster. Per Carrera, llegir l'estat persistent de Carrera i congelar les puntuacions al tancament.
- Centralitzar el càlcul i la finalització perquè el tancament manual i els límits de Carrera produeixin el mateix contracte de resultats. La pausa de Spotify continua sent tolerant a errors.
- Reutilitzar l'entrada de pantalla final existent i passar-li les dades finals. El botó «Nova partida» obrirà el flux de creació de partida de la TV/admin segons el rol de la vista. L'animació de confeti s'iniciarà una sola vegada per transició a `finished`, sense dependència nova.
- Conservar la sessió SmartTV com a només lectura quan el joc és `finished`, de manera que el watcher no la confongui amb una revocació abans de renderitzar el resum. El botó de TV inicia una vinculació nova explícitament.
- Mantenir `rounds` net després del tancament: el resum congelat és suficient per a les classificacions i evita exposar el detall de cançons a vistes finals.

## Risks / Trade-offs

- [Les dades agregades de Hitster poden variar segons els modes i la validació.] → Derivar els encerts de la font agregada que el joc ja manté i cobrir els modes Hitster actius amb escenaris de verificació.
- [Tancaments automàtics de Carrera poden passar dins la resolució d’una resposta.] → Guardar `finalResults` al mateix flux que canvia l’estat a `finished` perquè cap consumidor vegi el final sense classificació.
- [La TV pot rebre l'estat acabat en polling repetit.] → Fer la transició i llançament del confeti idempotents a la vista.

## Migration Plan

No cal migració de base de dades. Les partides antigues ja finalitzades sense `finalResults` continuaran mostrant el missatge final i una llista sense puntuacions recuperables. Les partides noves generaran el resum en finalitzar.
