# Open Lens

**Which apartments fit your budget, and where are they?** Compare asking prices on a map, open the original ads and download a shortlist with the listing links.

**[Try the free Buenos Aires demo →](https://kirkins.github.io/open-lens/)** · [Search with Apify](#search-with-apify) · [Cities and costs](#where-you-can-search)

Choose **Try demo · Buenos Aires** on the welcome screen. No account, token or installation needed.

[![Buenos Aires apartment details with a link to the original Argenprop listing](screenshots/listing.png)](https://kirkins.github.io/open-lens/)

## Try a $100,000 budget

1. Open **Price** and set the maximum to **100000**. That leaves five of the 40 apartments in the [December 2, 2026 sample](#data-and-licenses).
2. Select a pin or a row. Compare bedrooms, bathrooms and asking price per square metre. Choose **View on Argenprop** to check the original ad and its photos. The pins are approximate and older ads may change or expire.
3. Narrow the list with **Size** or **Beds**, then use the download button to save the filtered rows and links as a CSV.

On a phone, tap a price to see details and pinch to separate crowded pins. **Fit listings** brings the filtered results back into view. [See the phone layout](screenshots/demo-390.png).

## Search with Apify

Want fresh listings in Buenos Aires, Lima, Madrid, Mexico City, Santiago or São Paulo? Apify runs a search on the property portal you choose. Open Lens maps the results in your browser. You can keep using the demo without signing up.

**[Create an Apify account](https://apify.com/sign-up?fpr=automatic&fp_sid=open-lens)** · [Already have an account? Open token settings](https://console.apify.com/settings/integrations)

The sign-up link is an affiliate link. We may earn a commission. We also earn from paid use of our search tools, which Apify calls Actors.

### What will I pay?

The demo is free. A fresh search uses your Apify credit. You see an estimate and choose a maximum run charge before starting. For example, the [Madrid Fotocasa search](#where-you-can-search) was estimated at **US$0.0125 for 20 results** at the recorded Free plan rates. [Check current pricing](https://apify.com/automatic/fotocasa-es-scraper/pricing) before confirming.

**Reading the results costs extra.** Apify bills the dataset read separately from the run limit. A run can cost credit even if it returns nothing. Adjusting filters, exploring the map and exporting CSV do not start another search.

### How to run a search

An Apify token lets Open Lens search on your account. Treat it like a password. Use a dedicated token and [verify what you’re running](#verify-what-youre-running) before entering it. We recommend a [reviewed local copy](#run-locally) for your first paid search.

1. Choose a city and portal. On a phone, tap **Search** to reopen the form. Open **Sign up or get an Apify token** to see the exact Actor name.
2. In [Apify Console](https://console.apify.com/settings/integrations), choose **Create a new token**. Turn on [Limit token permissions](https://docs.apify.com/account/api-tokens/limited-permissions).
3. Under **Resource-specific permissions**, grant **Run** only for that Actor. Under **Running Actors**, choose **Restricted access** and disable full-permission Actors. Allow access to default run storages so Open Lens can read the results. This also grants write access to those storages.
4. Create and copy the token. Paste it into **Apify API token** in Open Lens. Choose **Review search cost**, set your limit and select **Start paid run** once.
5. Check [your run in Apify](https://console.apify.com/actors/runs). If the search is interrupted, check its status before starting another. Clear the token in Open Lens and revoke it in Console when done.

The live flow has been tested with simulated responses. Actual billing, account permissions and listing availability depend on Apify and the portal.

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

The CDN sees a normal asset request. The demo map is local. Live tiles from OpenStreetMap reveal your IP and the viewed area. Links to ads and Apify open only when followed. For live Argenprop results with supported images, **Show photos** loads previews from Argenprop, which sees your IP. The demo includes no third-party photos. A browser extension or compromised page could still read a pasted token.

## Run locally

Download the [Open Lens ZIP](https://github.com/kirkins/open-lens/archive/refs/heads/main.zip), extract it and review the code. In a terminal inside the extracted folder, run the following with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://127.0.0.1:8000/) in a browser. The demo works offline. Live searches need an internet connection. No build step is required.

## Verify what you're running

For a first live test, use a reviewed local copy as described [above](#run-locally). GitHub [advises against sensitive transactions on Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). The hosted Buenos Aires demo requires no token.

To verify a public deployment of [Open Lens](https://kirkins.github.io/open-lens/), check the source independently. The workflow skips private repositories. The [Pages workflow](.github/workflows/pages.yml) packages [these files](site-files.txt) directly from the triggering commit on `main`. It adds only `revision.txt` containing the full commit ID. There is no bundling, templating or minification.

1. Open [GitHub deployments](https://github.com/kirkins/open-lens/deployments) independently. Find the active successful `github-pages` deployment and copy its full commit ID. It should match [revision.txt](https://kirkins.github.io/open-lens/revision.txt). A label served by the site alone proves nothing.
2. Review that commit, including the workflow, [comparison script](verify.py), script tags and token handling. In a clean checkout of [kirkins/open-lens](https://github.com/kirkins/open-lens), run the following with Git and Python 3. Replace the placeholder with the ID from GitHub.

   ```sh
   git switch --detach <full-commit-id>
   python3 verify.py
   ```

3. Look for a match to that commit. The script compares the served root, explicit `index.html` and every listed asset byte for byte with Git, rejects redirects and never needs a token. Stop on any error or mismatch. Open the exact Pages URL in a fresh browser session with caching disabled. Check the Network panel for unexpected scripts or requests.

There are **no analytics**. The only external script is Leaflet 1.9.4 from jsDelivr, pinned with SHA-256 Subresource Integrity (SRI). Its local fallback has the same digest. The page allows the Apify API, OpenStreetMap tiles, optional Argenprop listing images and the pinned script path.

This checks the responses at verification time. A changed deployment, compromised browser or server serving different bytes to different clients can defeat a one-time comparison. For stronger assurance, [run the reviewed checkout locally](#run-locally).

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

[demo.json](demo.json) contains a fixed sample of 40 apartment asking prices observed on December 2, 2026. It does not indicate current availability. The source is the [LATAM Lens Buenos Aires sale feed](https://lens.lobbykit.net/data/ar-buenos-aires/homes-sale.geojson) retrieved December 12, 2026 (SHA-256 `218381cea6c953971881715854700c940f9bc7c5ddf7c231b7f60e8f70f81b88`). We selected Argenprop USD rows with interior area and a bedroom count. In feed order, we kept the first listing in each of 38 distinct cells with a known neighborhood inside the local map, plus two city-only results. Coordinates are rounded to two decimal places. Each sample includes the original Argenprop URL and reported bathroom count. Listing references come from the ad URLs. Asking price per m² divides the recorded USD price by the reported interior area and rounds to the nearest dollar. One three-bedroom listing (#20933317) reports only 3 m², so its unit price is withheld. No street addresses, ad copy, photos or contact details are bundled. The sample illustrates the interface and does not represent the entire market.

The [MIT license](LICENSE) covers the Open Lens software. See [third-party credits and reuse conditions](THIRD_PARTY.md) for map attribution, software and font licenses, and live results.
