# Tasks

## 1. Resultats i finalització al servidor

- [x] 1.1 Definir el model `finalResults` i calcular classificacions de Bingo, Descobriment i Hitster abans de netejar rondes; verificar que cada joc retorna les files i ordre descrits a les specs.
- [x] 1.2 Integrar la puntuació persistent i noms de jugadors de Carrera i la finalització manual al mateix contracte de resultats; verificar finalització per botó i pels límits configurats de punts i rondes.
- [x] 1.3 Exposar `finalResults` només a les vistes d'administració i SmartTV quan la partida sigui `finished`; verificar vistes per audiència i una partida antiga sense resum.

## 2. Pantalla final de SmartTV

- [x] 2.1 Substituir el missatge final estàtic per la pantalla comuna amb guanyadors, classificació i acció «Nova partida»; verificar Bingo, Descobriment, Hitster, Carrera i empat.
- [x] 2.2 Afegir confeti a tota pantalla amb inici idempotent; verificar que els refrescos de l'estat `finished` no reinicien l'animació.

## 3. Consoles d'administració

- [x] 3.1 Mantenir el resum de classificació visible quan Bingo, Descobriment o Hitster es finalitzen; verificar ordenació i estat final a PC i mòbil.
- [x] 3.2 Afegir «Finalitzar partida» confirmable al control de Carrera i mostrar-ne després la classificació; verificar cancel·lació i error del servidor.

## 4. Integració

- [x] 4.1 Verificar de punta a punta que el tancament manual i automàtic actualitzen TV i admin amb el mateix resum i que les dades del resultat persisteixen després de buidar rondes.
- [x] 4.2 Mantenir la sessió SmartTV en només lectura després de finalitzar i oferir una vinculació nova amb «Nova partida»; verificar que la TV conserva els resultats i només es reinicia quan l'usuari ho demana.
