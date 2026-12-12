import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cities, CAP, LIMIT, search } from '../actors.mjs';
import { normalize, filterRows, csv } from '../listings.mjs';

const city = cities[0];
const portal = city.portals[0];
const parse = row => normalize(row, portal, city.center, 0.1);
const rows = JSON.parse(readFileSync(new URL('../demo.json', import.meta.url))).map(parse);

test('dated sample links each original ad and maps only approximate locations', () => {
  assert.equal(rows.length, 40);
  for (const row of rows) {
    for (const n of [row.latitude, row.longitude]) {
      if (n !== null) assert.equal(n, Number(n.toFixed(2)));
    }
  }
  assert.equal(parse({ latitude: -37, longitude: -58.42 }).latitude, null);
  assert.equal(rows.filter(row => row.latitude !== null).length, 38);
  assert.equal(new Set(rows.map(row => row.url)).size, 40);
  for (const row of rows) {
    assert.match(row.url, /^https:\/\/www\.argenprop\.com\/departamento-en-venta-[a-z0-9-]+--\d+$/);
    assert.ok(row.bathrooms > 0);
    assert.deepEqual(row.photos, []);
  }
  assert.equal(rows[0].url, 'https://www.argenprop.com/departamento-en-venta-en-belgrano-2-ambientes--19556558');
  assert.equal(parse({ latitude: '', longitude: null }).latitude, null);
});

test('portal surface fields prefer covered or usable area over total area', () => {
  for (const key of ['coveredAreaM2', 'usableAreaM2', 'areaM2', 'sizeM2', 'surface_covered_m2']) {
    assert.equal(parse({ [key]: '52.5', totalAreaM2: 90 }).areaM2, 52.5);
  }
  assert.equal(parse({ surface_total_m2: 49 }).areaM2, 49);
  assert.equal(parse({ price: 'Call' }).price, null);
});

test('links must be HTTPS and on a portal domain', () => {
  for (const url of [
    'javascript:alert(1)',
    'https://argenprop.com.example.org',
    'https://example.org@argenprop.com',
    'http://www.argenprop.com',
    'https://badargenprop.com',
  ])
    assert.equal(parse({ url }).url, '');
});

test('budget, currency, area and bedroom constraints are inclusive and exclude unknown values', () => {
  const match = rows[0];
  const options = { currency: 'USD', minPrice: match.price, maxPrice: match.price, minSize: match.areaM2, minBeds: match.bedrooms };
  assert.deepEqual(
    filterRows([...rows, { ...match, currency: 'ARS' }, { ...match, bedrooms: null }], options),
    [match],
  );
  assert.deepEqual(filterRows([parse({})], { maxPrice: 10 }), []);
});

test('CSV escapes formula prefixes, quotes and commas, retaining negative numeric coordinates', () => {
  const data = csv([{ ...rows[0], address: ' =1,"two"' }]);
  assert.ok(data.includes('"' + "' =1," + '""two"""'));
  assert.ok(data.includes('"-34.56"'));
  assert.ok(!data.includes('undefined'));
});

test('every configured search fits the requested USD cap at the recorded rates', () => {
  for (const preset of cities.flatMap(c => c.portals)) {
    assert.equal(preset.input.maxResults, LIMIT);
    assert.ok(preset.estimate > 0 && preset.estimate <= CAP);
    assert.ok(!preset.input.includePhones);
  }
});

test('a failed start never retries or echoes the API body', async t => {
  const mock = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('private response', { status: 401 }),
  );
  await assert.rejects(
    search(portal, 'dummy', '0.11', () => {}),
    { message: 'Check your Apify token.' },
  );
  assert.equal(mock.mock.callCount(), 1);
});

test('malformed dataset ids cannot change the destination', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      data: { id: 'one', status: 'SUCCEEDED', defaultDatasetId: '../other' },
    }),
  );
  await assert.rejects(
    search(portal, 'dummy', '0.11', () => {}),
    /Invalid Apify/,
  );
  assert.equal(mock.mock.callCount(), 1);
});

test('reject reflected credentials and malformed JSON without exposing the response', async t => {
  for (const body of [
    '{"data":{"id":"dummy-input","status":"RUNNING"}}',
    'dummy-input',
    '[{"address":"prefix dummy-input suffix"}]',
  ]) {
    const mock = t.mock.method(globalThis, 'fetch', async () => new Response(body));
    await assert.rejects(search(portal, 'dummy-input', '0.11', () => {}), { message: 'Invalid Apify response.' });
    assert.equal(mock.mock.callCount(), 1);
    mock.mock.restore();
  }
});

test('invalid caps cannot start a run or fall back to the default', async t => {
  const mock = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'));
  for (const cap of [undefined, '', '0', '-0.01', '0.000001', '0.11001', '0.1&x=y', '1e-2', 'NaN']) {
    await assert.rejects(search(portal, 'dummy', cap, () => {}), /Invalid run charge limit/);
  }
  assert.equal(mock.mock.callCount(), 0);
});

test('send the exact reviewed limit to Apify with no cookies, referrer or redirect', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 402 }));
  for (const cap of ['0.00001', '0.10005', '0.11']) {
    await assert.rejects(search(portal, 'dummy', cap, () => {}), /credit/);
    const [url, options] = mock.mock.calls.at(-1).arguments;
    assert.equal(new URL(url).searchParams.get('maxTotalChargeUsd'), cap);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.equal(options.cache, 'no-store');
  }
});

test('only recognized Argenprop listing thumbnails survive normalization', () => {
  const url = rows[0].url;
  const photo = 'https://www.argenprop.com/static-content/123/abc-def_u_small.jpg';
  const photos = [photo, photo, 'https://evil.example/image.jpg', photo + '?id=1',
    photo.replace('https:', 'http:'), photo.replace('123/', '../'), null];
  assert.deepEqual(parse({ url, photos }).photos, [photo]);
  assert.deepEqual(parse({ photos }).photos, []);
  assert.deepEqual(parse({ url, photos: 'not an array' }).photos, []);
  assert.deepEqual(normalize({ url, photos }, city.portals[1], city.center).photos, []);
});
