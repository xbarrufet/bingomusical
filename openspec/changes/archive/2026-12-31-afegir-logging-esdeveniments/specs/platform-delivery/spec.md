# Spec Delta

## ADDED Requirements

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
