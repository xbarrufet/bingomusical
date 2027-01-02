# Design

## Context

Carrera ja té regles de joc, API, persistència Realtime i interfície POC pròpia. La integració ha de passar a través dels punts d’extensió actuals: catàleg i Wizard, dispatch per tipus de joc a administració/Player/Smart TV, mantenint el contracte d’estat de Carrera i els components comuns.

## Goals / Non-Goals

**Goals:**

- Fer que una partida Carrera es creï i es recuperi des del Wizard com les altres partides.
- Reutilitzar els components comuns i reservar el detall específic de Carrera a extensions per tipus de joc.
- Fer servir el mateix estat Realtime a Player, administrador i Smart TV, amb la protecció de no revelar la cançó a la pantalla pública abans de validar-la.

**Non-Goals:**

- Canviar les regles de puntuació, ordre de polsadors o adjudicació.
- Afegir opcions noves de puntuació o durada a la configuració de Carrera.
- Substituir el mecanisme de persistència o notificació Realtime existent.

## Decisions

1. **Registrar Carrera com un joc disponible al catàleg existent.** El Wizard continuarà derivant la zona comuna, el bloc propi i les regles de playlist de les definicions de joc. Això evita una ruta de creació paral·lela exclusiva de Carrera. L’alternativa seria mantenir el POC com una entrada separada, cosa que duplicaria selecció de playlist i recuperació del lobby.

2. **Afegir el bloc específic de Carrera dins les extensions actuals de consola i Wizard.** La fitxa/capçalera comuna conserva la mateixa presentació; la cua, l’adjudicació i els controls propis es renderitzen dins la zona de joc específica. Les regles actuals no tenen valors editables al Wizard, així que el bloc Carrera no afegeix camps nous. L’alternativa seria un formulari de configuració buit o controls inventats que no canvien el comportament del joc.

3. **Usar `pointerdown` per al polsador i protegir el gest d’un doble enviament.** La capa Player manté un únic enviament per contacte i continua obtenint la cua/estat autoritatiu del servidor. No es decideix l’ordre al client. L’alternativa de `click` espera la finalització del gest i pot afegir latència percebuda.

4. **Fer que Smart TV consumeixi la mateixa vista pública de Carrera que Player.** La pantalla pública rep estat de reproducció, cua i marcador, però no el títol/artista mentre la ronda no és guanyada. La composició s’adapta al layout de TV: cançó i cua en dues zones a l’esquerra, marcador a la dreta; durant lobby conserva el QR i la llista de jugadors. L’alternativa de cridar una vista d’administració exposaria la solució de la cançó.

5. **Calcular i pintar el marcador a partir de l’estat compartit Carrera.** Player i Smart TV no mantenen comptadors propis. Quan arriba una versió Realtime més nova, actualitzen el marcador; en connectar o reconnectar, obtenen l’estat actual per HTTP abans d’acceptar una altra acció.

## Risks / Trade-offs

- [El flux públic podria exposar metadades de cançó per error] → Reutilitzar la projecció pública de Carrera i mantenir una prova que verifiqui títol/artista ocults fins a `won`.
- [Un gest tàctil podria generar més d’un esdeveniment d’entrada] → Fer deduplicació per contacte i desactivar el control mentre la petició pròpia està pendent; el servidor continua sent autoritat contra polsacions duplicades.
- [Smart TV pot tenir espai limitat amb molts jugadors o respostes] → Mantenir àrees amb alçada limitada i scroll dins de llista/cua, sense desplaçar el QR o la composició principal.

## Migration Plan

No hi ha migració de dades: Carrera conserva el model i l’estat Realtime existents. Desplegar codi web i servidor junts perquè Wizard, endpoints i projeccions comparteixin el mateix tipus de joc. El rollback consisteix a tornar al desplegament anterior, en què Carrera continua accessible pel POC separat.
