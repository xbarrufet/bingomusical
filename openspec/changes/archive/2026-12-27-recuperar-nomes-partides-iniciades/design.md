# Design

## Context
`listOpenGames(hostId)` filtra `status != finished` (Supabase: `.neq('status','finished')`, memòria: `!== 'finished'`). Com que "Nova Partida" crea la sala en `lobby` al moment i redirigeix a `?setup=`, qualsevol sala oberta i abandonada surt al llistat com si estigués en joc. El frontend de `home()` ja distingeix `lobby` (`?setup=`) de `playing` (`?admin=`).

## Decisions
- **Criteri d'"iniciada" = `status === 'playing'`**: és l'estat que `start` assigna. No s'usa el nombre de cançons extretes, perquè una partida iniciada pot no haver extret cap cançó encara.
- **Filtre al backend**: `listOpenGames` passa a filtrar per `playing` (`.eq('status','playing')` / `=== 'playing'`). El client no ha de filtrar.
- **Recuperar sempre a `?admin=`**: s'elimina la branca `lobby` → `?setup=` de `home()`. El camp `status` es manté a la resposta, però el client no el necessita.
- **Les sales en `lobby` no es netegen**: queden a la BD en `lobby` sense mostrar-se. La neteja automàtica d'abandonades queda fora d'abast.
- **Tancar**: no canvia; només s'ofereix per a les partides llistades.

## Risks
- Una sala `lobby` amb jugadors ja connectats que es perd en tancar la finestra no es pot recuperar des de l'inici. És intencionat, però l'organitzador ha de crear-ne una de nova i els jugadors tornar a entrar.
- Sales `lobby` abandonades s'acumulen a la BD; no afecta la interfície.
