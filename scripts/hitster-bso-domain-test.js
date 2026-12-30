const assert = require('assert');
const { createHitsterCard, hitsterHasLine } = require('../server/game');
const { hitsterStartOffset, hitsterMusicAnswerCorrect } = require('../server/services/game-service');

assert.strictEqual(hitsterStartOffset(null, 25, () => 0.9), 0);
assert.strictEqual(hitsterStartOffset(60000, 25, () => 0), 0);
assert.strictEqual(hitsterStartOffset(60000, 25, () => 1), 35000);

const marginRound = { difficulty: 'basic', color: 'yellow', question: { type: 'release_year_margin' }, soundtrack: { releaseYear: 1984 } };
assert.strictEqual(hitsterMusicAnswerCorrect(marginRound, '1983'), true);
for (const value of ['1984.0', '1e3', ' 1984', '1984 ', '1984x', 'abc']) assert.strictEqual(hitsterMusicAnswerCorrect(marginRound, value), false, `format d'any invàlid: ${value}`);
const exactRound = { difficulty: 'expert', color: 'pink', question: { type: 'release_year' }, soundtrack: { releaseYear: 1984 } };
assert.strictEqual(hitsterMusicAnswerCorrect(exactRound, '1984'), true);
assert.strictEqual(hitsterMusicAnswerCorrect(exactRound, ' 1984'), false);

const card = createHitsterCard('player-1');
assert.strictEqual(card.rows, 5);
assert.strictEqual(card.columns, 5);
assert.strictEqual(card.cells.length, 25);
assert.deepStrictEqual([...new Set(card.cells.map(cell => cell.color))].sort(), ['blue', 'green', 'pink', 'purple', 'yellow']);
for (const color of ['blue', 'green', 'pink', 'purple', 'yellow']) assert.strictEqual(card.cells.filter(cell => cell.color === color).length, 5);
assert.strictEqual(new Set(card.cells.map(cell => cell.id)).size, 25);
const secondCard = createHitsterCard('player-3');
assert.deepStrictEqual([...new Set(secondCard.cells.map(cell => cell.color))].sort(), ['blue', 'green', 'pink', 'purple', 'yellow']);
for (const color of ['blue', 'green', 'pink', 'purple', 'yellow']) assert.strictEqual(secondCard.cells.filter(cell => cell.color === color).length, 5);
assert.ok(Array.from({ length: 20 }, () => createHitsterCard('sample')).some(sample => sample.cells.some((cell, index) => Math.floor(index / 5) === Math.floor((index + 1) / 5) && cell.color === sample.cells[index + 1]?.color)), 'La distribució ha de permetre colors repetits dins d’una fila');
assert.strictEqual(hitsterHasLine(card.cells), false);
card.cells.slice(0, 5).forEach(cell => { cell.marked = true; });
assert.strictEqual(hitsterHasLine(card.cells), true);
const diagonal = createHitsterCard('player-2');
[0, 6, 12, 18, 24].forEach(index => { diagonal.cells[index].marked = true; });
assert.strictEqual(hitsterHasLine(diagonal.cells), true);
console.log('hitster domain ok');
