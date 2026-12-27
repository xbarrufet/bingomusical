# Tasks

## 1. Funcions d'autenticació

- [x] 1.1 A [public/app.js](public/app.js), extreure la creació del client Supabase i afegir `signInWithEmail(email, password)` i `signUpWithEmail(email, password)`; en obtenir `session.access_token` el desen a `localStorage` com el flux de Google. Verificació: amb un usuari de prova, la crida desa el token i `GET /api/auth/me` retorna `authenticated: true`.
- [x] 1.2 Gestionar els casos d'error i d'alta pendent de confirmació, retornant missatges en català. Verificació: credencials errònies i correu repetit mostren el motiu; alta sense sessió retorna l'avís de confirmació.

## 2. Interfície

- [x] 2.1 A la pantalla d'inici afegir el botó "Login" a l'esquerra de "Login amb Google" (fila de dos botons, només sense sessió). Verificació: es veu el botó a l'esquerra en PC i mòbil.
- [x] 2.2 Afegir el modal `<dialog>` amb correu, contrasenya, zona de missatge i botons Cancel·la / Sign up / OK; Enter envia OK, Escape i Cancel·la tanquen i esborren els camps. Verificació: manualment, obrir/tancar/enviar amb teclat i ratolí.
- [x] 2.3 Connectar OK i Sign up amb les funcions de la tasca 1, validant camps buits i deshabilitant botons durant la petició; en èxit tancar el modal i re-renderitzar la pantalla d'inici (mostrant el pas de Spotify si cal). Verificació: login correcte porta a "Nova Partida" o al pas de Spotify.
- [x] 2.4 A [public/styles.css](public/styles.css) afegir estils del modal i de la fila de botons: `width: min(92vw, 420px)`, controls ≥44px i font ≥16px, sense scroll horitzontal a 320px. Verificació: revisar a 320px, 390px i escriptori.

## 3. Proves i documentació

- [x] 3.1 Provar el flux complet (alta, login, error, cancel·la) a escriptori i en emulació mòbil, i comprovar que Google i el botó de Spotify sense sessió segueixen funcionant. Verificació: executar `npm test` si existeix i la revisió manual.
- [x] 3.2 Actualitzar [docs/fase-6-autenticacio.md](docs/fase-6-autenticacio.md) indicant que cal activar el provider Email a Supabase i el comportament de confirmació de correu. Verificació: la secció existeix i és correcta.
