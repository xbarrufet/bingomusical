# hitster-bso-trusted-workflow Specification

## Purpose
Defineix un flux Hitster BSO informal on els jugadors gestionen lliurement el seu taulell i l’administració conserva informació suficient per comprovar línies sense bloquejar la partida.

## Requirements

### Requirement: Marcatge lliure del jugador
Durant una partida Hitster BSO activa, el jugador SHALL poder marcar o desmarcar qualsevol casella no buida del seu taulell en qualsevol moment.

#### Scenario: Marcar una casella
- **WHEN** el jugador prem una casella del seu taulell
- **THEN** la casella queda marcada sense exigir resposta enviada, resposta correcta, color de ronda ni confirmació administrativa

#### Scenario: Desmarcar una casella
- **WHEN** el jugador torna a prémer una casella marcada
- **THEN** la casella queda desmarcada i el canvi queda desat

#### Scenario: Color diferent de la ronda
- **WHEN** el jugador marca una casella d’un color que no és el de la pregunta actual
- **THEN** el servidor accepta el marcatge perquè el flux funciona per confiança

### Requirement: Respostes sense barrera de validació
Les respostes SHALL quedar desades per consulta, però cap resultat automàtic o manual SHALL impedir que la partida continuï o que el jugador marqui.

#### Scenario: Resposta automàtica
- **WHEN** el jugador envia una resposta numèrica o de selecció
- **THEN** la resposta es desa amb el resultat automàtic disponible i el jugador continua jugant sense esperar validació

#### Scenario: Resposta de text
- **WHEN** el jugador envia un títol
- **THEN** el títol queda visible per a la revisió conjunta sense requerir un botó de confirmació per continuar

### Requirement: Eliminació de confirmació explícita
Admin i TV SHALL poder consultar les respostes, però SHALL no mostrar ni requerir un botó global de validar o confirmar la ronda.

#### Scenario: Fi del temps
- **WHEN** acaba el temps de resposta
- **THEN** Admin i TV mostren les respostes i el seu estat informatiu, però la ronda avança sense confirmació administrativa

#### Scenario: Nova pregunta
- **WHEN** l’organitzador o la TV vinculada inicia una nova pregunta
- **THEN** el sistema no exigeix que la ronda anterior tingui una validació confirmada

### Requirement: Registre de colors encertats
El sistema SHALL conservar per jugador un resum de colors considerats encertats per a la comprovació d’una línia, separat de les regles que permeten marcar el taulell.

#### Scenario: Actualitzar el resum
- **WHEN** el grup considera encertada o no una resposta
- **THEN** l’Admin pot ajustar el color corresponent del resum del jugador sense modificar les caselles marcades

#### Scenario: Comprovar una línia
- **WHEN** un jugador anuncia que té una línia
- **THEN** Admin pot consultar el taulell, les respostes i el resum de colors encertats per revisar la reclamació

### Requirement: Persistència i aïllament
Els marcatges lliures i el resum administratiu SHALL persistir i SHALL aplicar-se només a Hitster BSO.

#### Scenario: Reconnexió
- **WHEN** el jugador recarrega la pantalla
- **THEN** veu les caselles marcades i desmarcades tal com les havia deixat

#### Scenario: Altres jocs
- **WHEN** un jugador marca una casella en Bingo
- **THEN** es mantenen les regles de Bingo actuals
