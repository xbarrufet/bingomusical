# hitster-round-reveal Specification

## Purpose

TBD - created by archiving change hitster-sense-seek-pausa-i-revela. Update Purpose after archive.

## Requirements

### Requirement: Botó Revela a Hitster
Admin i la TV vinculada SHALL oferir el botó «Revela» durant una ronda Hitster `answering`, que mostra la informació de la cançó, calcula la solució i tanca les respostes. No cal que la cançó estigui en pausa.

#### Scenario: Revelar amb la música sonant
- **WHEN** l'administrador prem Revela mentre la cançó sona
- **THEN** la ronda passa a `revealed` amb la solució visible a Admin, TV i player i es poden validar les respostes

#### Scenario: Revelar amb la música pausada
- **WHEN** l'administrador prem Revela després de la pausa del deadline
- **THEN** la ronda passa a `revealed` amb la mateixa solució

#### Scenario: Revelació idempotent
- **WHEN** es torna a prémer Revela sobre una ronda ja revelada
- **THEN** no hi ha cap canvi ni error

#### Scenario: Resposta després de revelar
- **WHEN** un jugador respon una ronda revelada
- **THEN** el servidor rebutja la resposta com a ronda tancada

### Requirement: Cançó següent bloquejada fins revelar
El sistema SHALL impedir iniciar la cançó següent mentre la ronda actual sigui `answering` (no revelada).

#### Scenario: Intent d'avançar sense revelar
- **WHEN** es demana una nova ronda amb la ronda actual `answering`
- **THEN** el servidor respon 409 i la ronda activa no canvia

#### Scenario: Controls
- **WHEN** la ronda és `answering`
- **THEN** el control «Nova pregunta» apareix deshabilitat a Admin i TV fins que es revela

#### Scenario: Avançar després de revelar
- **WHEN** la ronda és `revealed` o `confirmed`
- **THEN** es pot iniciar la cançó següent
