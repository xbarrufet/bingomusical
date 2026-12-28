# lyrics-rate-limiting Specification

## Purpose

Garanteix que el sistema consulta LRCLIB respectant-ne els límits d'ús: identificant-se, espaiant les peticions, aturant-se quan el servei respon que està saturat i prioritzant la lletra de la cançó que sona sobre la precàrrega.

## Requirements

### Requirement: Identificació del client davant LRCLIB
Cada petició a LRCLIB SHALL portar una capçalera `User-Agent` amb el nom de l'aplicació i la seva versió. Si l'operador defineix `LRCLIB_CONTACT`, el `User-Agent` SHALL incloure aquest contacte (una URL o un correu). El sistema SHALL NOT enviar cap contacte ni dada personal quan `LRCLIB_CONTACT` no està definit.

#### Scenario: Sense contacte configurat
- **WHEN** `LRCLIB_CONTACT` no està definit i es fa una petició a LRCLIB
- **THEN** el `User-Agent` conté el nom i la versió de l'aplicació i cap contacte

#### Scenario: Amb contacte configurat
- **WHEN** `LRCLIB_CONTACT` és `https://exemple.org/bingo`
- **THEN** el `User-Agent` inclou el nom, la versió i aquest contacte

### Requirement: Ritme màxim de peticions
El sistema SHALL limitar totes les peticions a LRCLIB, de qualsevol origen, a un màxim de peticions per finestra mòbil d'un minut (`LRCLIB_MAX_PER_MINUTE`, per defecte 60) i SHALL deixar un temps mínim entre dues peticions consecutives (`LRCLIB_MIN_INTERVAL_MS`, per defecte 300 ms). Les peticions en excés SHALL esperar en una cua en lloc de fallar. El sistema SHALL NOT enviar peticions concurrents a LRCLIB.

#### Scenario: Ràfega de peticions
- **WHEN** es demanen més peticions que el màxim per minut
- **THEN** les que excedeixen el límit esperen fins que la finestra mòbil les permet i cap minut conté més peticions que el màxim

#### Scenario: Separació mínima
- **WHEN** es fan dues peticions seguides
- **THEN** entre l'inici d'una i la següent passa com a mínim el temps mínim configurat

#### Scenario: Sense concurrència
- **WHEN** es demana la lletra de diverses cançons alhora
- **THEN** a LRCLIB mai hi ha més d'una petició en curs

#### Scenario: Valors no vàlids
- **WHEN** `LRCLIB_MAX_PER_MINUTE` o `LRCLIB_MIN_INTERVAL_MS` no són enters positius
- **THEN** s'apliquen els valors per defecte

### Requirement: Pausa global davant un 429
Quan LRCLIB respon 429, el sistema SHALL esperar el temps indicat per `Retry-After` (en segons o com a data HTTP) més una variació aleatòria de fins al 30 %, i SHALL aturar totes les peticions a LRCLIB mentre dura l'espera. Si no hi ha `Retry-After`, SHALL usar una espera per defecte de 30 segons.

#### Scenario: Retry-After en segons
- **WHEN** LRCLIB respon 429 amb `Retry-After: 10`
- **THEN** no s'envia cap petició durant almenys 10 segons i després es reintenta

#### Scenario: Retry-After com a data
- **WHEN** LRCLIB respon 429 amb `Retry-After` com a data HTTP futura
- **THEN** s'espera fins a aquella data abans de reintentar

#### Scenario: Sense Retry-After
- **WHEN** LRCLIB respon 429 sense `Retry-After`
- **THEN** s'espera 30 segons abans de reintentar

#### Scenario: Altres cançons durant l'espera
- **WHEN** hi ha una espera activa per un 429 i es demana la lletra d'una altra cançó
- **THEN** la petició no s'envia fins que l'espera acaba

