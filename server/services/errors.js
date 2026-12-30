// Error de domini de les partides: l'HTTP el tradueix a { status, error, ...extra }. Viu a part perquè cap mòdul de joc depengui de la façana.

class GameError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const fail = (status, message, extra) => {
  throw new GameError(status, message, extra);
};

module.exports = { GameError, fail };
