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
function photoURLs(photos, portal, link) {
  if (!link || portal.slug !== 'argenprop-ar-scraper' || !Array.isArray(photos)) return [];
  return [...new Set(photos.filter(src => typeof src === 'string' &&
    /^https:\/\/www\.argenprop\.com\/static-content\/\d+\/[a-zA-Z0-9_-]+\.(jpe?g|webp)$/i.test(src)))].slice(0, 8);
}

export function normalize(row, portal, center, radius = 0.65) {
  const lat = number(row.latitude);
  const lon = number(row.longitude);
  // Reject invalid points and wrong-city outliers. Never infer a hidden address.
  const point =
    lat !== null &&
    lon !== null &&
    Math.abs(lat - center[0]) <= radius &&
    Math.abs(lon - center[1]) <= radius;
  const address = [
    row.address,
    row.streetAddress,
    row.street,
    row.location,
    row.neighborhood,
    row.locationHierarchy?.[0],
    row.name,
    row.title,
  ].find(text => typeof text === 'string' && text.trim());
  const area = number(
    row.coveredAreaM2 ??
      row.surface_covered_m2 ??
      row.usableAreaM2 ??
      row.areaM2 ??
      row.sizeM2 ??
      row.builtAreaM2 ??
      row.totalAreaM2 ??
      row.surface_total_m2,
  );
  const url = safeLink(row.url, portal.domains);
  const bathrooms = number(row.bathrooms);
  return {
    address: address || 'Address unavailable',
    price: number(row.price) > 0 ? number(row.price) : null,
    currency: typeof row.currency === 'string' && /^[A-Z]{3}$/.test(row.currency) ? row.currency : 'Unknown',
    areaM2: area > 0 ? area : null,
    bedrooms: number(row.bedrooms),
    rooms: number(row.rooms),
    latitude: point ? lat : null,
    longitude: point ? lon : null,
    bathrooms: bathrooms > 0 ? bathrooms : null,
    url,
    photos: photoURLs(row.photos, portal, url),
  };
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
