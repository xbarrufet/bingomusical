# Tasks

## 1. Inici i retorn del login amb feedback

- [x] 1.1 Integrar `showLoading`/`hideLoading` a l'inici del login Google de `public/modes/supabase.js`, deshabilitant l'acció i mostrant `Iniciant sessió amb Google...`; verificar amb una espera de xarxa que l'overlay apareix abans de la redirecció i que un error d'inici torna a habilitar el login amb el missatge visible.
- [x] 1.2 Marcar el login pendent també en l'enviament per correu i coordinar la seva neteja després d'èxit o error; verificar que no es poden fer enviaments duplicats i que un login rebutjat permet tornar-ho a provar.
- [x] 1.3 Fer que l'arrencada de `public/app.js` mostri l'overlay quan detecti un login pendent o un retorn OAuth, mantingui el missatge durant `restoreOAuthSession()` i la càrrega de `home()`, i el retiri sempre en `finally`; verificar el flux Google complet fins que la portada sigui interactiva.

## 2. Errors i compatibilitat de la UI

- [x] 2.1 Assegurar que els errors d'autenticació, restauració de sessió o càrrega inicial netegen l'estat pendent, retiren l'overlay i mostren una acció recuperable sense tapar la pantalla d'error; verificar-ho simulant un error OAuth i un error d'API.
- [x] 2.2 Confirmar que els missatges d'estat reutilitzen l'overlay accessible i responsive existent, sense canvis de backend ni regressions en el flux de creació de partides; verificar `npm test` o el comandament de proves equivalent del projecte i una inspecció en vista mòbil.
- [x] 2.3 Verificar que el mode simple no activa feedback d'autenticació i que les visites normals sense login pendent no mostren cap overlay; verificar-ho amb una càrrega de `/` en mode simple i una càrrega ordinària en mode Supabase.

## Workflow follow-up

- Revisar els artefactes i executar `$openspec-apply-change` quan es vulgui implementar el canvi.
