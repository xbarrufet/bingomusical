# Spec Delta

## Purpose
Defineix l'estructura i el comportament comuns de la pantalla de TV per a Bingo, Descobriment i Hitster, perquè la sala d'espera, els botons i la fitxa de la cançó siguin idèntics en tots els jocs.

## ADDED Requirements

### Requirement: Pantalla de TV única per a Bingo, Descobriment i Hitster
La pantalla de TV SHALL mostrar la mateixa estructura per a Bingo, Descobriment, Hitster BSO i Hitster Custom: a la dreta el QR i els jugadors (o el placeholder) i els botons de control, i a l'esquerra l'estat o pregunta, la fitxa de la cançó i la zona inferior. Karaoke queda fora d'aquest requisit.

#### Scenario: Mateixa estructura en tots els jocs
- **WHEN** es mostra la TV d'una partida de Bingo, Descobriment o Hitster
- **THEN** les zones i els botons comuns estan al mateix lloc en tots els jocs

#### Scenario: Karaoke no canvia
- **WHEN** es mostra la TV d'una partida de Karaoke
- **THEN** es manté el comportament i la presentació anteriors a aquest canvi

### Requirement: Sala d'espera idèntica
Mentre la partida és a la sala d'espera, la TV SHALL mostrar el mateix contingut en tots els jocs que accepten jugadors: QR d'accés, llista de jugadors connectats i el botó «Començar partida» amb el nombre de jugadors.

#### Scenario: Esperant jugadors
- **WHEN** la sala d'espera no té cap jugador connectat
- **THEN** el botó mostra «Esperant jugadors» i està desactivat

#### Scenario: Jugadors connectats
- **WHEN** hi ha N jugadors connectats
- **THEN** el botó mostra «Començar partida · N jugador(s)» i es pot activar

### Requirement: Sala d'espera simulada i placeholder a Descobriment
Descobriment no accepta jugadors i comença directament en joc. La TV SHALL tractar com a sala d'espera el període fins que sona la primera cançó: mostra la mateixa sala d'espera que la resta de jocs, amb el missatge «Aquesta partida no accepta jugadors» al lloc del QR i dels jugadors, i el botó «Començar partida» actiu sense jugadors, que fa sonar la primera cançó.

#### Scenario: Sala de Descobriment abans de la primera cançó
- **WHEN** es mostra la TV d'una partida de Descobriment sense cap cançó sortejada
- **THEN** no hi ha QR ni llista de jugadors, es veu el placeholder i el botó «Començar partida» està actiu

#### Scenario: Començar Descobriment
- **WHEN** l'organitzador prem «Començar partida» a la TV de Descobriment
- **THEN** sona la primera cançó i la TV passa a la vista de joc

### Requirement: Columna dreta durant la partida per joc
Un cop començada la partida, la columna dreta SHALL mostrar el contingut propi del joc: la graella de números sortits a Bingo i Descobriment, i les targetes de resposta dels jugadors a Hitster. Els botons de control es mantenen a sota i són els mateixos.

#### Scenario: Bingo en joc
- **WHEN** hi ha una partida de Bingo en joc
- **THEN** la columna dreta mostra la graella de números i els botons comuns

#### Scenario: Hitster en joc
- **WHEN** hi ha una partida de Hitster en joc
- **THEN** la columna dreta mostra una targeta per jugador amb la seva resposta i els botons comuns

### Requirement: Botons de control comuns
La TV vinculada SHALL oferir els mateixos botons en tots els jocs: Començar partida, Pausa/Reprèn, Revela i Nova cançó (a Hitster, Nova pregunta). Cada botó SHALL executar l'acció equivalent del joc actual, la mateixa que la consola d'administració.

#### Scenario: Revela a Hitster
- **WHEN** l'organitzador prem Revela a la TV d'una partida de Hitster
- **THEN** es revela la ronda actual igual que des de la consola d'administració

#### Scenario: Nova cançó a Bingo
- **WHEN** l'organitzador prem Nova cançó a la TV d'una partida de Bingo
- **THEN** se sorteja i es reprodueix la cançó següent

#### Scenario: Botons inactius
- **WHEN** una acció no és possible en l'estat actual (per exemple Revela abans de la primera cançó)
- **THEN** el botó apareix inactiu i no executa res

### Requirement: Fitxa de cançó revelada comuna
Quan la cançó es revela, la TV SHALL mostrar en tots els jocs la mateixa fitxa amb la portada, el títol, l'artista i l'any, i SHALL ajustar la mida del text perquè hi càpiga.

#### Scenario: Cançó revelada
- **WHEN** la cançó queda revelada a Bingo, Descobriment o Hitster
- **THEN** es veu la fitxa amb portada (si n'hi ha), títol, artista i any

### Requirement: Zona superior per joc
Abans de revelar, la zona superior esquerra SHALL mostrar el contingut propi del joc: la pregunta a Hitster i «Cançó en marxa» a Bingo i Descobriment.

#### Scenario: Pregunta a Hitster
- **WHEN** hi ha una ronda de Hitster sense revelar
- **THEN** la zona mostra la pregunta de la ronda

#### Scenario: Cançó en marxa a Bingo
- **WHEN** hi ha una cançó de Bingo sense revelar
- **THEN** la zona mostra «Cançó en marxa»

### Requirement: Zona inferior per joc
La zona inferior esquerra SHALL mostrar el contingut propi del joc: les lletres del Bingo (o la llista de cançons a Descobriment) i la informació de la pel·lícula a Hitster BSO. A Hitster Custom la zona queda reservada sense contingut.

#### Scenario: Informació de pel·lícula
- **WHEN** una ronda de Hitster BSO està revelada
- **THEN** la zona inferior mostra la informació de la pel·lícula

#### Scenario: Zona sense contingut
- **WHEN** el joc no té res a mostrar a la zona inferior
- **THEN** la zona roman reservada sense errors i la resta no es desplaça

### Requirement: La TV no revisa dades de Hitster
La TV vinculada NO SHALL oferir l'edició ni la confirmació de dades de la cançó de Hitster («Editar dades», «Dades OK»). Aquestes accions es fan només des de la consola d'administració, i la partida continua sense que es confirmin des de la TV.

#### Scenario: Cançó pendent de revisar
- **WHEN** la cançó actual de Hitster Custom té dades pendents de revisar
- **THEN** la TV no mostra cap control de revisió i els botons de joc funcionen igual

#### Scenario: Revisió a l'administració
- **WHEN** l'organitzador obre la consola d'administració
- **THEN** pot editar i confirmar les dades com abans
