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
