// Helpers purs del frontend (public/js/core/format.js): no necessiten navegador.
const assert = require('assert');

(async () => {
  const { esc, hitsterSolutionHtml, hitsterInfoHtml, gameStateLabel } = await import('../public/js/core/format.js');

  assert.strictEqual(esc(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#039;y&#039;&gt;&amp;&lt;/a&gt;');
  assert.strictEqual(esc(42), '42');

  assert.strictEqual(hitsterSolutionHtml(null), '');
  const music = hitsterSolutionHtml({ trackTitle: 'Song <1>', artistName: 'Band', releaseYear: 1999 });
  assert.match(music, /Song &lt;1&gt; - 1999/);
  assert.match(music, /Band/);
  const movie = hitsterSolutionHtml({
    title: 'Film',
    releaseYear: 2001,
    directors: [{ name: 'Dir' }],
    cast: [{ character: 'Hero', actor: 'Ann' }, 'Solo']
  });
  assert.match(movie, /Film - 2001/);
  assert.match(movie, /Director: Dir/);
  assert.match(movie, /Hero - Ann/);
  assert.match(movie, /Solo/);

  const withPoster = hitsterInfoHtml({ mediaType: 'movie', title: 'Jaws', posterUrl: 'https://image.tmdb.org/t/p/w342/j.jpg' });
  assert.match(withPoster, /<img class="hitster-info-poster" src="https:\/\/image\.tmdb\.org\/t\/p\/w342\/j\.jpg"/);
  assert.match(withPoster, /not endorsed or certified by TMDB/);
  const noPoster = hitsterInfoHtml({ mediaType: 'movie', title: 'Jaws' });
  assert.ok(!noPoster.includes('<img'), 'sense pòster no hi ha imatge');
  assert.match(noPoster, /TMDB/);
  assert.ok(
    !hitsterInfoHtml({ trackTitle: 'Song', artistName: 'Band', artistType: 'grupo' }).includes('TMDB'),
    'la ronda musical no du atribució'
  );
  assert.strictEqual(gameStateLabel('playing'), 'En joc');
  assert.strictEqual(gameStateLabel('desconegut'), 'Bingo Musical');

  console.log('Frontend format test OK · esc, solució de Hitster i etiquetes d’estat');
})().catch(error => {
  console.error('Frontend format test ERROR:', error);
  process.exit(1);
});
