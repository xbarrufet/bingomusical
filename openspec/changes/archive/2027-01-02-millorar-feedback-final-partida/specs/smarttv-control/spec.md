# Spec Delta

## MODIFIED Requirements

### Requirement: Revocació en tancar la partida
Quan una partida queda `finished`, la sessió SmartTV SHALL continuar vinculada en només lectura per mostrar la pantalla final, i SHALL deixar d'autoritzar qualsevol acció de control. La TV SHALL crear una vinculació nova quan l'usuari demani una partida nova.

#### Scenario: Partida tancada
- **WHEN** la partida vinculada passa a `finished`
- **THEN** la TV conserva la sessió i mostra la pantalla final amb la classificació

#### Scenario: Ús després del tancament
- **WHEN** la TV intenta una acció de control amb la sessió d'una partida `finished`
- **THEN** l'acció es rebutja i l'estat de la partida no canvia

#### Scenario: Nova partida des de la TV
- **WHEN** l'usuari prem «Nova partida» a la pantalla final de la TV
- **THEN** la TV descarta la vinculació acabada i mostra un codi nou per vincular la pròxima partida

#### Scenario: Partida eliminada o sessió revocada
- **WHEN** la partida desapareix o la sessió és revocada explícitament
- **THEN** la TV descarta la vinculació i mostra un codi nou
