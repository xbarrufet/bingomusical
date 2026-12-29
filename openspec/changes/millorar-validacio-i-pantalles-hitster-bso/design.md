# Design

## Context

La implementació actual desa `correct` i `status` a cada resposta i permet marcar una casella quan la ronda està revelada. Les pantalles es renderitzen amb polling a `public/app.js`: `renderHitsterPlayer`, `hitsterAdminView` i `hitsterScreenView`. El canvi necessita separar el resultat automàtic del resultat que l’administrador confirma i fer que aquesta confirmació sigui una frontera de permisos real del servidor.

## Goals / Non-Goals

**Goals:**

- Fer que la validació administrativa sigui persistent i autoritativa.
- Evitar que un jugador marqui durant la finestra entre el final del temps i la confirmació.
- Mostrar el mateix resultat validat a Admin i TV.
- Fer que el taulell sigui el focus principal de la pantalla mòbil.

**Non-Goals:**

- No canviar les preguntes ni les regles de correcció automàtica existents.
- No donar a la TV permisos genèrics d’organitzador; la TV vinculada només podrà validar, confirmar i avançar rondes Hitster BSO.
- No redissenyar les pantalles de Bingo, Karaoke o Descobriment.

## Decisions

### Resultat automàtic i resultat validat separats

Cada resposta conservarà `automaticCorrect` i `validatedCorrect`, amb un estat de validació `pending`, `correct` o `incorrect`. Les respostes automàtiques numèriques i sí/no inicialitzaran `validatedCorrect` amb el resultat automàtic; els títols començaran pendents.

Això es prefereix a sobreescriure `correct`, perquè permet a l’administrador corregir una resposta automàtica i manté l’explicació de per què el servidor havia calculat el resultat inicial.

### Confirmació explícita de ronda

La ronda tindrà `validationConfirmedAt` o nul. L’acció d’administració de confirmar només funcionarà quan totes les respostes enviades tinguin un resultat validat. Després de confirmar, la vista de jugador exposarà la possibilitat de marcar i el backend acceptarà el marcatge.

El servidor comprovarà `validationConfirmedAt` a `markCell`; no es confiarà en un botó desactivat al client.

### Correcció administrativa idempotent

Una acció `hitster/validate` rebrà `playerId` i `correct` i actualitzarà la resposta concreta. Es podrà cridar tant per marcar com per desmarcar una resposta automàtica. Una acció `hitster/confirm` tancarà la validació de la ronda i serà idempotent si ja està confirmada. Una acció `hitster/round` iniciarà la següent pregunta.

Aquestes tres accions acceptaran l’organitzador o una TV vinculada a la partida. La TV no rebrà permisos genèrics d’organitzador: només podrà validar, confirmar i avançar rondes Hitster BSO.

### Presentació compartida

Admin i TV rebran els mateixos estats de resposta després del deadline. Tots dos mostraran controls interactius per validar/desvalidar respostes i confirmar la ronda; la TV vinculada també mostrarà el control per iniciar la següent pregunta. Les accions de la TV estaran limitades a Hitster BSO i a la seva partida vinculada.

La pantalla del jugador deixarà de ser una pàgina de salutació: mantindrà només una capçalera mínima, la pregunta/compte enrere i el taulell. El compte enrere se situarà en una capa sobre la zona superior del grid. El grid tindrà una mida basada en l’amplada disponible i permetrà scroll vertical.

### Colors

Els cinc colors tindran tokens CSS saturats i consistents en les caselles, el badge de pregunta i els estats de resposta. L’estat marcat afegirà una vora o overlay, però no substituirà completament el color base.

## Risks / Trade-offs

- [Risc] L’administrador pot oblidar confirmar la ronda → Mitigació: mostrar un botó de confirmació destacat i mantenir el marcatge bloquejat fins a confirmar.
- [Risc] Un client antic pot intentar marcar sense conèixer la confirmació → Mitigació: la validació de `validationConfirmedAt` es fa al servidor.
- [Risc] La TV pot rebre respostes abans que el grup les revisi → Mitigació: només mostra el resultat validat un cop acaba el temps i les modificacions es propaguen per polling; durant la ronda només mostra si el jugador ha contestat.
- [Risc] Una TV vinculada podria intentar accions fora del control Hitster → Mitigació: la ruta valida explícitament l’acció permesa i la partida `hitster-bso` abans d’executar-la.
- [Risc] El taulell pot ocupar massa alçària en mòbils petits → Mitigació: grid quadrat fluid, controls compactes i scroll vertical de la pàgina.

## Migration Plan

1. Afegir els camps de validació i confirmació al model en memòria i a la persistència Supabase.
2. Afegir les accions HTTP protegides d’edició i confirmació.
3. Actualitzar les vistes Admin, TV i jugador i els estils responsive.
4. Afegir proves de correcció manual, confirmació, bloqueig de marcatge i flux mòbil.
5. Desplegar sense migració destructiva; les rondes Hitster antigues es poden considerar confirmades només si ja estaven en estat resolt, o quedar bloquejades per requerir una nova ronda.
