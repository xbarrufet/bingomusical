## MODIFIED Requirements

### Requirement: Persistència de l’estat
L’estat de la partida SHALL persistir-se a Supabase (partida, participants, cartrons, extraccions i marques) quan Supabase està configurat, de manera que es pugui reconstruir entre invocacions. Només quan no hi ha cap emmagatzematge configurat (com als tests) SHALL romandre en memòria.

#### Scenario: Estats vàlids
- **WHEN** es desa una partida
- **THEN** el seu estat és un de `lobby`, `selecting`, `playing` o `finished`

#### Scenario: Sense Supabase configurat
- **WHEN** no hi ha Supabase configurat (entorn de tests)
- **THEN** l'estat de la partida roman només en memòria i no s'escriu cap fitxer a disc
