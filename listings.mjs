import { ML } from './actors.mjs';

function number(value) {
  if (typeof value === 'string' && value.trim()) value = Number(value);
  return Number.isFinite(value) ? value : null;
}

function safeLink(value, domains) {
  try {
    const url = new URL(value);
    if (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.port &&
      domains.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain))
    ) {
      return url.href;
    }
  } catch {
    /* No usable link. */
  }
  return '';
}

// Only allow the portal's own static listing thumbnails. No remote lookups on selection.
function photoURLs(row, portal, link) {
  if (!link) return [];
  if (portal.slug === ML) {
    // Match returned gallery/card paths, never template URLs, redirects or arbitrary CDN assets.
    const gallery = /^https:\/\/http2\.mlstatic\.com\/D_(?:NQ|Q)_NP_(?:2X_)?\d{6}-ML[AMC]\d{7,14}_\d{6}-(?:OO|[ORBVCLF])(?:-[a-z0-9-]{1,200})?\.(?:webp|jpg)$/;
    const candidates = [portal.details && row.allImages, row.images].filter(Array.isArray).flat();
    return [...new Set(candidates.filter(src => typeof src === 'string' && gallery.test(src)))].slice(0, 8);
  }
  const photos = row.photos;
  if (portal.slug !== 'argenprop-ar-scraper' || !Array.isArray(photos)) return [];
  return [...new Set(photos.filter(src => typeof src === 'string' &&
    /^https:\/\/www\.argenprop\.com\/static-content\/\d+\/[a-zA-Z0-9_-]+\.(jpe?g|webp)$/i.test(src)))].slice(0, 8);
}

const positive = v => number(v) > 0 ? number(v) : null;
const code = v => typeof v === 'string' && /^(?:[A-Z]{3}|UF)$/.test(v) ? v : 'Unknown';
const text = v => typeof v === 'string' ? v.trim() : '';
const areas = {
  coveredAreaM2: 'covered', surface_covered_m2: 'covered', usableAreaM2: 'usable',
  builtAreaM2: 'built', areaM2: 'reported', sizeM2: 'reported',
  totalAreaM2: 'total', surface_total_m2: 'total',
};

export function normalize(row, portal, center, radius = 0.65) {
  const layer = portal.layer || 'sale';
  const place = layer === 'place', stay = layer === 'stay';
  const lat = number(row.latitude), lon = number(row.longitude);
  const mlMode = portal.slug === ML ? (portal.details ? 'details' : 'basic') : '';
  const age = mlMode === 'details' ? number(row.listingAgeDays) : null;
  const point = !portal.listOnly && lat !== null && lon !== null &&
    Math.abs(lat - center[0]) <= radius && Math.abs(lon - center[1]) <= radius;
  const neighborhood = mlMode === 'basic' ? '' : [row.neighborhood, row.locationNeighborhood,
    Array.isArray(row.locationDetails) && row.locationDetails.find(d =>
      /^(barrio|neighborhood|bairro)$/i.test(text(d?.type)))?.name,
  ].map(text).find(Boolean) || '';
  const address = [stay && row.name, row.address, row.streetAddress, row.street,
    row.location, neighborhood, row.locationHierarchy?.[0], row.name, row.title].map(text).find(Boolean);
  const field = Object.keys(areas).find(k => positive(row[k]));
  const areaM2 = field ? positive(row[field]) : null;
  const currency = place ? '' : code(row.currency);
  const datesMatch = stay && !!portal.input.checkIn && !!portal.input.checkOut &&
    row.stayCheckIn === portal.input.checkIn && row.stayCheckOut === portal.input.checkOut;
  const price = place ? null : positive(stay ? (datesMatch ? row.totalPrice : null) : row.price);
  const range = !!(row.priceIsFrom || row.isStartingPrice || row.surface_covered_m2_is_range ||
    row.surface_total_m2_is_range || (positive(row.areaM2Max) && row.areaM2Max !== row.areaM2Min));
  const property = !place && !stay;
  const unit = property && !range && price && areaM2 >= 10 && currency !== 'Unknown'
    ? price / areaM2 : null;
  const expenses = property && mlMode !== 'basic' ? positive(row.expensesAmount ?? row.maintenanceFee ?? row.condoFee ?? row.communityFees) : null;
  // A feed's last observed price is not a seller-published price cut.
  const previousPrice = property ? positive(row.price_before_drop ?? row.originalPrice) : null;
  let url = safeLink(place ? row.mapsUrl : row.url, portal.domains);
  if (place && !url.startsWith('https://www.google.com/maps/')) url = '';
  if (stay && !/^https:\/\/(www\.)?airbnb\.com\/rooms\/\d+\/?(?:\?|$)/.test(url)) url = '';
  const id = row.id ?? row.listingId ?? row.placeId;
  const ref = typeof id === 'string' || Number.isSafeInteger(id) ? String(id) : '';
  const beds = number(row.bedrooms);
  return {
    layer, source: portal.name, slug: portal.slug, ref, neighborhood, range,
    address: address || 'Address unavailable',
    placeName: place ? text(row.name) : '',
    category: place ? text(row.primaryCategory) || portal.input.searchQueries[0] : '',
    checkIn: datesMatch ? row.stayCheckIn : '', checkOut: datesMatch ? row.stayCheckOut : '',
    nightly: datesMatch ? positive(row.pricePerNight) : null,
    price, currency, areaM2, areaBasis: field ? areas[field] : '',
    pricePerM2: unit ? +unit.toFixed(2) : null,
    expenses, expensesCurrency: expenses ? code(row.expensesCurrency ?? row.maintenanceFeeCurrency) : '',
    previousPrice, previousCurrency: previousPrice ? code(row.price_before_drop_currency ??
      row.previousCurrency ?? (row.originalPrice ? currency : null)) : '',
    bedrooms: Number.isInteger(beds) && beds >= 0 ? beds : null,
    rooms: positive(row.rooms), bathrooms: positive(row.bathrooms),
    latitude: point ? lat : null, longitude: point ? lon : null,
    nearby: mlMode === 'details' && row.nearbySummary && typeof row.nearbySummary === 'object' &&
      !Array.isArray(row.nearbySummary) ? Object.entries(row.nearbySummary)
        .filter(([, value]) => text(value)).slice(0, 3)
        .map(([category, value]) => category.slice(0, 32) + ' · ' + text(value).slice(0, 80)).join(' / ') : '',
    mlMode, listingAgeDays: Number.isSafeInteger(age) && age >= 0 ? age : null,
    publishedAgo: mlMode === 'details' ? text(row.publishedAgo).slice(0, 100) : '',
    url, photos: photoURLs(row, portal, url),
  };
}

