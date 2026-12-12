# Open Lens

**Turn an Apify property search into an interactive map and a CSV.** Compare asking prices across a city, narrow the list by floor area and bedrooms, then jump back to the original ads. Fork the site to put a new portal on the map with plain JavaScript.

![Open Lens showing sale prices across Buenos Aires, with a searchable listing panel](screenshots/demo-1440.png)

[See the phone layout](screenshots/demo-390.png) · [MIT license](LICENSE)

## Verify what you're running

For a first live test, use a reviewed local copy as described [below](#first-live-test). GitHub [advises against sensitive transactions on Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Use the hosted demo without a token.

To verify a public deployment of [Open Lens](https://kirkins.github.io/open-lens/), check the source independently. The workflow skips private repositories. The [Pages workflow](.github/workflows/pages.yml) packages [these files](site-files.txt) directly from the triggering commit on `main`. It adds only `revision.txt` containing the full commit ID. There is no bundling, templating or minification.

1. Open [GitHub deployments](https://github.com/kirkins/open-lens/deployments) independently. Find the active successful `github-pages` deployment and copy its full commit ID. It should match [revision.txt](https://kirkins.github.io/open-lens/revision.txt). A label served by the site alone proves nothing.
2. Review that commit, including the workflow, [comparison script](verify.py), script tags and token handling. In a clean checkout of [kirkins/open-lens](https://github.com/kirkins/open-lens), run the following with Git and Python 3. Replace the placeholder with the ID from GitHub.

   ```sh
   git switch --detach <full-commit-id>
   python3 verify.py
   ```

3. Look for a match to that commit. The script compares the served root, explicit `index.html` and every listed asset byte for byte with Git, rejects redirects and never needs a token. Stop on any error or mismatch. Open the exact Pages URL in a fresh browser session with caching disabled. Check the Network panel for unexpected scripts or requests.

There are **no analytics**. The only external script is Leaflet 1.9.4 from jsDelivr, pinned with SHA-256 Subresource Integrity (SRI). Its local fallback has the same digest. The content policy restricts external connections to the Apify API, map images to the OSM tile host and external scripts to the pinned CDN path.

This checks the responses at verification time. A changed deployment, compromised browser or server serving different bytes to different clients can defeat a one-time comparison. For stronger assurance, run the reviewed checkout locally using the steps below.

## Try it in a minute

From this directory, serve the files with any static server.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://127.0.0.1:8000/). The demo works without internet or an Apify account. Use HTTP because the page imports modules and fetches JSON. The directory is self-contained and uses relative paths for GitHub Pages project sites. There is no build step or backend.

1. Choose **Try demo · Buenos Aires** to see a dated sample without a token. Click a price or a listing. Dots mark crowded points. Drag or scroll to pan. Pinch, use Ctrl/⌘ + scroll, or press the zoom buttons to separate overlapping properties. Choose **Fit listings** to bring the filtered pins back into view.
2. Set a budget under **Price**, choose **Size** or **Beds**, and export the filtered rows. Mixed-currency results start with the first currency. Switch currencies in the first filter. No exchange rate is assumed.
3. For live sales, [verify the code](#verify-what-youre-running), open **Search** on mobile, paste a [scoped Apify token](https://docs.apify.com/account/api-tokens/limited-permissions), and choose a city and portal. **Review search cost** shows the estimate before you authorize a charge. A confirmed search runs one Store Actor on your account. Changing filters is free.

### Need an Apify token?

Choose your city and portal, then expand **Sign up or get an Apify token**. The guide shows the Actor for that portal. If you already have a suitable token, paste it directly.

1. If you need an account, [sign up for Apify](https://apify.com/sign-up?fpr=automatic&fp_sid=open-lens). This affiliate link may earn us a commission. We also receive revenue from paid use of our Actors.
2. In [Apify Console](https://console.apify.com/settings/integrations), open **Settings > API & Integrations** and select **Create a new token**.
3. Turn on [Limit token permissions](https://docs.apify.com/account/api-tokens/limited-permissions). Under **Resource-specific permissions**, grant **Run** for the Actor shown in the guide. Enable **Allow this token to access default run storages** so Open Lens can read the results. This also grants write access to those storages.
4. Select **Create** and copy the token while it’s visible. Return to the Open Lens tab, choose **Back to token field** and paste it. Review the cost before starting a paid run.

### First live test

1. Serve a reviewed copy on your own computer using the loopback command above. Try the demo without a key first. Choose **Madrid → Fotocasa** in Search. This preset requests up to 20 homes in [Madrid city](https://www.fotocasa.es/es/comprar/viviendas/madrid-capital/todas-las-zonas/l) without paid detail requests.
2. Create a dedicated token as above. Grant **Run** only on `automatic/fotocasa-es-scraper`, allow access to default run storages, select [Restricted access](https://docs.apify.com/actors/running/restricted-access) under **Running Actors** and turn off permission to run full-permission Actors. Keep the token private. If permissions fail, stop and inspect the run before changing access.
3. Confirm [current pricing](https://apify.com/automatic/fotocasa-es-scraper/pricing). At the recorded rates, $0.0005 + 20 × $0.0006 = **$0.0125**. Enter **0.02** as the USD run limit and check the confirmation before choosing **Start paid run** once. Reading results costs extra. This limit applies to one run and does not limit other uses of the token.
4. Compare the run ID, applied limit, charge and returned rows with [Apify Console](https://console.apify.com/actors/runs). Check the listing count, EUR prices, map and CSV. An empty result or a failed download can still mean a paid run. If interrupted, check Console before any retry. Clear the token and revoke it in Console.

Only mocked requests have been tested. A real run must confirm browser access to Apify, scoped permissions, cap enforcement, billing, current listings and map coverage.

## Where you can search

Each preset requests up to **20 sale listings**. The estimates use the Free event prices and default run memory from public Apify metadata on 12 December 2026. They assume all 20 rows arrive and all requested detail reads succeed. Rates and defaults can change. Check the linked Store page before running.

| Store Actor | Search area | Map coverage | Estimated USD |
| --- | --- | --- | ---: |
| [Argenprop](https://apify.com/automatic/argenprop-ar-scraper) | Buenos Aires | Portal map points, sometimes block-level | $0.028 |
| [ZonaProp](https://apify.com/automatic/zonaprop-ar-scraper) | Buenos Aires | Published exact points | $0.021 |
| [ML Inmuebles](https://apify.com/automatic/ml-inmuebles-scraper) | Buenos Aires, Mexico City, Santiago | Details enabled, points can be approximate | $0.10005 |
| [Adondevivir](https://apify.com/automatic/adondevivir-pe-scraper) | Lima, Miraflores | Published exact points | $0.01205 |
| [Inmuebles24](https://apify.com/automatic/inmuebles24-mx-scraper) | Mexico City, Polanco | Published exact points | $0.045 |
| [Portal Inmobiliario](https://apify.com/automatic/portal-inmobiliario-scraper) | Santiago comuna | List and CSV only | $0.045 |
| [VivaReal / ZAP](https://apify.com/automatic/vivareal-zap-imoveis-scraper) | São Paulo | Full address and rooftop precision | $0.0125 |
| [Fotocasa](https://apify.com/automatic/fotocasa-es-scraper) | Madrid | Published exact points | $0.0125 |
| [Idealista](https://apify.com/automatic/idealista-scraper) | Madrid | Details enabled, exact points only | $0.075 |

To check a rate, use the Actor’s public metadata at `https://api.apify.com/v2/acts/automatic~<actor-name>`. Compare the active `pricingInfos` entry and `defaultRunOptions.memoryMbytes` with the inputs in [actors.mjs](actors.mjs). The start event is billed once per GB, with a minimum of one event. ML Inmuebles and Idealista include the optional detail charge. Idealista phone lookups are off.

**Argenprop** has two published memory defaults. Its [run settings](https://api.apify.com/v2/acts/automatic~argenprop-ar-scraper) show 4096 MB, while its [build](https://api.apify.com/v2/acts/automatic~argenprop-ar-scraper/builds/default) and Store description say 1024 MB. Open Lens uses the higher estimate of 4 × $0.0025 + 20 × $0.0009 = **$0.028**. At 1024 MB the same rows would cost $0.0205. Open Lens leaves memory to Apify. Check the actual allocation and charge in Console.

Each confirmation shows the estimate and an editable **maximum charge per run**. Open Lens sends that amount as `maxTotalChargeUsd` with a 300-second Actor timeout. It defaults to $0.11. You can lower it to $0.00001 in increments of $0.00001. The setting lasts until you reload. A limit below the estimate may yield partial or empty results. Each Actor run has its own limit. After a successful run, Open Lens reads the dataset. Apify bills [post-run dataset access](https://docs.apify.com/actors/store#pricing-models) separately from the run limit. Even empty searches can incur start fees. Leaving the page stops local polling. It does not stop a started run on Apify. Check [your runs](https://console.apify.com/actors/runs) before retrying an interrupted search.

Prices are asking prices. Live colors divide each currency by its own price distribution. The demo uses fixed USD bands. Area may mean covered, usable, advertised or total space, depending on the source. Missing or outlying coordinates leave the row in the list and CSV with blank coordinates. No address goes to a geocoder.

## Privacy and trust

Use a copy you trust. Give a dedicated token only the permissions needed to run the selected Actor, read its run status and access its default dataset. Revoke it after use. The page sends the token only in the Authorization header to `https://api.apify.com` and refuses redirects. It excludes the token from URLs, application logs, error messages and exports. Apify retains run data under your account settings.

Open Lens keeps your token in page memory only. It never writes it to browser storage. Reload, leave, use × or choose **Return to demo** to clear the field. Close other tabs separately. If you previously saved a token in an older copy, remove it from that site’s browser storage and revoke it in Apify Console.

The CDN sees a normal asset request. The demo map is local. Live tiles from OpenStreetMap reveal your IP and the viewed area. Links to ads and Apify open only when followed. A browser extension or compromised page could still read a pasted token.

## Add a portal

1. Add a city preset in [actors.mjs](actors.mjs) with the public Actor slug, approved listing hosts, bounded input, default start cost and per-row fees. Check its current default-build OpenAPI input schema.
2. Map any new fields in [listings.mjs](listings.mjs). Preserve original currencies, distinguish bedrooms from rooms, and leave withheld coordinates blank.
3. Add a synthetic example row and a regression test. Run the tests without a live key. The browser suite uses Playwright for Python with Chromium. It serves only [published assets](site-files.txt) under `/open-lens/` and intercepts all external requests. Add any new runtime files to the manifest.

```sh
node --test --test-concurrency=1 tests/listings.test.mjs
python3 tests/browser.py --screenshots
```

Include the input example, expected coverage, cost calculation and phone screenshot with your change. Avoid posting real tokens, seller contact details or full datasets.

## Data and licenses

[demo.json](demo.json) contains a fixed sample of 40 apartment asking prices observed on December 2, 2026. It does not indicate current availability. The source is the [LATAM Lens Buenos Aires sale feed](https://lens.lobbykit.net/data/ar-buenos-aires/homes-sale.geojson) retrieved December 12, 2026 (SHA-256 `218381cea6c953971881715854700c940f9bc7c5ddf7c231b7f60e8f70f81b88`). We selected Argenprop USD rows with interior area and a bedroom count. In feed order, we kept the first listing in each of 38 distinct cells with a known neighborhood inside the local map, plus two city-only results. Coordinates are rounded to two decimal places. No street addresses, listing IDs, ad copy, photos, links or contact details are included. The sample illustrates the interface and does not represent the entire market.

The [MIT license](LICENSE) covers the Open Lens software. See [third-party credits and reuse conditions](THIRD_PARTY.md) for map attribution, software and font licenses, and live results.
