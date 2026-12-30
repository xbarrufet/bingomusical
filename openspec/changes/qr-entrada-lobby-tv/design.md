# Design

## Context

La pantalla Hitster té una vista pròpia (`hitsterScreenView`) que actualment mostra la pregunta i els jugadors, però no reutilitza el bloc de QR de la pantalla general. La vista general ja resol l’origen accessible des de la xarxa i genera un QR amb `/player?room=<codi>`. Tant la TV vinculada com la finestra emergent de l’organitzador passen per la mateixa vista de pantalla Hitster.

## Goals / Non-Goals

**Goals:**

- Fer que la vista Hitster mostri el QR només mentre la partida és al lobby.
- Fer que la transició a `playing` el retiri durant el refresc normal de la pantalla.
- Reutilitzar el mateix URL de jugador i la mateixa generació de QR que la pantalla general.
- Mantenir visibles els jugadors i els controls propis de la TV quan el QR desapareix.

**Non-Goals:**

- No canviar el flux de vinculació de la Smart TV ni el codi temporal de TV.
- No modificar el flux de late join ni impedir accessos directes a `/player?room=<codi>`.
- No afegir QR a la pantalla del jugador ni a l’administració.

## Decisions

### QR dins la vista Hitster

La vista Hitster calcularà l’URL de jugador amb l’origen de xarxa quan sigui necessari i generarà el QR amb l’actiu ja existent. El markup de la zona dreta tindrà un bloc d’entrada al lobby separat dels jugadors; així la llista de jugadors no desapareix quan el QR s’oculta.

Alternativa descartada: redirigir Hitster a la pantalla general. Perdria la pregunta, la validació i els controls específics de Hitster.

### Visibilitat basada en l’estat de partida

El renderitzat mostrarà l’àrea d’entrada quan `data.status === 'lobby'` i la retirarà en qualsevol altre estat. El polling existent de la pantalla actualitzarà el DOM quan l’organitzador iniciï la partida.

Alternativa descartada: amagar el QR només després d’una acció local de la TV. No cobreix la finestra emergent ni els inicis fets des d’un altre client.

## Risks / Trade-offs

- [La generació del QR necessita una petició addicional per obtenir l’origen de xarxa] → Fer-la només en obrir la vista i reutilitzar el resultat durant els refrescos.
- [La partida pot començar mentre s’està generant el QR] → El renderitzat comprovarà sempre l’estat actual i no inserirà el bloc si ja no és `lobby`.
- [Jugadors que arribin tard ja no veuran el QR] → L’enllaç directe continua sent vàlid segons el flux existent de late join.
