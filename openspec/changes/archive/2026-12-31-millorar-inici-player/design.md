# Design

## Context

La vista d’entrada actual es genera a `public/js/player/mobile.js`; el botó QR i els camps formen part del mateix formulari. El prototip `exploratory/player-home-mockup.html` ja mostra la composició objectiu, el logo existent i la càrrega de Momo Trust Display. Vegeu `proposal.md` i el delta `specs/player-join-flow/spec.md` per l’abast i el contracte de comportament.

## Goals / Non-Goals

**Goals:**

- Portar la composició visual del prototip a la pantalla real d’entrada.
- Evitar que el control d’escaneig aparegui quan `location.hostname` sigui una IPv4 de la xarxa `192.168.0.0/16`.

**Non-Goals:**

- Canviar l’entrada per enllaç o codi, les sessions de jugador, ni el comportament del lector QR en hosts compatibles.
- Detectar altres xarxes privades o noms `.local`; la regla demanada cobreix IPv4 `192.168.x.x`.

## Decisions

### Renderitzar condicionalment el control QR

Validar `location.hostname` com una IPv4 i comprovar que els dos primers octets siguin `192` i `168`. En aquest cas, no incloure el botó al formulari ni instal·lar-ne el listener; en altres hosts, mantenir el flux actual. Es prefereix aquesta comprovació del hostname a inspeccionar l’URL completa, perquè port i protocol no defineixen la xarxa i el hostname dona el valor exacte que s’ha de classificar. Els camps de codi i nom continuen sempre disponibles.

### Aplicar el prototip com a referència de composició

Portar a la vista real el contenidor fosc amb contorn rosa, la capçalera compacta amb l’asset `public/imgs/bingo_logo_icon.png`, el títol amb Momo Trust Display i els controls menys arrodonits. Ometre la graella superior i l’indicador de passos, tal com està al prototip actual. Mantenir les etiquetes, missatges accessibles i comportaments del formulari existents.

### Carregar la tipografia

Fer servir la mateixa font web Momo Trust Display que el prototip i deixar una font sans-serif de sistema com a fallback. Alternativa considerada: copiar el fitxer de font al repositori; no cal per aquesta proposta i afegiria un asset duplicat.

## Risks / Trade-offs

- [El control es podria amagar si un entorn desplegat s’obre directament amb IP `192.168.x.x`] → És el comportament explícit demanat per aquest rang; el codi manual de sala segueix operatiu.
- [La font web pot no carregar si no hi ha connexió amb Google Fonts] → El títol conservarà el fallback sans-serif i la resta de la pantalla continuarà usable.

## Migration Plan

No cal migració de dades ni canvis d’API. El desplegament és el canvi de la vista d’entrada i els seus estils; per revertir-lo, es recuperen el markup i els estils previs.