### Requirement: Reintents segons l'origen de la petició
Les peticions de la lletra de la cançó que sona o de la TV SHALL reintentar-se fins a 2 vegades després d'un 429, un cop acabada l'espera. Les peticions de precàrrega SHALL NOT esperar dins la mateixa petició HTTP: s'abandonen i es reporten com a `rateLimited` perquè el client les reprengui. Un 429 que no es resol SHALL NOT desar-se a la cache ni comptar-se com a «sense lletra».

#### Scenario: Precàrrega durant un 429
- **WHEN** LRCLIB respon 429 a una petició de precàrrega
- **THEN** la petició no es reintenta dins la mateixa resposta HTTP, l'espera queda activa per a totes les peticions i la precàrrega es reporta com a `rateLimited`

#### Scenario: Reintents esgotats
- **WHEN** LRCLIB continua responent 429 a la lletra de la cançó que sona després dels reintents
- **THEN** la cançó queda sense lletra amb estat d'error, sense desar-se a la cache i sense comptar-se com a «sense lletra»

### Requirement: Prioritat de la cançó que sona
Les peticions de la lletra de la cançó que s'acaba d'extreure o que demana la pantalla TV SHALL passar per davant de les de la precàrrega a la cua de LRCLIB. Una precàrrega en curs SHALL NOT retardar la lletra de la cançó que sona més d'una petició.

#### Scenario: Extracció durant la precàrrega
- **WHEN** hi ha peticions de precàrrega a la cua i s'extreu una cançó
- **THEN** la petició de la lletra d'aquella cançó s'envia abans de les de precàrrega encara pendents

### Requirement: Precàrrega seqüencial amb pressupost de temps
`POST /api/games/:id/lyrics/prefetch` SHALL processar les cançons del lot una per una, no en paral·lel, i SHALL tornar la resposta quan el lot s'ha acabat o quan s'ha esgotat un pressupost de temps (8 segons per defecte), indicant les cançons processades fins llavors a `done`. Quan LRCLIB està en pausa per un 429, la resposta SHALL incloure `rateLimited: true` i `retryAfterMs` amb el temps que falta i SHALL NOT comptar les cançons no consultades com a processades.

#### Scenario: Lot dins del pressupost
- **WHEN** totes les cançons del lot es resolen abans del pressupost de temps
- **THEN** la resposta retorna el progrés del lot sencer

#### Scenario: Pressupost esgotat
- **WHEN** el temps esgota el pressupost abans d'acabar el lot
- **THEN** la resposta retorna `done` amb les cançons ja processades i el client continua des d'aquí

#### Scenario: LRCLIB limita
- **WHEN** LRCLIB està en pausa per un 429 durant la precàrrega
- **THEN** la resposta porta `rateLimited: true` i `retryAfterMs`, i `done` no avança per les cançons que no s'han consultat

#### Scenario: Cançons ja a la cache
- **WHEN** les cançons del lot ja són a la cache
- **THEN** no es fa cap petició a LRCLIB i el lot es resol immediatament

### Requirement: Espera visible a la precàrrega del wizard
Quan la resposta de la precàrrega indica `rateLimited`, el wizard SHALL esperar `retryAfterMs` abans de la petició següent i SHALL mostrar a l'organitzador que les lletres estan en pausa temporal, sense bloquejar el botó «Inici Partida». Un cop passada l'espera, la precàrrega SHALL continuar des de la primera cançó no processada.

#### Scenario: Pausa de LRCLIB
- **WHEN** la precàrrega rep `rateLimited` amb `retryAfterMs`
- **THEN** el comptador mostra que les lletres esperen LRCLIB i no es fa cap petició nova fins que passa el temps indicat

#### Scenario: Iniciar durant la pausa
- **WHEN** l'organitzador prem «Inici Partida» mentre les lletres esperen
- **THEN** la partida s'inicia igualment

#### Scenario: Reprendre
- **WHEN** acaba l'espera
- **THEN** la precàrrega continua des de la cançó on s'havia aturat
