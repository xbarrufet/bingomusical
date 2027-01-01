process.env.NODE_ENV = 'test';
const assert = require('assert');
const { cleanAlbumQuery, searchTmdb, tmdbDraft } = require('../server/services/tmdb-service');

const cases = [
  ['The Bodyguard - Original Soundtrack Album', 'The Bodyguard'],
  ['Titanic: Music from the Motion Picture', 'Titanic'],
  ['Dirty Dancing (Original Motion Picture Soundtrack)', 'Dirty Dancing'],
  ['Stranger Things: Soundtrack from the Netflix Series, Season 1', 'Stranger Things'],
  ['Pulp Fiction: Music from the Motion Picture', 'Pulp Fiction'],
  ['Top Gun (Original Motion Picture Soundtrack) [Deluxe Edition]', 'Top Gun'],
  ['Footloose (Original Motion Picture Soundtrack)', 'Footloose'],
  ['Greatest Hits', 'Greatest Hits']
];
for (const [album, expected] of cases) assert.strictEqual(cleanAlbumQuery(album), expected, album);
assert.strictEqual(cleanAlbumQuery('Original Motion Picture Soundtrack', 'Danger Zone'), 'Danger Zone', 'cau al títol si no queda res');
assert.strictEqual(cleanAlbumQuery('', 'Solo'), 'Solo');

const calls = [];
const movie = lang => ({
  id: 619,
  title: lang === 'es-ES' ? 'Guardaespaldas' : 'The Bodyguard',
  release_date: '1992-11-25',
  poster_path: '/bg.jpg',
  credits: {
    crew: [
      { job: 'Director', name: 'Mick Jackson' },
      { job: 'Producer', name: 'Kevin Costner' }
    ],
    cast: ['Kevin Costner', 'Whitney Houston', 'Gary Kemp', 'Bill Cobbs', 'Ralph Waite', 'Tomas Arana'].map((name, i) => ({
      name,
      character: `P${i}`
    }))
  }
});
const tv = lang => ({
  id: 1668,
  name: 'The A-Team',
  first_air_date: '1983-01-23',
  created_by: [{ name: 'Frank Lupo' }, { name: 'Stephen J. Cannell' }],
  credits: { cast: [{ name: 'George Peppard', character: 'Hannibal' }] }
});
global.fetch = async url => {
  const u = new URL(url);
  calls.push(`${u.pathname}?${u.searchParams}`);
  assert.strictEqual(u.searchParams.get('api_key'), 'k'.repeat(32));
  if (u.pathname === '/3/search/multi')
    return Response.json({
      results: [
        { id: 619, media_type: 'movie', title: 'The Bodyguard', release_date: '1992-11-25', poster_path: '/a.jpg' },
        { id: 5, media_type: 'person', name: 'Someone' },
        { id: 1668, media_type: 'tv', name: 'The A-Team', first_air_date: '1983-01-23' }
      ]
    });
  if (u.pathname === '/3/movie/619') return Response.json(movie(u.searchParams.get('language')));
  if (u.pathname === '/3/tv/1668') return Response.json(tv(u.searchParams.get('language')));
  return new Response('{}', { status: 404 });
};
(async () => {
  delete process.env.TMDB_API_KEY;
  await assert.rejects(
    () => searchTmdb('x'),
    error => error.code === 'tmdb_not_configured' && error.status === 503
  );
  process.env.TMDB_API_KEY = 'k'.repeat(32);

  const found = await searchTmdb('The Bodyguard');
  assert.deepStrictEqual(
    found.map(item => [item.type, item.tmdbId]),
    [
      ['movie', 619],
      ['series', 1668]
    ]
  );
  assert.ok(found[0].posterUrl.endsWith('/a.jpg'));
  assert.strictEqual(found[0].year, 1992);
  assert.deepStrictEqual(await searchTmdb('  '), []);

  const draftMovie = await tmdbDraft('movie', 619);
  assert.deepStrictEqual(draftMovie, {
    media_type: 'movie',
    tmdb_id: 619,
    tmdb_type: 'movie',
    title: 'The Bodyguard',
    localized_title: 'Guardaespaldas',
    poster_path: '/bg.jpg',
    release_year: 1992,
    directors: ['Mick Jackson'],
    cast: ['Kevin Costner', 'Whitney Houston', 'Gary Kemp', 'Bill Cobbs', 'Ralph Waite'].map((actor, i) => ({ actor, personaje: `P${i}` }))
  });
  const draftTv = await tmdbDraft('tv', 1668);
  assert.strictEqual(draftTv.media_type, 'series');
  assert.strictEqual(draftTv.poster_path, null, 'sense pòster a TMDB');
  assert.strictEqual(draftTv.localized_title, null, 'sense títol localitzat quan coincideix');
  assert.deepStrictEqual(draftTv.directors, ['Frank Lupo', 'Stephen J. Cannell']);
  await assert.rejects(
    () => tmdbDraft('person', 1),
    error => error.status === 400
  );
  await assert.rejects(
    () => tmdbDraft('movie', 'abc'),
    error => error.status === 400
  );
  await assert.rejects(
    () => tmdbDraft('movie', 999999),
    error => error.status === 404
  );

  global.fetch = async () => {
    throw new Error('xarxa caiguda');
  };
  await assert.rejects(
    () => searchTmdb('x'),
    error => error.code === 'tmdb_unavailable' && error.status === 502
  );
  delete process.env.TMDB_API_KEY;
  console.log('TMDB service test OK · consulta d’àlbum, cerca, esborranys de pel·lícula i sèrie, errors');
})().catch(error => {
  console.error(error);
  process.exit(1);
});
