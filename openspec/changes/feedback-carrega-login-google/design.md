# Design

## Context

El front ja disposa de `showLoading(text)` i `hideLoading()` a `public/app.js`, amb un overlay accessible i responsive a `public/styles.css`. El login amb Google es prepara a `public/modes/supabase.js`, redirigeix al proveïdor i torna a la mateixa shell; l'arrencada actual només executa `restoreOAuthSession()` i després `home()`, sense indicar visualment aquestes esperes. El mode simple comparteix `app.js`, però no té flux d'autenticació i no s'ha de modificar funcionalment.

## Goals / Non-Goals

**Goals:**

- Fer visible l'estat des del clic de login fins que la pantalla posterior sigui interactiva.
- Cobrir tant Google com el login per correu quan l'acció implica recarregar la pàgina.
- Garantir que l'overlay desapareix en èxit, error OAuth, error de xarxa o excepció d'arrencada.
- Reutilitzar el component existent i mantenir el comportament actual de creació de partides.

**Non-Goals:**

- Canviar el proveïdor d'autenticació, el contracte de les APIs o la persistència de tokens.
- Afegir una barra de progrés real, percentatges o un nou sistema de notificacions.
- Mostrar l'overlay en visites normals sense un login pendent.

## Decisions

- **Reutilitzar l'overlay existent**: `showLoading`/`hideLoading` ja resolen el focus visual, l'accessibilitat i el responsive. S'hi passaran missatges diferenciats, com `Iniciant sessió amb Google...` i `Validant la sessió...`, sense crear un modal específic de login.
- **Activar el feedback abans de la redirecció**: el handler de Google mostrarà l'overlay i deshabilitarà l'acció abans de carregar la biblioteca Supabase i iniciar OAuth. Si l'inici falla, retirarà l'overlay, netejarà l'estat pendent i mostrarà l'error al formulari.
- **Transportar l'estat entre pàgines amb `sessionStorage`**: es mantindrà `pending-login-flow` només durant el salt/reload del login. A l'inici, `app.js` mostrarà l'overlay abans de `restoreOAuthSession()` quan detecti aquesta bandera o el fragment OAuth. Després que `home()` hagi acabat de pintar la UI, netejarà la bandera; en error també es netejarà per evitar un overlay en una visita posterior.
- **Cobrir la càrrega inicial en un `try/finally`**: el cicle d'arrencada retirarà l'overlay en el `finally`, però mantindrà el missatge mentre es fan les peticions d'autenticació, Spotify i portada. El camí d'error conservarà la pantalla d'error actual i l'overlay no la taparà.
- **Unificar el login per correu amb la mateixa bandera**: abans de `location.reload()` es marcarà el flux pendent i la nova pàgina mostrarà feedback; les validacions immediates del formulari no activaran l'overlay fins que hi hagi un enviament vàlid.
- **Alternativa descartada — overlay només dins `home()`**: no cobreix la càrrega de la biblioteca Supabase ni el temps anterior a la redirecció. **Alternativa descartada — text dins del botó**: no cobreix el retorn OAuth ni les peticions inicials i pot quedar fora de pantalla durant la navegació.

## Risks / Trade-offs

- [La bandera de `sessionStorage` podria quedar stale després d'un tancament o interrupció del navegador] → Es netejarà quan la pantalla arribi a un estat final i es limitarà la seva lectura a l'entrada d'administració; si queda stale, l'overlay es retira en el `finally` de l'arrencada.
- [El retorn OAuth pot mostrar un breu estat inicial abans que s'executi JavaScript] → La shell manté el document lleuger i l'overlay s'injecta com a primera acció d'arrencada; no es canvia l'HTML estàtic per evitar duplicar lògica.
- [Una petició de portada que falli pot deixar l'usuari sense el formulari de login] → El camí d'error reutilitza el missatge d'error existent i permet recarregar; els errors iniciats des del botó es mostren també a `home-auth-status` quan la UI ja existeix.

## Migration Plan

No hi ha migració de dades ni canvis de backend. Desplegar els fitxers del front, provar els fluxos Google i correu en mode Supabase i verificar que el mode simple continua sense overlay d'autenticació. El rollback consisteix a revertir els canvis de `public/app.js` i `public/modes/supabase.js` (i qualsevol ajust de CSS, si n'hi ha).
