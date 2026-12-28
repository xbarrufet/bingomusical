# Design

## Context

La pantalla d'inici es renderitza a [public/app.js](public/app.js) (botó `#home-action`, classe `google-login`). El login amb Google crea un client de Supabase amb `flowType: 'implicit'` i `persistSession: false`, i en tornar desa l'`access_token` a `localStorage` (`bingo-organizer-access-token`), que `api()` envia com a Bearer. El backend ([server/auth/organizer-auth.js](server/auth/organizer-auth.js)) valida qualsevol JWT de Supabase i crea el perfil a `organizers`, així que no cal tocar-lo. Els textos de l'app són en català. Motivació a proposal.md.

## Goals / Non-Goals

**Goals:**
- Botó "Login" + modal amb correu/contrasenya, Cancel·la / Sign up / OK, responsive.
- Reutilitzar el mateix emmagatzematge de token que Google, per no canviar la resta del flux.

**Non-Goals:**
- Recuperació de contrasenya, canvi de correu, verificació pròpia de correu.
- Refresc automàtic del token (igual que el flux actual de Google).
- Canvis de backend o de base de dades.

## Decisions

- **Client Supabase al navegador (`signInWithPassword` / `signUp`)** en lloc de nous endpoints al servidor: el client ja es crea per a Google amb la config pública, i evita que el servidor manegi contrasenyes. Alternativa: proxy `/api/auth/login` — descartada per més codi i superfície sense benefici.
- **Mateix desat de sessió**: en èxit amb `session.access_token`, es desa a `localStorage` amb la mateixa clau i es torna a renderitzar la pantalla d'inici. Així "Retorn de Google" i "Login" convergeixen.
- **Modal amb `<dialog>` natiu** (`showModal()`): dóna focus trap, Escape i backdrop sense dependències, compatible amb navegadors de PC i mòbil moderns. Alternativa: div overlay propi — més codi per accessibilitat.
- **Formulari `<form>`** amb `type="email"` i `type="password"` (autocomplete `email`/`current-password`) perquè Enter envia "OK" i els gestors de contrasenyes del mòbil funcionin. "Sign up" és un botó `type="button"` que crida l'alta.
- **Layout**: els dos botons en una fila flex (`Login` a l'esquerra); en pantalles estretes es poden apilar. Modal amb `width: min(92vw, 420px)`, inputs i botons d'almenys 44px d'alçada i font ≥16px (evita el zoom d'iOS).
- **Alta**: si `signUp` retorna sessió, s'inicia sessió; si no (confirmació de correu activada), es mostra "Revisa el correu per confirmar el compte". Es registra com a supòsit; depèn de la config de Supabase.
- **Botó de Spotify sense sessió** continua iniciant Google (sense canvi).

## Risks / Trade-offs

- [Provider Email desactivat a Supabase] → documentar-ho i mostrar l'error retornat.
- [Sessió sense refresc caduca (~1 h)] → mateix comportament que Google; fora d'abast.
- [Confirmació de correu activada confon l'usuari] → missatge explícit al modal.
- [`<dialog>` en navegadors molt antics] → suport ampli des de 2022; acceptable.
