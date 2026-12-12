import { cities, search, validCap, SearchError, LIMIT, CAP, catalog, labels, amenities, validStay, total, runPath, ML, withMLDetails } from './actors.mjs';
import { normalize, filterRows, csv, accepts, distinct, comparison } from './listings.mjs';
import { showMap, showProperty } from './map.mjs';
import { saved, save, searchKey, snapshot, restore, remove } from './history.mjs';
import { icon } from './icons.mjs';

const $ = id => document.getElementById(id);
function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}
const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const cash = (n, currency) => currency + ' ' + money.format(n);
const amount = row => row.layer === 'place' ? row.placeName :
  row.price ? (row.range ? 'From ' : '') + cash(row.price, row.currency) :
    row.layer === 'stay' ? 'No dated total' : 'Price on request';
const housing = r => r.layer === 'sale' || r.layer === 'rent';
const title = job => job.name + ' · ' + labels[job.layer] +
  (job.slug === ML ? (job.details ? ' · Details' : ' · Basic') : '');
const prefix = { sale: 'Sale ', rent: 'Rent ', place: 'Place', stay: 'Stay ' };
const short = (price, currency) => (price ? (currency === 'USD' ? '$' : '') + compact.format(price) : '—');

let rows = [],
  visible = [],
  city,
  plan, observation, resultKey,
  demo,
  bands;
const filters = ['currency', 'minPrice', 'maxPrice', 'minSize', 'minBeds'];
const panels = [...document.querySelectorAll('.toolbar details')];

function priceScale() {
  const currency = $('currency').value;
  $('priceLabel').textContent = !demo && currency ? currency : 'Price';
  const prices = rows
    .filter(r => r.layer === 'sale' && r.currency === currency && r.price)
    .map(r => r.price)
    .sort((a, b) => a - b);
  const legend = $('legend');
  legend.replaceChildren(element('b', demo ? currency : 'Sale · ' + currency));
  legend.hidden = !prices.length;
  // Stable bands for each currency while the other filters change.
  bands = demo
    ? [150000, 300000]
    : [prices[Math.floor(prices.length / 3)], prices[Math.floor((2 * prices.length) / 3)]];
  if (!prices.length) return;
  const [a, b] = bands.map(p => short(p, currency));
  if (prices[0] === prices.at(-1)) {
    const entry = element('span', a);
    entry.prepend(element('i', '', 'dot mid'));
    legend.append(entry);
    return;
  }
  for (const [tone, label] of [
    ['low', '< ' + a],
    ['mid', a + ' – ' + b],
    ['high', '> ' + b],
  ]) {
    const entry = element('span', label);
    entry.prepend(element('i', '', 'dot ' + tone));
    legend.append(entry);
  }
}

function details(row) {
  const meta = element('span', '', 'meta');
  if (row.bedrooms !== null)
    meta.append(icon('bed'), row.bedrooms + ' bed' + (row.bedrooms === 1 ? '' : 's'));
  else if (row.rooms) meta.append(row.rooms + ' room' + (row.rooms === 1 ? '' : 's'));
  if (row.areaM2) meta.append(icon('size'), row.areaM2 + ' m²');
  return meta;
}

function showPhotos(row) {
  const gallery = $('gallery');
  let index = 0;
  const move = step => {
    index = (index + step + row.photos.length) % row.photos.length;
    $('position').textContent = (row.mlMode ? 'Mercado Libre' : row.source) + ' · ' + (index + 1) + ' of ' + row.photos.length;
    const image = element('img');
    image.referrerPolicy = 'no-referrer';
    image.alt = row.address + ' · Photo ' + (index + 1);
    image.onerror = () => image.replaceWith(element('p', 'Photo unavailable. Open the original listing to check.'));
    $('preview').replaceChildren(image);
    image.src = row.photos[index];
  };
  $('previous').hidden = $('next').hidden = row.photos.length < 2;
  $('previous').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('photoSource').href = row.url;
  gallery.onclose = () => {
    $('preview').replaceChildren();
    $('previous').onclick = $('next').onclick = null;
    $('photoSource').removeAttribute('href');
  };
  move(0);
  gallery.showModal();
}

