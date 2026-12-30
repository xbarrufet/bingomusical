// Mode simple: un únic organitzador, sense login. Qui arriba als endpoints d'organitzador n'és l'amo.
const SIMPLE_ORGANIZER = Object.freeze({
  id: 'organizer',
  email: 'admin@bingomusical.local',
  user_metadata: { display_name: 'Organitzador' }
});

async function authenticateOrganizer() {
  return SIMPLE_ORGANIZER;
}
async function requireOrganizer() {
  return SIMPLE_ORGANIZER;
}

module.exports = { authenticateOrganizer, requireOrganizer };
