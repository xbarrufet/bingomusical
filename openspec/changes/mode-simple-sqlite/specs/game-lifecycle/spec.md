## MODIFIED Requirements

### Requirement: Persistència de l’estat
L’estat de la partida SHALL persistir-se a Supabase (partida, participants, cartrons, extraccions i marques) en mode supabase quan està configurat, i en un fitxer SQLite en mode simple, de manera que es pugui reconstruir entre invocacions i, en mode simple, entre reinicis. Només quan no hi ha cap emmagatzematge configurat (mode supabase sense Supabase, com als tests) SHALL romandre en memòria.

#### Scenario: Estats vàlids
- **WHEN** es desa una partida
- **THEN** el seu estat és un de `lobby`, `selecting`, `playing` o `finished`
