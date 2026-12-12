// Fixed sale searches. Check the public default build schema and Free event rates
// before adding a preset. Rates include all start events at default memory.
export const LIMIT = 20;
export const CAP = 0.11;
function preset(name, slug, domains, input, start, listing, detail = 0) {
  return {
    name,
    slug: slug + '-scraper',
    domains: domains.split(' '),
    input: { ...input, maxResults: LIMIT },
    estimate: +(start + LIMIT * (listing + detail)).toFixed(5),
    details: detail > 0,
  };
}

const mercado = (country, province, domain, city = '') =>
  preset(
    'ML Inmuebles',
    'ml-inmuebles',
    domain,
    { country, province, city, operation: 'venta', propertyType: 'departamentos', includeDetails: true },
    0.00005,
    0.002,
    0.003,
  );
const navent = (name, slug, domain, location, start, listing) =>
  preset(name, slug, domain, { operation: 'sale', propertyType: 'departamentos', location }, start, listing);

export const cities = [
  {
    name: 'Buenos Aires',
    center: [-34.6, -58.425],
    portals: [
      preset(
        'Argenprop',
        'argenprop-ar',
        'argenprop.com',
        {
          locations: ['capital-federal'],
          operation: 'venta',
          propertyType: 'departamentos',
          includeCoordinates: true,
        },
        4 * 0.0025, // Public run settings use 4096 MB. The build README assumes 1024 MB.
        0.0009,
      ),
      navent('ZonaProp', 'zonaprop-ar', 'zonaprop.com.ar', 'capital-federal', 0.005, 0.0008),
      mercado('ar', 'capital-federal', 'mercadolibre.com.ar'),
    ],
  },
  {
    name: 'Lima',
    center: [-12.12, -77.03],
    portals: [
      navent('Adondevivir · Miraflores', 'adondevivir-pe', 'adondevivir.com', 'miraflores', 0.00005, 0.0006),
    ],
  },
  {
    name: 'Madrid',
    center: [40.417, -3.704],
    portals: [
      preset(
        'Fotocasa',
        'fotocasa-es',
        'fotocasa.es',
        { location: 'madrid-capital', operation: 'sale' },
        0.0005,
        0.0006,
      ),
      preset(
        'Idealista',
        'idealista',
        'idealista.com',
        {
          country: 'es',
          locations: ['Madrid'],
          listingType: 'sale',
          includeDetails: true,
          includePhones: false,
        },
        0.001,
        0.0007,
        0.003,
      ),
    ],
  },
  {
    name: 'Mexico City',
    center: [19.43, -99.16],
    portals: [
      navent('Inmuebles24 · Polanco', 'inmuebles24-mx', 'inmuebles24.com', 'polanco', 0.015, 0.0015),
      mercado('mx', 'distrito-federal', 'mercadolibre.com.mx'),
    ],
  },
  {
    name: 'Santiago',
    center: [-33.44, -70.65],
    portals: [
      mercado('cl', 'metropolitana', 'portalinmobiliario.com', 'santiago'),
      {
        ...preset(
          'Portal Inmobiliario',
          'portal-inmobiliario',
          'portalinmobiliario.com',
          { operation: 'venta', propertyType: 'departamento', region: 'metropolitana', comuna: 'Santiago' },
          0.005,
          0.002,
        ),
        listOnly: true,
      },
    ],
  },
  {
    name: 'São Paulo',
    center: [-23.55, -46.63],
    portals: [
      preset(
        'VivaReal / ZAP',
        'vivareal-zap-imoveis',
        'vivareal.com.br zapimoveis.com.br',
        { portal: 'both', businessType: 'sale', city: 'São Paulo', state: 'SP', propertyType: 'apartment' },
        0.0005,
        0.0006,
      ),
    ],
  },
];

// Only errors created here have text safe to show in the UI.
export class SearchError extends Error {}

function id(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(value)) throw new SearchError('Invalid Apify response.');
  return value;
}

// Reject invalid amounts rather than rounding up or falling back to a higher cap.
export function validCap(value) {
  return typeof value === 'string' && /^0?\.\d{1,5}$/.test(value) && +value > 0 && +value <= CAP;
}

export async function search(portal, token, cap, progress, signal) {
  if (!validCap(cap)) throw new SearchError('Invalid run charge limit.');
  // A cached page can resume between polls after its token field has been cleared.
  signal?.addEventListener('abort', () => { token = ''; }, { once: true });
  // Never reuse a response URL, forward credentials, or echo API error bodies.
  async function request(path, input) {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(30000);
    const headers = { Authorization: 'Bearer ' + token };
    if (input) headers['Content-Type'] = 'application/json';
    const response = await fetch('https://api.apify.com/v2/' + path, {
      method: input ? 'POST' : 'GET',
      body: JSON.stringify(input),
      headers,
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: signal && AbortSignal.any ? AbortSignal.any([signal, timeout]) : timeout,
    });
    signal?.throwIfAborted();
    if (!response.ok) {
      const messages = {
        400: 'Apify rejected the search. Check the Actor input and charge limit.',
        401: 'Check your Apify token.',
        402: 'Check your Apify credit.',
        403: 'Check your token permissions and Actor access.',
        429: 'Apify rate limit reached.',
      };
      throw new SearchError(messages[response.status] || 'Apify returned HTTP ' + response.status + '.');
    }
    // A reflected credential must never reach run links, map labels or CSV.
    try {
      return JSON.parse(await response.text(), (_, value) => {
        if (typeof value === 'string' && value.includes(token)) throw new Error();
        return value;
      });
    } catch {
      throw new SearchError('Invalid Apify response.');
    }
  }

  progress('Starting search…');
  const path = 'acts/automatic~' + portal.slug + '/runs?maxTotalChargeUsd=' + Number(cap) + '&timeout=300';
  let { data: run } = await request(path, portal.input);
  const runId = id(run.id);
  const until = Date.now() + 360000;
  while (['READY', 'RUNNING', 'TIMING-OUT', 'ABORTING'].includes(run.status)) {
    if (Date.now() > until) throw new SearchError('Stopped waiting for Apify.');
    progress(run.status === 'READY' ? 'Queued…' : 'Collecting listings…', runId);
    await new Promise(resolve => setTimeout(resolve, 2500));
    run = (await request('actor-runs/' + runId)).data;
  }
  if (run.status !== 'SUCCEEDED') {
    progress('Checking run…', runId);
    const failures = { FAILED: 'Actor failed.', ABORTED: 'Run aborted.', 'TIMED-OUT': 'Actor timed out.' };
    throw new SearchError(Object.hasOwn(failures, run.status) ? failures[run.status] : 'Unexpected run status.');
  }
  progress('Loading listings…', runId);
  try {
    const items = await request(
      'datasets/' + id(run.defaultDatasetId) + '/items?clean=true&format=json&limit=' + LIMIT,
    );
    if (!Array.isArray(items) || items.some(item => !item || typeof item !== 'object' || Array.isArray(item)))
      throw new SearchError('Missing dataset.');
    return items;
  } catch (error) {
    const reason = error instanceof SearchError ? error.message : 'Could not read the dataset.';
    throw new SearchError('Run completed. ' + reason + ' A new run may cost extra.');
  }
}
