# Tasks

## 1. Component d'overlay

- [x] 1.1 Afegir `showLoading(text)`/`hideLoading()` a `public/app.js` i els estils `.loading-overlay` + spinner a `public/styles.css`. Verificació: cridar-les des de la consola mostra i amaga l'overlay amb el text, sobre la top bar.

- [x] 1.2 Fer l'overlay responsive: centrat amb `grid`, padding amb `env(safe-area-inset-*)` i regles dins `@media (max-width:760px)`. Verificació: a les DevTools en mode mòbil (iPhone SE i un model amb notch) el spinner i el text es veuen complets, sense scroll horitzontal.

## 2. Integració al flux

- [x] 2.1 A `createLobby`, mostrar "Carregant dades de Spotify..." i desactivar `#home-action` abans del `POST /api/games`; retirar-ho i reactivar el botó al `catch`. Verificació: prement "Nova Partida" amb la xarxa limitada (throttling) l'overlay apareix a l'instant i no es poden crear dues partides.
- [x] 2.2 A `setupView`, mostrar l'overlay a l'inici i retirar-lo amb `try/finally` un cop renderitzada la llista (o en error). Verificació: l'overlay persisteix fins que apareixen les playlists i desapareix si `/api/spotify/playlists` falla.
- [x] 2.3 Prova manual completa a escriptori: Nova Partida → overlay → selecció de playlists. Verificació: flux sense buits visuals i sense errors a la consola.
- [x] 2.4 Prova manual a l'administració mòbil (`isAdminMobile`, sense finestra de pantalla) i a la PWA d'admin instal·lada: Nova Partida → overlay → selecció de playlists. Verificació: l'overlay apareix a l'instant, no es pot tocar el contingut de sota i desapareix en mostrar-se les playlists.
