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

import { catalog, total, validStay, runPath } from '../actors.mjs';
import { distinct, comparison, accepts } from '../listings.mjs';
import { searchKey, restore, snapshot } from '../history.mjs';

const all = catalog(city, { checkIn: '2027-03-14', checkOut: '2027-03-16' });
test('each city pairs the reviewed sale inputs with the appropriate rental operation', () => {
  const rentals = ['alquiler', 'rental', 'alquiler', 'rental', 'rental', 'rent',
    'rental', 'alquiler', 'alquiler', 'arriendo', 'rent'];
  for (const c of cities) {
    const jobs = catalog(c);
    for (const job of jobs) {
      assert.equal(job.input.maxResults ?? job.input.maxPlaces, 20);
      assert.ok(job.estimate <= CAP && !job.input.includePhones);
      if (job.layer === 'rent')
        assert.equal(job.input.operation || job.input.businessType || job.input.listingType, rentals.shift());
    }
  }
  assert.equal(rentals.length, 0);
  assert.equal(all.length, 8);
  assert.equal(all[6].input.maxPlacesPerSearch, 20);
  assert.equal(all[6].input.countryCode, 'ar');
  assert.equal(all[7].input.mode, 'search');
  assert.equal(total(all.map(j => j.estimate)), 0.33115);
  assert.throws(() => runPath(all[6], '0.11001'));
});

test('dated quotes require valid short stays and matching returned dates', () => {
  for (const dates of [['', ''], ['2027-02-29', '2027-03-02'], ['2027-02-01','2027-02-01'],
    ['2027-01-01','2027-01-29'], ['2026-01-02','2026-01-05']])
    assert.equal(validStay(...dates, '2027-01-01'), false);
  assert.ok(validStay('2027-01-02', '2027-01-29', '2027-01-01'));
  const raw = { name: 'Stay', totalPrice: 180, pricePerNight: 90, currency: 'USD',
    stayCheckIn: '2027-03-14', stayCheckOut: '2027-03-16', url: 'https://www.airbnb.com/rooms/123' };
  assert.equal(normalize(raw, all[7], city.center).price, 180);
  assert.equal(normalize({ ...raw, stayCheckOut: null }, all[7], city.center).price, null);
  assert.equal(normalize({ mapsUrl: 'https://www.google.com/url?q=x' }, all[6], city.center).url, '');
  assert.equal(accepts({ operation: 'alquiler-temporal' }, all[1]), false);
  assert.equal(accepts({ pricePeriod: 'day' }, all[1]), false);
  assert.equal(accepts({ operation: 'venta' }, all[1]), false);
});

test('keep fees and published previous prices separate from the ask and feed history', () => {
  const result = normalize({ currency: 'USD', price: 100000, maintenanceFee: 27000, maintenanceFeeCurrency: 'ARS',
    surface_covered_m2: 50, surface_total_m2: 60, price_before_drop: 110000,
    price_before_drop_currency: 'USD', locationNeighborhood: 'Palermo' }, all[4], city.center);
  assert.equal(result.pricePerM2, 2000);
  assert.equal(result.areaBasis, 'covered');
  assert.equal(result.expensesCurrency, 'ARS');
  assert.equal(result.previousPrice, 110000);
  assert.equal(result.neighborhood, 'Palermo');
  assert.equal(normalize({ previousPrice: 33 }, all[4], city.center).previousPrice, null);
  assert.equal(parse({ price: 500, currency: 'USD', coveredAreaM2: 3 }).pricePerM2, null);
  assert.equal(parse({ expensesAmount: 50, currency: 'USD' }).expensesCurrency, 'Unknown');
});

