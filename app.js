import { cities, search, validCap, SearchError, LIMIT, CAP } from './actors.mjs';
import { normalize, filterRows, csv } from './listings.mjs';
import { showMap, showProperty } from './map.mjs';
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
const amount = row => (row.price ? row.currency + ' ' + money.format(row.price) : 'Price on request');
const short = (price, currency) => (price ? (currency === 'USD' ? '$' : '') + compact.format(price) : '—');

let rows = [],
  visible = [],
  city,
  portal,
  demo,
  bands;
const filters = ['currency', 'minPrice', 'maxPrice', 'minSize', 'minBeds'];
const panels = [...document.querySelectorAll('details')];

function priceScale() {
  const currency = $('currency').value;
  $('priceLabel').textContent = $('currency').options.length > 1 ? currency : 'Price';
  const prices = rows
    .filter(r => r.currency === currency && r.price)
    .map(r => r.price)
    .sort((a, b) => a - b);
  const legend = $('legend');
  legend.replaceChildren(element('b', currency));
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
    $('position').textContent = 'Argenprop · ' + (index + 1) + ' of ' + row.photos.length;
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
  const ref = portal.slug === 'argenprop-ar-scraper' && row.url.match(/--(\d+)\/?(?:[?#].*)?$/);
  card.append(element('div', portal.name + (ref ? ' · #' + ref[1] : ''), 'source-ref'));
  const price = element('div', '', 'property-price');
  price.append(element('strong', amount(row)));
  // The December feed reports just 3 m² for this three-bedroom apartment.
  const checkArea = demo && ref?.[1] === '20933317';
  if (demo && !checkArea && row.price && row.areaM2)
    price.append(element('span', '$' + money.format(Math.round(row.price / row.areaM2)) + '/m²'));
  const facts = details(row);
  if (row.bathrooms !== null) facts.append(icon('bath'), row.bathrooms + (row.bathrooms === 1 ? ' bath' : ' baths'));
  card.append(price, element('div', row.address, 'property-address'), facts);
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
    }
  } else {
    card.append(element('small', 'No listing link supplied'));
  }
  if (demo) card.append(element('small', '2 Dec 2026 · Ad may have changed or expired'));
  return card;
}

function property(row) {
  const tone = !row.price ? 'unknown' : row.price < bands[0] ? 'low' : row.price > bands[1] ? 'high' : 'mid';
  const record = element('button', '', 'record');
  const top = element('span', '', 'record-top');
  const price = element('span', amount(row), 'amount');
  price.prepend(element('i', '', 'dot ' + tone));
  top.append(price, details(row));
  record.append(top, element('span', (row.latitude === null ? 'List only · ' : '') + row.address, 'address'));
  const entry = element('div', '', 'listing-row');
  entry.append(record);
  if (row.url) {
    const source = element('a', portal.name, 'record-source');
    Object.assign(source, { href: row.url, target: '_blank', rel: 'noopener noreferrer' });
    source.setAttribute('aria-label', 'View ' + row.address + ' on ' + portal.name + ' in a new tab');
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
  return { row, text: short(row.price, row.currency), tone, activate };
}

function render(reset = false) {
  const values = Object.fromEntries(filters.map(k => [k, $(k).value]));
  visible = filterRows(rows, values);
  const sort = $('sort').value;
  if (sort) {
    const key = sort === 'large' ? 'areaM2' : 'price';
    const direction = sort === 'low' ? 1 : -1;
    const value = r => (r[key] === null ? Infinity : direction * r[key]);
    visible.sort((a, b) => value(a) - value(b));
  }
  panels.forEach(panel =>
    panel.classList.toggle(
      'active',
      [...panel.querySelectorAll('input,select')].some(el => el.id !== 'currency' && el.value),
    ),
  );
  $('count').textContent = visible.length + (visible.length === 1 ? ' listing' : ' listings');
  const mapped = visible.filter(r => r.latitude !== null).length;
  $('source').textContent = demo
    ? city.name + ' · 2 Dec 2026 · ' + mapped + ' approximate pins'
    : [city.name, portal.name, mapped + ' mapped'].join(' · ');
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
  filters.slice(1).forEach(id => ($(id).value = ''));
  $('currency').selectedIndex = 0;
  priceScale();
}
function load(data, fromDemo) {
  demo = fromDemo;
  city = cities[$('city').value];
  portal = city.portals[$('portal').value];
  // Keep the snapshot inside the local Buenos Aires map.
  rows = data.map(row => normalize(row, portal, city.center, demo ? 0.1 : undefined));
  const currencies = [...new Set(rows.map(r => r.currency))];
  $('currency').replaceChildren(...currencies.map(code => new Option(code, code)));
  $('currency').disabled = currencies.length < 2;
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
    $('search').classList.remove('open');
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
  link.download = 'open-lens-' + (demo ? 'demo-2026-12-02' : portal.slug) + '-' + $('currency').value + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

$('city').replaceChildren(...cities.map((city, i) => new Option(city.name, i)));
function updatePortals() {
  const portals = cities[$('city').value].portals;
  $('portal').replaceChildren(...portals.map((p, i) => new Option(p.name, i)));
  updatePortal();
}
function updatePortal() {
  $('status').textContent = '';
  $('portal').title = selectedPortal().name;
  $('setupActor').textContent = 'automatic/' + selectedPortal().slug;
}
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
  $('clear').hidden = true;
  $('status').textContent = '';
}
$('token').oninput = () => {
  $('clear').hidden = !$('token').value;
  $('status').textContent = '';
};
$('clear').onclick = forgetToken;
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

function selectedPortal() {
  return cities[$('city').value].portals[$('portal').value];
}
$('cap').value = CAP;
function reviewLimit() {
  const cap = $('cap').value;
  const valid = validCap(cap);
  const belowEstimate = valid && +cap < selectedPortal().estimate;
  $('cap').setAttribute('aria-invalid', String(!valid));
  $('start').disabled = !valid;
  $('capNote').classList.toggle('warning', !valid || belowEstimate);
  $('capNote').textContent = !valid
    ? 'Enter $0.00001 to $' + CAP + ' with up to five decimal places.'
    : belowEstimate
      ? 'Below estimate. You may pay for partial or empty results.'
      : 'This limit applies to this run only.';
}
$('cap').oninput = reviewLimit;
$('run').onclick = () => {
  if (!$('token').value.trim()) {
    $('status').textContent = 'Enter a token for a live search. The demo needs no key.';
    $('token').focus();
    return;
  }
  const p = selectedPortal();
  $('review').textContent =
    cities[$('city').value].name + ' · ' + p.name + ' · For sale · Up to ' + LIMIT + ' listings';
  $('estimate').textContent =
    'Estimated Free plan cost for ' +
    LIMIT +
    ' results: $' +
    p.estimate +
    (p.details ? ' including listing details.' : '.');
  reviewLimit();
  $('coverage').textContent = p.listOnly
    ? 'List and CSV only. This portal returns no map points.'
    : 'Only published coordinates are mapped. Some or all results may be list-only.';
  $('store').href = 'https://apify.com/automatic/' + p.slug + '/pricing';
  $('confirm').showModal();
};

$('start').onclick = async () => {
  const cap = $('cap').value;
  if (!$('confirm').open || !validCap(cap) || !$('token').value.trim()) return;
  $('confirm').close();
  const controls = ['run', 'city', 'portal', 'token', 'clear', 'demo', 'cap', 'start'];
  controls.forEach(k => ($(k).disabled = true));
  activeSearch = new AbortController();
  const { signal } = activeSearch;
  let link;
  try {
    const items = await search(selectedPortal(), $('token').value.trim(), cap, (message, runId) => {
      $('status').textContent = message;
      if (runId) {
        link = element('a', 'View run ↗');
        Object.assign(link, {
          href: 'https://console.apify.com/view/runs/' + runId,
          target: '_blank',
          rel: 'noopener noreferrer',
        });
        $('status').append(' ', link);
      }
    }, signal);
    signal.throwIfAborted();
    load(items, false);
    $('status').textContent =
      items.length +
      ' received. ' +
      ($('currency').options.length > 1 ? 'Switch currency under Price. ' : '');
    if (link) $('status').append(link);
    $('search').classList.remove('open');
  } catch (error) {
    // Never display request details, network exception messages or response content.
    const message = signal.aborted ? 'Stopped checking for results. The run may still be active.'
      : error instanceof SearchError ? error.message : 'Could not load results.';
    $('status').textContent =
      message + ' Check Apify Console before retrying.' +
      (rows.length ? ' Previous results kept.' : '');
    if (link) $('status').append(' ', link);
  } finally {
    activeSearch = null;
    controls.forEach(k => ($(k).disabled = false));
  }
};