export function accepts(row, job) {
  if (job.layer === 'place') return !row.error && !!text(row.name);
  if (job.layer === 'stay') return row.locationVerified !== false && !!(row.listingId || text(row.name));
  if (job.layer === 'rent' && ((row.pricePeriod && !/^(month|monthly|mes)$/i.test(row.pricePeriod)) ||
    /\b(temporal|temporario|diario|por d[ií]a|por noche|per night|weekly|vacacional)\b/i.test(
      [row.title, row.priceText, row.name].map(text).join(' ')))) return false;
  if (row.businessType && text(row.businessType).toLowerCase() !== job.input.businessType) return false;
  return !row.operation || row.operation === job.input.operation ||
    (job.layer === 'rent' ? /^(rental|alquiler|arriendo|rent|renta)$/i : /^(sale|venta)$/i).test(row.operation);
}

// Collapse repeated IDs and listing URLs, never addresses or coordinates.
export function distinct(rows) {
  const seen = new Set();
  return rows.filter(r => {
    const keys = [];
    if (r.ref) keys.push([r.layer, r.slug, r.ref].join('|'));
    if (r.url) {
      const url = new URL(r.url);
      keys.push(r.layer + '|' + (r.layer === 'place' ? r.url :
        url.hostname.replace(/^www\./, '') + url.pathname.replace(/\/$/, '')));
    }
    const repeat = keys.some(k => seen.has(k));
    keys.forEach(k => seen.add(k));
    return !repeat;
  });
}

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function comparison(row, rows) {
  if (!row.neighborhood || !row.pricePerM2) return {};
  const local = rows.filter(r => r.pricePerM2 && r.currency === row.currency &&
    r.areaBasis === row.areaBasis && r.neighborhood.toLowerCase() === row.neighborhood.toLowerCase());
  const sample = local.filter(r => r.layer === row.layer);
  const stats = sample.length >= 3 ? { unitMedian: median(sample.map(r => r.pricePerM2)), count: sample.length } : {};
  if (row.layer !== 'sale' || row.bedrooms === null || row.areaBasis === 'reported') return stats;
  const rents = local.filter(r => r.layer === 'rent' && r.bedrooms === row.bedrooms &&
    Math.abs(r.areaM2 - row.areaM2) <= row.areaM2 * 0.2 && (r.url || r.ref));
  if (rents.length < 3) return stats;
  const rent = median(rents.map(r => r.price));
  return { ...stats, rent, rentCount: rents.length, yieldPct: 1200 * rent / row.price };
}

export function filterRows(rows, { currency, minPrice, maxPrice, minSize, minBeds }) {
  return rows.filter(
    r =>
      (!currency || currency === r.currency) &&
      (!minPrice || (r.price !== null && r.price >= +minPrice)) &&
      (!maxPrice || (r.price !== null && r.price <= +maxPrice)) &&
      (!minSize || (r.areaM2 !== null && r.areaM2 >= +minSize)) &&
      (!minBeds || (r.bedrooms !== null && r.bedrooms >= +minBeds)),
  );
}

export function csv(rows) {
  const columns = [
    'source', 'layer', 'mlMode', 'listingAgeDays', 'publishedAgo', 'nearby', 'neighborhood', 'placeName', 'category', 'checkIn', 'checkOut', 'nightly',
    'areaBasis', 'pricePerM2', 'range', 'expenses', 'expensesCurrency', 'previousPrice', 'previousCurrency',
    'address',
    'price',
    'currency',
    'areaM2',
    'bedrooms',
    'bathrooms',
    'rooms',
    'latitude',
    'longitude',
    'url',
  ];
  function cell(value) {
    // Prevent spreadsheet formula evaluation without converting numeric coordinates to text.
    if (typeof value === 'string' && /^\s*[=+@-]/.test(value)) value = "'" + value;
    return '"' + String(value ?? '').replaceAll('"', '""') + '"';
  }
  return [columns.join(','), ...rows.map(row => columns.map(k => cell(row[k])).join(','))].join('\r\n');
}
