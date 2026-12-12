import { amenities, catalog, cities, ML } from './actors.mjs';
import { median } from './listings.mjs';

const storageKey = 'open-lens.searches.v1';

// Use a fixed catalog for all saved controls. Never persist inputs, travel dates,
// URLs, individual listings, arbitrary text, run IDs or credentials.
export function searchKey(city, jobs) {
  const place = jobs.find(j => j.layer === 'place');
  // Existing v1 ML searches always used details. Only basic plans need a marker.
  const mode = jobs.some(j => j.slug === ML && !j.details) ? ['ml-basic'] : [];
  return [city.code, ...mode, ...jobs.map(j => j.key), place ? amenities.indexOf(place.input.searchQueries[0]) : ''].join('|');
}

export function restore(key) {
  if (typeof key !== 'string') return;
  const [code, ...keys] = key.split('|');
  const city = cities.find(c => c.code === code);
  const amenity = amenities[keys.pop()];
  if (!city) return;
  const jobs = catalog(city, { amenity, mlDetails: !keys.includes('ml-basic') }).filter(j => keys.includes(j.key));
  if (jobs.length && key === searchKey(city, jobs)) return { city, jobs, amenity };
}

// Compare complete, unfiltered runs for the same preset only. Keep currencies,
// operations and portals separate. Suppress small samples and travel quotes.
export function snapshot(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (!['sale', 'rent'].includes(r.layer) || r.range || !r.price || r.currency === 'Unknown') continue;
    const key = [r.layer, r.slug, r.currency, ...(r.mlMode === 'basic' ? ['basic'] : [])].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r.price);
  }
  return { time: Date.now(), samples: [...groups].filter(([, prices]) => prices.length >= 3)
    .map(([key, prices]) => ({ key, count: prices.length, price: median(prices) })) };
}

function validSnapshot(s, jobs) {
  return Number.isSafeInteger(s?.time) && s.time > 0 && s.time <= 8640000000000000 &&
    Array.isArray(s.samples) && s.samples.every(g => {
      if (!Number.isFinite(g?.price) || g.price <= 0 || !Number.isInteger(g.count) ||
          g.count < 3 || g.count > 20 || typeof g.key !== 'string') return false;
      const [layer, slug, currency] = g.key.split('|');
      return /^(?:[A-Z]{3}|UF)$/.test(currency) && jobs.some(j =>
        j.layer === layer && j.slug === slug && g.key ===
        [layer, slug, currency, ...(slug === ML && !j.details ? ['basic'] : [])].join('|'));
    });
}

export function saved() {
  const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(data)) throw new Error();
  return data.filter(item => {
    const plan = restore(item?.key);
    return plan && Array.isArray(item.history) && item.history.length && item.history.length <= 8 &&
      item.history.every(s => validSnapshot(s, plan.jobs));
  });
}

export function save(key, observation) {
  const entries = saved();
  const entry = entries.find(e => e.key === key);
  if (!entry && entries.length >= 12) return false;
  const history = [observation, ...(entry?.history || []).filter(s => s.time !== observation.time)].slice(0, 8);
  localStorage.setItem(storageKey, JSON.stringify([{ key, history }, ...entries.filter(e => e.key !== key)]));
  return true;
}

export function remove(key) {
  if (!key) return localStorage.removeItem(storageKey);
  const entries = saved().filter(e => e.key !== key);
  if (entries.length) localStorage.setItem(storageKey, JSON.stringify(entries));
  else localStorage.removeItem(storageKey);
}
