# platform-delivery Specification

## Purpose

Servei de l’aplicació a Vercel i en local: rutes, entrades Admin/Player, comprovacions de salut i configuració.

## Requirements

### Requirement: Comprovació de salut
`GET /api/health` SHALL respondre 200 amb `ok`, nom del servei, entorn, commit i data, sense cachejar.

#### Scenario: Consulta
- **WHEN** es fa la petició
- **THEN** la resposta inclou `Cache-Control: no-store`

### Requirement: Ruta desconeguda de l’API
Qualsevol ruta `/api/*` no reconeguda SHALL respondre 404 amb “Ruta no trobada”.

#### Scenario: Ruta inexistent
- **WHEN** es demana `/api/xyz`
- **THEN** respon 404

### Requirement: Adreça de xarxa local
`GET /api/network` SHALL retornar la IP local i l’origen del servidor.

#### Scenario: Consulta
- **WHEN** es fa la petició
- **THEN** retorna `ip` i `origin`

### Requirement: Frontend estàtic amb fallback
El sistema SHALL servir `public/` i redirigir les rutes que no són `/api` a `index.html`; les entrades `/admin` i `/player` comparteixen la mateixa aplicació.

#### Scenario: Ruta de pantalla
- **WHEN** es carrega `/player`
- **THEN** es serveix `index.html` i el client activa l’entrada de Player

### Requirement: Capçaleres de seguretat
Totes les respostes SHALL incloure `X-Content-Type-Options: nosniff` i `Referrer-Policy: strict-origin-when-cross-origin`.

#### Scenario: Qualsevol recurs
- **WHEN** es serveix un recurs
- **THEN** inclou ambdues capçaleres

### Requirement: Secrets només al servidor
`SPOTIFY_CLIENT_SECRET` i la clau secreta de Supabase SHALL llegir-se només al servidor i no exposar-se mai al client.

#### Scenario: Configuració d’auth
- **WHEN** el client demana `/api/auth/config`
- **THEN** només rep la URL i la clau publicable

### Requirement: Errors interns de l'API
Un error de programació inesperat (`TypeError`, `ReferenceError`, `RangeError` o equivalents) en una petició de l'API SHALL respondre `500` amb "Error intern" i un `requestId`, sense exposar el missatge ni el stack. Els errors amb `status` i els missatges d'usuari dels serveis SHALL conservar el seu estat i text.

#### Scenario: Excepció no controlada
- **WHEN** una petició a l'API provoca un `TypeError`
- **THEN** respon `500` amb `{ error: "Error intern", requestId }` i el detall només queda als logs

#### Scenario: Error amb estat
- **WHEN** una petició falla amb un error amb `status` 4xx
- **THEN** respon amb el mateix estat i missatge d'abans

#### Scenario: Missatge d'usuari d'un servei
- **WHEN** un servei llença un `Error` pla amb un missatge per a l'usuari
- **THEN** respon `400` amb aquest missatge, com fins ara

#### Scenario: JSON invàlid
- **WHEN** el cos de la petició no és JSON vàlid
- **THEN** respon `400` amb "JSON invàlid"