function listingCard(row) {
  const card = element('div', '', 'property-card');
  const portal = { name: row.source, slug: row.slug };
  const ref = portal.slug === 'argenprop-ar-scraper' && row.url.match(/--(\d+)\/?(?:[?#].*)?$/);
  card.append(element('div', (demo ? '' : labels[row.layer] + ' · ') + portal.name + (ref ? ' · #' + ref[1] : ''), 'source-ref'));
  const price = element('div', '', 'property-price');
  price.append(element('strong', amount(row)));
  // The December feed reports just 3 m² for this three-bedroom apartment.
  const checkArea = demo && ref?.[1] === '20933317';
  if (demo && !checkArea && row.price && row.areaM2)
    price.append(element('span', '$' + money.format(Math.round(row.price / row.areaM2)) + '/m²'));
  if (!demo && row.pricePerM2)
    price.append(element('span', cash(row.pricePerM2, row.currency) + '/m² · ' + row.areaBasis));
  const facts = details(row);
  if (row.bathrooms !== null) facts.append(icon('bath'), row.bathrooms + (row.bathrooms === 1 ? ' bath' : ' baths'));
  card.append(price, element('div', row.address, 'property-address'), facts);
  if (!demo) {
    const note = s => card.append(element('small', s));
    if (row.listingAgeDays !== null || row.publishedAgo) {
      const age = row.listingAgeDays === null ? '' : 'approx. ' + row.listingAgeDays +
        (row.listingAgeDays === 1 ? ' day' : ' days');
      note(['Listing age', row.publishedAgo, age].filter(Boolean).join(' · '));
    }
    if (row.nearby) note('Nearby on ML · ' + row.nearby);
    if (row.layer === 'place') note(row.category);
    if (row.layer === 'stay') note(row.checkIn
      ? 'Stay total · ' + row.checkIn + ' – ' + row.checkOut + ' · 2 adults' +
        (row.nightly ? ' · ' + cash(row.nightly, row.currency) + '/night' : '')
      : 'No matching dates supplied. Check the original listing.');
    if (row.layer === 'rent') note('Long-term asking rent · monthly assumed');
    if (row.expenses) note('Expenses · ' + cash(row.expenses, row.expensesCurrency));
    if (row.previousPrice) note('Previous asking price · ' + cash(row.previousPrice, row.previousCurrency));
    if (row.neighborhood && housing(row)) {
      const stats = row.stats;
      note(row.neighborhood + (stats.count ? ' · Median ' + cash(stats.unitMedian, row.currency) +
        '/m² · ' + stats.count + ' ' + labels[row.layer].toLowerCase() + ' ads · ' + row.areaBasis : ' · Too few similar ads for a median'));
      if (stats.rentCount) note('Gross asking yield ' + stats.yieldPct.toFixed(2) + '% · ' +
        cash(stats.rent, row.currency) + ' median × 12 ÷ ask · ' + stats.rentCount +
        ' local rents assumed monthly, same beds, area ±20%. Before costs and vacancy.');
      else if (row.layer === 'sale' && rows.some(r => r.layer === 'rent')) note('Insufficient comparable rents for a yield.');
    }
  }
  if (checkArea) card.append(element('small', 'Unusual area reported. Verify on Argenprop.'));
  if (row.latitude === null) card.append(element('small', 'No usable map point'));
  if (row.url) {
    const link = element('a', 'View on ' + portal.name, 'ad-link');
    Object.assign(link, { href: row.url, target: '_blank', rel: 'noopener noreferrer' });
    link.append(icon('external'));
    card.append(link);
    if (row.photos.length) {
      const photos = element('button', 'Show photos (' + row.photos.length + ')', 'photo-link');
      photos.onclick = () => showPhotos(row);
      card.append(photos);
      if (row.mlMode) card.append(element('small', 'Loads from Mercado Libre, which sees your IP.'));
    }
  } else {
    card.append(element('small', 'No listing link supplied'));
  }
  if (demo) card.append(element('small', '2 Dec 2026 · Ad may have changed or expired'));
  return card;
}

function property(row) {
  const tone = row.layer !== 'sale' ? row.layer : !row.price ? 'unknown' : row.price < bands[0] ? 'low' : row.price > bands[1] ? 'high' : 'mid';
  const record = element('button', '', 'record');
  if (!demo) {
    const extra = row.layer === 'stay' ? 'stay total' : row.layer === 'place' ? row.category :
      row.layer === 'rent' ? 'monthly assumed' : row.stats.yieldPct ? row.stats.yieldPct.toFixed(2) + '% gross asking yield' : '';
    record.append(element('span', [labels[row.layer], row.source, extra].filter(Boolean).join(' · '), 'row-kind'));
  }
  const top = element('span', '', 'record-top');
  const price = element('span', amount(row), 'amount');
  price.prepend(element('i', '', 'dot ' + tone));
  top.append(price, details(row));
  record.append(top, element('span', (row.latitude === null ? 'List only · ' : '') + row.address, 'address'));
  const entry = element('div', '', 'listing-row');
  entry.append(record);
  if (row.url) {
    const source = element('a', row.source.split(' · ')[0], 'record-source');
    Object.assign(source, { href: row.url, target: '_blank', rel: 'noopener noreferrer' });
    source.setAttribute('aria-label', 'View ' + row.address + ' on ' + row.source + ' in a new tab');
    source.append(icon('external'));
    entry.append(source);
  }
  $('list').append(entry);
  function activate() {
    showProperty(row, listingCard(row));
    record.classList.add('selected');
    record.scrollIntoView({ block: 'nearest' });
  }
  record.onclick = activate;
  // Leaflet accepts HTML here. Use fixed labels and formatted numbers only.
  const label = row.layer === 'place' ? '' : (row.layer === 'stay' && row.price && row.currency !== 'USD'
    ? row.currency + ' ' : '') + short(row.price, row.currency);
  return { row, text: (demo ? '' : prefix[row.layer]) + label, tone, activate };
}

function render(reset = false) {
  const values = Object.fromEntries(filters.map(k => [k, $(k).value]));
  const included = new Set([...$('sources').querySelectorAll(':checked')].map(el => el.value));
  const subset = rows.filter(r => demo || included.has(r.layer + '-' + r.slug));
  const homes = subset.filter(housing);
  const matches = filterRows(homes, values);
  visible = [...matches, ...subset.filter(r => !housing(r))];
  for (const button of $('currencyButtons').children) {
    const active = button.value === values.currency;
    // Show what a switch would reveal. Price limits reset across currencies.
    const n = active ? matches.length : filterRows(homes, {
      currency: button.value, minSize: values.minSize, minBeds: values.minBeds,
    }).length;
    button.textContent = button.value + ' ' + n;
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', button.value + ' ' + n + (n === 1 ? ' housing ad' : ' housing ads'));
  }
  $('filter').textContent = 'Layers & sources' + (included.size < $('sources').childElementCount ? ' · filtered' : '');
  if (!demo) $('legend').hidden = !visible.some(r => r.layer === 'sale' && r.price);
  const sort = $('sort').value;
  if (sort) {
    const key = sort === 'large' ? 'areaM2' : 'price';
    const direction = sort === 'low' ? 1 : -1;
    const value = r => (r[key] === null ? Infinity : direction * r[key]);
    visible.sort((a, b) => a.layer.localeCompare(b.layer) || a.currency.localeCompare(b.currency) || value(a) - value(b));
  }
  panels.forEach(panel =>
    panel.classList.toggle(
      'active',
      [...panel.querySelectorAll('input,select')].some(el => el.id !== 'currency' && el.value),
    ),
  );
  $('count').textContent = visible.length + (demo ? (visible.length === 1 ? ' listing' : ' listings') : (visible.length === 1 ? ' result' : ' results'));
  const mapped = visible.filter(r => r.latitude !== null).length;
  $('source').textContent = demo
    ? city.name + ' · 2 Dec 2026 · ' + mapped + ' approximate pins'
    : [city.name, new Set(visible.filter(r => r.latitude !== null).map(r => [r.latitude,r.longitude].join(','))).size +
      ' map points', ...Object.entries(labels).flatMap(([key, label]) => {
        const n = visible.filter(r => r.layer === key).length;
        return n ? [n + ' ' + label.toLowerCase()] : [];
      })].join(' · ');
  $('noPoints').hidden = mapped > 0;
  $('noPoints').textContent = visible.length
    ? 'No map points available. Browse the list or export CSV.'
    : rows.length
      ? 'No listings match these filters.'
      : 'No listings returned.';
  $('download').disabled = !visible.length;
  $('list').replaceChildren();
  $('list').scrollTop = 0;
  if (!visible.length) {
    const empty = element(
      'div',
      rows.length ? 'No listings match your filters.' : 'The Actor returned no listings.',
      'empty',
    );
    if (rows.length) {
      const reset = element('button', 'Clear filters', 'text');
      reset.onclick = () => {
        clearFilters();
        render(true);
      };
      empty.append(reset);
    }
    $('list').append(empty);
  }
  showMap(visible.map(property), city, demo, reset);
}

function clearFilters() {
  $('sources').querySelectorAll('input').forEach(el => el.checked = true);
  filters.slice(1).forEach(id => ($(id).value = ''));
  $('currency').selectedIndex = 0;
  priceScale();
}
function load(data, fromDemo, complete = true) {
  demo = fromDemo;
  city = cities[$('city').value];
  rows = demo ? data.map(row => normalize(row, city.portals[0], city.center, 0.1)) : distinct(data);
  if (!demo) for (const row of rows) row.stats = comparison(row, rows);
  observation = !demo && complete ? snapshot(rows) : null;
  resultKey = demo ? null : searchKey(city, plan);
  $('tools').hidden = $('toggleSearch').hidden = demo;
  compactSearch(!demo && complete);
  $('compare').textContent = complete ? 'Compare & save' : 'Partial results';
  $('sources').replaceChildren();
  if (!demo) for (const job of plan) {
    const label = element('label', '', 'choice');
    const box = element('input');
    const group = rows.filter(r => r.layer === job.layer && r.slug === job.slug);
    const codes = [...new Set(group.map(r => r.currency).filter(Boolean))];
    Object.assign(box, { type: 'checkbox', checked: true, value: job.key });
    box.onchange = () => render(true);
    label.append(box, title(job) + ' (' + [group.length, ...codes].join(' · ') + ')');
    $('sources').append(label);
  }
  const currencies = [...new Set(rows.filter(housing).map(r => r.currency))];
  for (const panel of panels) panel.hidden = !currencies.length;
  $('sort').hidden = !currencies.length;
  $('currency').replaceChildren(...currencies.map(code => new Option(code, code)));
  $('currency').disabled = currencies.length < 2;
  $('currencySwitch').hidden = demo || currencies.length < 2;
  $('currencyButtons').replaceChildren();
  if (!$('currencySwitch').hidden) for (const code of currencies) {
    const button = element('button');
    button.value = code;
    button.onclick = () => {
      if ($('currency').value === code) return;
      $('currency').value = code;
      $('currency').dispatchEvent(new Event('input'));
    };
    $('currencyButtons').append(button);
  }
  setSetupOpen(false);
  document.body.classList.remove('welcome');
  $('searchTitle').textContent = 'Property search';
  $('mode').hidden = false;
  $('demo').textContent = 'Return to demo';
  $('mode').textContent = demo ? 'Demo mode' : 'Live results';
  $('mode').classList.toggle('live', !demo);
  $('demo').hidden = demo;
  $('sort').value = '';
  clearFilters();
  render(true);
}

function closePanels(except) {
  panels.forEach(panel => {
    if (panel !== except) panel.open = false;
  });
}
document.addEventListener('click', event => closePanels(event.target.closest('details')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
    closePanels();
    if (!activeSearch) $('search').classList.remove('open');
  }
});
panels.forEach(panel => {
  panel.querySelector('button').onclick = () => {
    panel.querySelectorAll('input, select:not(#currency)').forEach(el => (el.value = ''));
    panel.open = false;
    render();
  };
});
$('sort').onchange = () => render();
filters.forEach(
  id =>
    ($(id).oninput = () => {
      if (id === 'currency') {
        $('minPrice').value = $('maxPrice').value = '';
        priceScale();
      }
      render(id === 'currency');
    }),
);
$('download').onclick = () => {
  const link = element('a');
  link.href = URL.createObjectURL(new Blob(['\uFEFF', csv(visible)], { type: 'text/csv;charset=utf-8' }));
  link.download = 'open-lens-' + (demo ? 'demo-2026-12-02' : city.code) + '-' + $('currency').value + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

$('city').replaceChildren(...cities.map((city, i) => new Option(city.name, i)));
function updatePortals() {
  const portals = cities[$('city').value].portals;
  $('portal').replaceChildren(...portals.map((p, i) => new Option(p.name, i)));
  const custom = new Option('Custom layers', 'custom');
  custom.disabled = true;
  $('portal').append(custom);
  updatePortal();
}
const chosenCity = () => cities[$('city').value];
function updatePortal() {
  setPlan([catalog(chosenCity())[Number($('portal').value) * 2]]);
}

function mlCost(job) {
  const basic = withMLDetails(job, false).estimate, full = withMLDetails(job, true).estimate;
  return 'Per ' + LIMIT + ' ML ads · $' + full + ' with details or $' + basic + ' list only. ' +
    'The extra $' + (full - basic).toFixed(2) + ' per run adds available pins, nearby amenities, fees, age and gallery. ' +
    'Applies to sale and rent. Google Maps runs separately.';
}

function setPlan(jobs) {
  plan = jobs;
  const ml = jobs.find(j => j.slug === ML);
  $('mlOption').hidden = !ml;
  $('mlDetails').checked = ml?.details ?? true;
  $('mlCost').textContent = ml ? mlCost(ml) : '';
  const single = jobs.length === 1 && jobs[0].layer === 'sale';
  $('portal').value = single ? chosenCity().portals.findIndex(p => p.slug === jobs[0].slug) : 'custom';
  $('portal').title = jobs.map(title).join(', ');
  $('choose').textContent = single ? '+ Sources & layers' : 'Edit ' + jobs.length + (jobs.length > 1 ? ' layers' : ' layer');
  $('selection').textContent = single ? '' : jobs.map(title).join(' · ');
  $('setupActor').textContent = [...new Set(jobs.map(j => 'automatic/' + j.slug))].join(', ');
  $('status').replaceChildren();
}

$('mlDetails').onchange = () => setPlan(plan.map(j => withMLDetails(j, $('mlDetails').checked)));
$('amenity').replaceChildren(...amenities.map(s => new Option(s, s)));
$('choose').onclick = () => {
  const city = chosenCity();
  $('scope').textContent = city.name + ' · Up to ' + LIMIT + ' rows per selection';
  $('matrix').replaceChildren(element('b', 'Portal'), element('b', 'Sale'), element('b', 'Rent'));
  for (const job of catalog(city).filter(housing)) {
    if (job.layer === 'sale') $('matrix').append(element('span', job.name));
    const box = element('input');
    Object.assign(box, { type: 'checkbox', value: job.key, checked: plan.some(p => p.key === job.key) });
    box.setAttribute('aria-label', title(job));
    $('matrix').append(box);
  }
  $('layerMLDetails').checked = $('mlDetails').checked;
  const place = plan.find(p => p.layer === 'place'), stay = plan.find(p => p.layer === 'stay');
  $('place').checked = !!place;
  $('amenity').value = place?.input.searchQueries[0] || amenities[0];
  $('stay').checked = !!stay;
  $('arrival').min = new Date().toISOString().slice(0, 10);
  $('arrival').value = stay?.input.checkIn || '';
  $('departure').value = stay?.input.checkOut || '';
  draft();
  $('layers').showModal();
};
function draft() {
  $('dates').hidden = !$('stay').checked;
  $('placeOptions').hidden = !$('place').checked;
  const options = { mlDetails: $('layerMLDetails').checked, amenity: $('amenity').value, checkIn: $('arrival').value, checkOut: $('departure').value };
  $('departure').min = options.checkIn || $('arrival').min;
  const keys = [...$('matrix').querySelectorAll(':checked')].map(el => el.value);
  const jobs = catalog(chosenCity(), options).filter(p => housing(p) ? keys.includes(p.key) : $(p.layer).checked);
  const ml = jobs.find(j => j.slug === ML);
  $('layerMLOption').hidden = !ml;
  $('layerMLCost').textContent = ml ? mlCost(ml) : '';
  const invalid = $('stay').checked && !validStay(options.checkIn, options.checkOut);
  $('apply').disabled = !jobs.length || invalid;
  $('planNote').textContent = invalid ? 'Choose 1–27 nights starting today (UTC) or later.' :
    !jobs.length ? 'Choose at least one layer.' : jobs.length + (jobs.length === 1 ? ' run' : ' runs') +
      ' · ' + budget(jobs.map(j => j.estimate)) + ' estimated, plus reads';
  return jobs;
}
$('layers').oninput = draft;
$('apply').onclick = () => {
  const jobs = draft();
  if ($('apply').disabled) return;
  setPlan(jobs);
  $('layers').close();
};
$('filter').onclick = () => $('visibility').showModal();
$('all').onclick = () => { clearFilters(); render(true); };

$('city').onchange = updatePortals;
$('portal').onchange = updatePortal;
function setSetupOpen(open) {
  $('steps').hidden = !open;
  $('setup').setAttribute('aria-expanded', String(open));
}
$('setup').onclick = () => setSetupOpen($('steps').hidden);
$('backToToken').onclick = () => {
  setSetupOpen(false);
  $('token').focus();
};
$('help').onclick = () => $('about').showModal();
$('unmapped').onclose = () => document.querySelector('.record.selected')?.classList.remove('selected');
$('openSearch').onclick = () => $('search').classList.add('open');
$('closeSearch').onclick = () => $('search').classList.remove('open');
document
  .querySelectorAll('.dismiss')
  .forEach(button => (button.onclick = () => button.closest('dialog').close()));
let activeSearch;
function forgetToken() {
  activeSearch?.abort();
  $('confirm').close();
  $('token').value = '';
  $('clear').hidden = $('quickClear').hidden = true;
  $('status').textContent = '';
}
$('token').oninput = () => {
  $('clear').hidden = !$('token').value;
  $('status').textContent = '';
};
function compactSearch(hide) {
  $('search').classList.toggle('compact', hide);
  $('toggleSearch').setAttribute('aria-expanded', String(!hide));
  $('toggleSearch').textContent = hide ? 'Edit search' : 'Hide form';
  $('quickClear').hidden = !hide || !$('token').value;
}
$('toggleSearch').onclick = () => compactSearch(!$('search').classList.contains('compact'));
$('quickClear').onclick = $('clear').onclick = forgetToken;
window.addEventListener('pagehide', forgetToken);
window.addEventListener('pageshow', event => {
  if (event.persisted && $('token').value) forgetToken();
});

$('demo').onclick = async () => {
  $('demo').disabled = $('run').disabled = true;
  let fixture;
  try {
    const response = await fetch('./demo.json');
    if (!response.ok) throw new Error();
    fixture = await response.json();
  } catch {
    $('status').textContent = 'Could not load sample listings. Please try again.';
    return;
  } finally {
    $('demo').disabled = $('run').disabled = false;
  }
  forgetToken();
  $('city').value = '0';
  updatePortals();
  $('status').textContent = '';
  $('search').classList.remove('open');
  load(fixture, true);
};
updatePortals();

function describe(key) {
  const { city, jobs, amenity } = restore(key);
  return [city.name, ...jobs.map(title), amenity].filter(Boolean).join(' · ');
}

function samples(parent, current, previous) {
  const date = s => new Date(s.time).toLocaleString();
  parent.append(element('p', date(current) + (previous ? ' vs ' + date(previous) : ''), 'hint'));
  if (!current.samples.length) parent.append(element('p', 'No qualifying samples.'));
  for (const g of current.samples) {
    const [layer, slug, currency] = g.key.split('|');
    const source = cities.flatMap(c => c.portals).find(p => p.slug === slug);
    const prev = previous?.samples.find(p => p.key === g.key);
    const change = prev ? (g.price / prev.price - 1) * 100 : null;
    parent.append(element('p', source.name + ' · ' + labels[layer] + ' · ' + cash(g.price, currency) +
      ' (' + g.count + ' ads)' + (prev ? ' vs ' + cash(prev.price, currency) + ' (' + prev.count +
      ' ads) · ' + (change > 0 ? '+' : '') + change.toFixed(1) + '%' : '')));
  }
}

function storageAction(fn) {
  try { fn(); }
  catch { $('historyNote').textContent = 'Browser storage unavailable. You can still search without saving.'; }
}

function library(current) {
  const body = $('observations');
  body.replaceChildren();
  $('historyNote').textContent = '';
  $('historyTitle').textContent = current ? 'Compare asking prices' : 'Saved searches';
  $('clearSaved').hidden = current;
  if (!$('history').open) $('history').showModal();
  body.append(element('p', 'Medians by portal, operation and currency for 3+ priced ads across the full search. Samples change. Differences can reflect different homes or duplicate ads.'));
  if (current && !observation) {
    body.append(element('p', 'Partial run. Only complete searches can be compared or saved.'));
    return;
  }
  storageAction(() => {
    const entries = saved();
    if (current) {
      const history = entries.find(e => e.key === resultKey)?.history || [];
      body.append(element('b', describe(resultKey)));
      samples(body, observation, history.find(s => s.time !== observation.time));
      const button = element('button', 'Save this snapshot', 'primary');
      if (history.some(s => s.time === observation.time)) {
        button.textContent = 'Snapshot saved';
        button.disabled = true;
      }
      button.onclick = () => storageAction(() => {
        if (save(resultKey, observation)) library(true);
        else $('historyNote').textContent = 'Delete a saved search first. Space for 12 searches.';
      });
      body.append(button);
      return;
    }
    if (!entries.length) body.append(element('p', 'After a live search, choose Compare & save to keep a snapshot.'));
    $('clearSaved').hidden = !entries.length;
    for (const { key, history } of entries) {
      const item = element('section', '', 'saved');
      item.append(element('b', describe(key)));
      samples(item, history[0], history[1]);
      if (history.length > 2) {
        const older = element('details');
        older.append(element('summary', 'Earlier snapshots ▾'));
        history.slice(2).forEach(s => samples(older, s));
        item.append(older);
      }
      const recall = element('button', 'Restore search', 'text');
      recall.onclick = () => {
        const preset = restore(key);
        $('city').value = cities.indexOf(preset.city);
        updatePortals();
        setPlan(preset.jobs);
        $('history').close();
        $('choose').click();
      };
      const del = element('button', 'Delete', 'text');
      del.onclick = () => storageAction(() => { remove(key); library(false); });
      const line = element('div', '', 'line');
      line.append(recall, del);
      item.append(line);
      body.append(item);
    }
  });
}

$('compare').onclick = () => library(true);
$('library').onclick = () => library(false);
$('clearSaved').onclick = () => storageAction(() => { remove(); library(false); });

function budget(amounts) {
  const usd = total(amounts);
  return '$' + usd + ' (' + +(usd * 20).toFixed(4) + '% of $5)';
}

let reviewed, displayedCaps, singleCap = String(CAP);
function reviewLimit() {
  let below = false;
  const caps = reviewed.map(({ job, input, preview }) => {
    const cap = input.value;
    const valid = validCap(cap);
    input.setAttribute('aria-invalid', String(!valid));
    if (valid && +cap < job.estimate) below = true;
    preview.textContent = valid ? 'POST https://api.apify.com/v2/' + runPath(job, cap) +
      '\n\n' + JSON.stringify(job.input, null, 2) : 'Fix charge limit to preview request.';
    return cap;
  });
  const valid = caps.every(validCap);
  $('maximum').textContent = valid ? 'Maximum for all runs · ' + budget(caps) : 'Check run limits';
  $('start').disabled = !valid;
  $('capNote').classList.toggle('warning', !valid || below);
  $('capNote').textContent = !valid
    ? 'Enter $0.00001 to $' + CAP + ' with up to five decimal places.'
    : below ? 'Below estimate. You may pay for partial or empty results.'
    : 'Each run has its own limit. Unused amounts are never reassigned.';
  displayedCaps = caps;
}

function charge(job, i) {
  const section = element('section', '', 'charge');
  const input = element('input');
  const basicML = job.slug === ML && !job.details;
  const initial = basicML && validCap(singleCap) ? String(Math.min(+singleCap, job.estimate)) : singleCap;
  Object.assign(input, { id: i ? 'cap' + i : 'cap', inputMode: 'decimal', autocomplete: 'off',
    value: plan.length === 1 ? initial : String(job.estimate) });
  input.setAttribute('aria-describedby', 'capNote');
  input.oninput = () => {
    if (plan.length === 1) singleCap = input.value;
    reviewLimit();
  };
  const label = element('label', title(job) + ' · $' + job.estimate + ' est.' + (job.details && job.slug !== ML ? ' incl. details' : ''));
  label.htmlFor = input.id;
  const field = element('div', '', 'field');
  field.append(element('span', 'Cap USD'), input);
  const store = element('a', 'Store pricing ↗');
  Object.assign(store, { href: 'https://apify.com/automatic/' + job.slug + '/pricing',
    target: '_blank', rel: 'noopener noreferrer' });
  const details = element('details'), preview = element('pre');
  details.append(element('summary', 'Request ▾'), preview);
  section.append(label, field, store, details);
  $('charges').append(section);
  return { job, input, preview };
}

$('run').onclick = () => {
  if (!$('token').value.trim()) {
    $('status').textContent = 'Enter a token for a live search. The demo needs no key.';
    $('token').focus();
    return;
  }
  // A restored checkbox can change without an input event.
  setPlan(plan.map(j => withMLDetails(j, $('mlDetails').checked)));
  const stay = plan.find(p => p.layer === 'stay');
  if (stay && !validStay(stay.input.checkIn, stay.input.checkOut)) {
    $('choose').click();
    return;
  }
  $('review').textContent = chosenCity().name + ' · Up to ' + LIMIT + ' rows per run' +
    (stay ? ' · Airbnb for two, ' + stay.input.checkIn + ' – ' + stay.input.checkOut : '') +
    (plan.find(j => j.layer === 'place') ? ' · ' + plan.find(j => j.layer === 'place').input.searchQueries[0] : '');
  $('estimate').textContent = 'Free plan estimate · ' + budget(plan.map(p => p.estimate)) + ' plus dataset reads';
  $('charges').replaceChildren();
  reviewed = plan.map(charge);
  reviewLimit();
  const listOnly = [...new Set(plan.filter(p => p.listOnly).map(p => p.name))];
  $('coverage').textContent = listOnly.length
    ? 'List and CSV only · ' + listOnly.join(', ') + '. No pins for these sources.'
    : 'Only published coordinates are mapped. Some or all results may be list-only.';
  $('start').textContent = plan.length === 1 ? 'Start paid run' : 'Start ' + plan.length + ' paid runs';
  $('confirm').showModal();
  $('confirm').scrollTop = 0;
};

$('stop').onclick = () => activeSearch?.abort();
$('start').onclick = async () => {
  if (!$('confirm').open || activeSearch || !$('token').value.trim()) return;
  // Browser form restoration can replace field values without firing input.
  // Require a new confirmation if anything differs from the displayed total.
  if (reviewed.some(({ input }, i) => input.value !== displayedCaps[i])) {
    reviewLimit();
    $('capNote').textContent = 'Limits changed. Review the updated maximum and confirm again.';
    $('maximum').scrollIntoView({ block: 'center' });
    return;
  }
  const caps = displayedCaps;
  if (!caps.every(validCap)) return;
  $('confirm').close();
  const controls = ['run', 'city', 'portal', 'token', 'clear', 'demo', 'choose', 'library', 'compare', 'closeSearch', 'toggleSearch', 'mlDetails'];
  controls.forEach(k => ($(k).disabled = true));
  activeSearch = new AbortController();
  const { signal } = activeSearch;
  const results = [], notes = [], links = [];
  let completed = 0, attempted = 0;
  compactSearch(false);
  $('stop').hidden = false;
  setSetupOpen(false);
  $('stop').scrollIntoView({ block: 'center' });
  try {
    for (const [i, { job }] of reviewed.entries()) {
      if (signal.aborted) break;
      attempted++;
      let link;
      const progress = (message, runId) => {
        if (signal.aborted) return;
        $('status').textContent = (i + 1) + '/' + reviewed.length + ' · ' + title(job) + ' · ' + message +
          ' Caps so far ' + budget(caps.slice(0, i + 1)) + '. ';
        if (runId && !link) {
          link = element('a', reviewed.length === 1 ? 'View run ↗' : title(job) + ' ↗');
          Object.assign(link, { href: 'https://console.apify.com/view/runs/' + runId,
            target: '_blank', rel: 'noopener noreferrer' });
          links.push(link);
        }
        if (link) $('status').append(link);
      };
      try {
        const items = await search(job, $('token').value.trim(), caps[i], progress, signal);
        signal.throwIfAborted();
        const usable = items.filter(row => accepts(row, job));
        results.push(...usable.map(row => normalize(row, job, chosenCity().center)));
        if (items.length > usable.length) notes.push(title(job) + ' · ' + (items.length - usable.length) + ' incompatible rows omitted.');
        completed++;
      } catch (error) {
        if (signal.aborted) break;
        const message = error instanceof SearchError ? error.message : 'Could not load results.';
        notes.push(title(job) + ' · ' + message);
        // Only continue after a known terminal Actor failure. An ambiguous start
        // or transport/account error stops the queue to avoid compounding costs.
        if (!(error instanceof SearchError && error.canContinue)) break;
      }
    }
    const complete = completed === reviewed.length && !signal.aborted;
    if (completed) {
      load(results, false, complete);
      if (complete) $('search').classList.remove('open');
    }
    if (signal.aborted) notes.push('Stopped checking for results. The run may still be active.');
    if (!complete) notes.push('Check Apify Console before retrying.' + (!completed && rows.length ? ' Previous results kept.' : ''));
    $('status').textContent = completed + '/' + reviewed.length + ' loaded · run limits ' +
      budget(caps.slice(0, attempted)) + ' plus reads. ' +
      (completed && $('currency').options.length > 1 ? 'Switch housing currency for free. ' : '') + notes.join(' ');
    links.forEach(link => $('status').append(' ', link));
  } finally {
    activeSearch = null;
    $('stop').hidden = true;
    controls.forEach(k => ($(k).disabled = false));
  }
};