test('yield requires three identifiable comparable long-term rent ads after deduplication', () => {
  const raw = { currency: 'USD', neighborhood: 'Palermo', bedrooms: 2, coveredAreaM2: 50, price: 120000 };
  const sale = parse(raw);
  const rents = [400, 500, 750].map((price, id) => normalize({ ...raw, price, id,
    url: 'https://www.argenprop.com/home--' + id }, all[1], city.center));
  const sample = distinct([...rents, { ...rents[1], ref: '', url: rents[1].url + '?x' }, rents[2]]);
  assert.equal(sample.length, 3);
  assert.equal(comparison(sale, sample).yieldPct, 5);
  assert.equal(comparison(rents[0], sample).unitMedian, 10);
  for (const mismatch of [{ bedrooms: null }, { bedrooms: 1 }, { areaM2: 61 }, { areaBasis: 'total' },
    { neighborhood: 'Once' }, { layer: 'stay' }, { currency: 'ARS' }, { ref: '', url: '' }])
    assert.equal(comparison(sale, [{ ...rents[0], ...mismatch }, ...rents.slice(1)]).yieldPct, undefined);
});

test('saved configuration is catalog-only and comparisons omit small and unrelated groups', () => {
  const key = searchKey(city, all);
  assert.equal(restore(key).jobs.length, 8);
  assert.equal(restore(key + 'invalid'), undefined);
  assert.ok(!key.includes('2027'));
  const sample = [50, 100, 600].map(price => parse({ price, currency: 'USD', address: 'private street' }));
  const summary = snapshot([...sample, { ...sample[1], currency: 'ARS' }, { ...sample[0], layer: 'rent' }]);
  assert.deepEqual(summary.samples, [{ key: 'sale|argenprop-ar-scraper|USD', count: 3, price: 100 }]);
  assert.ok(!JSON.stringify(summary).includes('private'));
});

test('ML basic keeps card extras, separates historical scopes and preserves local rental inputs', () => {
  for (const c of cities) {
    const basic = catalog(c, { mlDetails: false }).filter(j => j.slug === 'ml-inmuebles-scraper');
    if (!basic.length) continue;
    assert.equal(basic[1].input.operation, 'alquiler');
    assert.equal(basic[0].estimate, 0.04005);
    assert.ok(basic.every(j => j.input.includeCardExtras && j.listOnly &&
      !j.input.includeDetails && !Object.hasOwn(j.input, 'includeDetailExtras')));
    const key = searchKey(c, basic);
    const detailed = catalog(c).filter(j => j.slug === basic[0].slug);
    assert.notEqual(searchKey(c, detailed), key);
    assert.deepEqual(restore(key).jobs, basic);
    const sample = job => [10, 20, 30].map(price => normalize({ price, currency: 'USD' }, job, c.center));
    assert.equal(snapshot([...sample(detailed[0]), ...sample(basic[0])]).samples.length, 2);
  }
});

test('ML previews accept only verified CDN image paths with a safe listing link', () => {
  const img = 'https://http2.mlstatic.com/D_NQ_NP_123456-MLM12345678901_012026-F-apartment.webp';
  const url = 'https://departamento.mercadolibre.com.ar/MLA-123';
  const card = img.replace('F-apartment', 'V');
  const raw = { url, listingAgeDays: 0, images: [card], allImages: [img, img, img + '?track', img + '#hash',
    img.replace('https:', 'http:'), img.replace('com/', 'com.evil/'), img.replace('com/', 'com/../'),
    img.replace('com/', 'com:443/'), img.replace('webp', 'svg'), 'https://http2.mlstatic.com/logo.jpg'] };
  const detailed = normalize(raw, all[4], city.center);
  assert.deepEqual(detailed.photos, [img, card]);
  assert.equal(detailed.listingAgeDays, 0);
  const basic = normalize(raw, catalog(city, { mlDetails: false })[4], city.center);
  assert.deepEqual(basic.photos, [card]);
  assert.equal(basic.listingAgeDays, null);
  assert.deepEqual(normalize({ ...raw, url: '' }, all[4], city.center).photos, []);
  assert.deepEqual(parse({ ...raw, url: rows[0].url }).photos, []);
});

test('reject reflected token in object keys or malformed terminal status without continuing', async t => {
  for (const data of [{ id: 'a', status: ['FAILED'] }, { id: 'a', status: 'FAILED', 'dummy-input': 1 }]) {
    const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ data }));
    await assert.rejects(search(portal, 'dummy-input', '0.11', () => {}),
      { message: 'Invalid Apify response.', canContinue: false });
    assert.equal(mock.mock.callCount(), 1);
    mock.mock.restore();
  }
});
