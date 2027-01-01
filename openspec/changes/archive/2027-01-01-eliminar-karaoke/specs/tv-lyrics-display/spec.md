# Spec Delta

## REMOVED Requirements

### Requirement: Scroll automàtic de la lletra sense sincronització en Karaoke
**Reason**: Només s'usava a Karaoke, que s'elimina.
**Migration**: La lletra que només té text pla es continua mostrant sencera i sense resaltat, tal com descriu «Resaltat del vers actiu» (escenari «Lletra sense sincronització»).

### Requirement: La lletra de Karaoke es mostra sempre
**Reason**: S'elimina Karaoke sencer.
**Migration**: Cap. El mode de lletra de cada partida (`off`, `after-reveal` o `always`) decideix sempre la visibilitat.
