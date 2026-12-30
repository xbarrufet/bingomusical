# Spec Delta

## Purpose

Defineix com Hitster Custom reutilitza dades musicals confirmades manualment i manté el fallback automàtic per a les cançons encara no revisades.

## ADDED Requirements

### Requirement: Preparació just-in-time de la cançó
Abans de crear una ronda Hitster Custom, el sistema SHALL usar primer les dades confirmades del bloc `Custom` per a la candidata i SHALL consultar la resolució automàtica només quan no hi hagi una dada confirmada vàlida.

#### Scenario: Cançó confirmada al bloc Custom
- **WHEN** una candidata de la playlist té el mateix `spotify_id` al bloc `Custom` i la pista està activa
- **THEN** la ronda usa el títol, artista, tipus i any del bloc sense una nova consulta de MusicBrainz

#### Scenario: Cançó encara no confirmada
- **WHEN** una candidata no existeix al bloc `Custom`
- **THEN** el sistema manté el flux actual de resolució automàtica i pot mostrar les dades per revisar-les

#### Scenario: Cançó editada abans de confirmar
- **WHEN** l’organitzador desa una edició però encara no prem «Dades OK»
- **THEN** les dades editades només afecten la vista i la cançó no es considera una dada confirmada reutilitzable
