# Spec Delta

## MODIFIED Requirements

### Requirement: Consola d'administració de Karaoke
La consola SHALL utilitzar la capçalera i la fitxa de cançó comunes, i els mateixos controls «Pausa» i «Següent» que les altres consoles. La fitxa SHALL mostrar número a la dreta i títol, artista i any a sota, amb portada si està disponible. Sota aquests elements SHALL mostrar el camp de cerca, la cua amb una acció «Cancel·la» per petició i l’ajust de sincronització de la lletra. SHALL oferir els controls de TV i dispositiu disponibles i l’acció «Finalitzar la sessió».

#### Scenario: Contingut de la consola
- **WHEN** l'organitzador obre la consola d'una sessió de Karaoke
- **THEN** hi veu la fitxa de cançó comuna, el botó «Següent», la cerca, la cua, pausa, represa, l’ajust de sincronització de la lletra, els controls compartits disponibles i l’acció per finalitzar

#### Scenario: Sense jugadors
- **WHEN** la sessió no té cap jugador
- **THEN** l'organitzador pot afegir cançons i reproduir igualment
