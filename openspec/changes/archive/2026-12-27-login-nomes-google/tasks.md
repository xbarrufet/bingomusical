## 1. Frontend

- [x] 1.1 A `home()`, substituir el text del botó `#home-action` sense sessió per logo de Google (SVG inline) + "Login amb Google"
- [x] 1.2 Fer que `#home-action` i `#spotify-top` sense sessió cridin directament `signInWithGoogle()` (mantenint `pending-login-flow`)
- [x] 1.3 Afegir un missatge d'error visible sota el botó si l'OAuth falla
- [x] 1.4 Eliminar el formulari de correu/contrasenya, el botó `#google-auth`, el handler de `submit` i el panell de login sense sessió; deixar només el panell de sessió activa
- [x] 1.5 Estils del botó amb logo a `public/styles.css`; retirar CSS que quedi sense ús

- [x] 1.6 Retirar la creació automàtica de partida en tornar del login (`pending-login-flow` només mostra el pas de Spotify si cal)

## 2. Backend

- [x] 2.1 Eliminar `POST /api/auth/login` i `POST /api/auth/signup` de `server/routes/auth.js` (mantenir `config` i `me`)

## 3. Verificació

- [x] 3.1 Provar al navegador: sense sessió, el botó redirigeix a Google i en tornar continua el flux (Spotify o nova partida), a `/` i a `/admin/mobile`
- [x] 3.2 Comprovar que no queda cap camp de correu/contrasenya i que `/api/auth/login` respon 404
