# Open Lens

**Which apartments fit your budget, and where are they?** Compare sale and rental ads across portals, add nearby places and dated stays, then download a shortlist with the original links.

**[Try the free Buenos Aires demo →](https://kirkins.github.io/open-lens/)** · [Search with Apify](#search-with-apify) · [Cities and costs](#where-you-can-search)

Choose **Try demo · Buenos Aires** on the welcome screen. No account, token or installation needed.

[![Buenos Aires apartment details with a link to the original Argenprop listing](screenshots/listing.png)](https://kirkins.github.io/open-lens/)

## Try a $100,000 budget

1. Open **Price** and set the maximum to **100000**. That leaves five of the 40 apartments in the [December 2, 2026 sample](#data-and-licenses).
2. Select a pin or a row. Compare bedrooms, bathrooms and asking price per square metre. Choose **View on Argenprop** to check the original ad and its photos. The pins are approximate and older ads may change or expire.
3. Narrow the list with **Size** or **Beds**, then use the download button to save the filtered rows and links as a CSV.

On a phone, tap a price to see details and pinch to separate crowded pins. **Fit listings** brings the filtered results back into view. [See the phone layout](screenshots/demo-390.png).

## Search with Apify

Want fresh listings in Buenos Aires, Lima, Madrid, Mexico City, Santiago or São Paulo? Apify runs one search per selected source and layer. Open Lens maps the results in your browser. You can keep using the demo without signing up.

**[Create an Apify account](https://apify.com/sign-up?fpr=automatic&fp_sid=open-lens)** · [Already have an account? Open token settings](https://console.apify.com/settings/integrations)

The sign-up link is an affiliate link. We may earn a commission. We also earn from paid use of our search tools, which Apify calls Actors.

### What will I pay?

The demo is free. A fresh search uses your Apify credit. You see an estimate and choose a maximum run charge before starting. For example, the [Madrid Fotocasa search](#where-you-can-search) was estimated at **US$0.0125 for 20 results** at the recorded Free plan rates. [Check current pricing](https://apify.com/automatic/fotocasa-es-scraper/pricing) before confirming.

**Reading the results costs extra.** Apify bills the dataset read separately from the run limit. A run can cost credit even if it returns nothing. Adjusting filters, exploring the map and exporting CSV do not start another search.

### How to run a search

An Apify token lets Open Lens search on your account. Treat it like a password. Use a dedicated token and [verify what you’re running](#verify-what-youre-running) before entering it. We recommend a [reviewed local copy](#run-locally) for your first paid search.

1. Choose a city and sale preset, or open **Sources & layers** to check multiple portals and operations. After a search, use **Edit search** on desktop or **Search** on a phone to reopen the form. Open **Sign up or get an Apify token** to see all required Actor names.
2. In [Apify Console](https://console.apify.com/settings/integrations), choose **Create a new token**. Turn on [Limit token permissions](https://docs.apify.com/account/api-tokens/limited-permissions).
3. Under **Resource-specific permissions**, grant **Run** only for the listed Actors. Under **Running Actors**, choose **Restricted access** and disable full-permission Actors. Allow access to default run storages so Open Lens can read the results. This also grants write access to those storages.
4. Create and copy the token. Paste it into **Apify API token** in Open Lens. Choose **Review search cost**, expand **Request** to inspect each start URL and JSON input, then check the limits and confirm once. To start small, try just one Madrid Fotocasa sale run with a $0.0125 limit, allowing separately for the dataset read.
5. Check [your run in Apify](https://console.apify.com/actors/runs). If the search is interrupted, check its status before starting another. Clear the token in Open Lens and revoke it in Console when done.

The live flow has been tested with simulated responses. Actual billing, account permissions and listing availability depend on Apify and the portal.

## Where you can search

Select **Sale**, **Rent** or both for any portal in the chosen city. Each selection requests up to **20 results**. Some presets cover only the named district or comuna. City context layers use the whole city. The estimates use the Free event prices and default run memory from public Apify metadata on 12 December 2026. They assume all 20 rows arrive and all requested detail reads succeed. Rates and defaults can change. Check the linked Store page before running.

| Store Actor | Search area | Map coverage | Estimated USD |
| --- | --- | --- | ---: |
| [Argenprop](https://apify.com/automatic/argenprop-ar-scraper) | Buenos Aires | Portal map points, sometimes block-level | $0.028 |
| [ZonaProp](https://apify.com/automatic/zonaprop-ar-scraper) | Buenos Aires | Published exact points | $0.021 |
| [ML Inmuebles](https://apify.com/automatic/ml-inmuebles-scraper) | Buenos Aires, Mexico City, Santiago | Basic list or details with approximate pins | $0.04005 basic / $0.10005 with details |
| [Adondevivir](https://apify.com/automatic/adondevivir-pe-scraper) | Lima, Miraflores | Published exact points | $0.01205 |
| [Inmuebles24](https://apify.com/automatic/inmuebles24-mx-scraper) | Mexico City, Polanco | Published exact points | $0.045 |
| [Portal Inmobiliario](https://apify.com/automatic/portal-inmobiliario-scraper) | Santiago comuna | List and CSV only | $0.045 |
| [VivaReal / ZAP](https://apify.com/automatic/vivareal-zap-imoveis-scraper) | São Paulo | Full address and rooftop precision | $0.0125 |
| [Fotocasa](https://apify.com/automatic/fotocasa-es-scraper) | Madrid | Published exact points | $0.0125 |
| [Idealista](https://apify.com/automatic/idealista-scraper) | Madrid | Details enabled, exact points only | $0.075 |
| [Google Maps Places](https://apify.com/automatic/google-maps-places-scraper) | All six cities | One amenity category, published points | $0.025 |
| [Airbnb Stays](https://apify.com/automatic/airbnb-stays-scraper) | All six cities | Dated search, approximate locations | $0.00805 |

To check a rate, use the Actor’s public metadata at `https://api.apify.com/v2/acts/automatic~<actor-name>`. Compare the active `pricingInfos` entry and `defaultRunOptions.memoryMbytes` with the inputs in [actors.mjs](actors.mjs). The start event is billed once per GB, with a minimum of one event. Idealista includes listing details with phone lookups off.

**Mercado Libre** starts with **Paid Mercado Libre details** checked. Untick it in the search form or **Sources & layers** for list-only ML results. The setting covers both sale and rent. Basic costs an estimated $0.00005 + 20 × $0.002 = **$0.04005 per run**. Both modes request free card extras, including any published price drop, and can show supported card photos. Details add 20 × $0.003 = **$0.06 per run** for a total of **$0.10005**. Only this mode requests detail extras. It can supply map points, neighborhood, fees, gallery photos, approximate listing age and nearby amenity summaries from the ad. A seller may withhold any of them. The optional Google Maps layer is independent and costs extra.

**Argenprop** has two published memory defaults. Its [run settings](https://api.apify.com/v2/acts/automatic~argenprop-ar-scraper) show 4096 MB, while its [build](https://api.apify.com/v2/acts/automatic~argenprop-ar-scraper/builds/default) and Store description say 1024 MB. Open Lens uses the higher estimate of 4 × $0.0025 + 20 × $0.0009 = **$0.028**. At 1024 MB the same rows would cost $0.0205. Open Lens leaves memory to Apify. Check the actual allocation and charge in Console.

Each confirmation shows the estimate and an editable **maximum charge per run**. Open Lens sends that amount as `maxTotalChargeUsd` with a 300-second Actor timeout. The range is $0.00001–$0.11 with up to five decimal places. Single runs start at $0.11 and remember edits in the tab. The initial basic ML limit uses $0.04005 or your lower limit. Multi-run reviews start each cap at that run’s estimate. Adjust individual caps to set the total. Unused amounts never transfer between runs. A limit below the estimate may yield partial or empty results. Each Actor run has its own limit. After a successful run, Open Lens reads the dataset. Apify bills [post-run dataset access](https://docs.apify.com/actors/store#pricing-models) separately from the run limit. Even empty searches can incur start fees. Leaving the page stops local polling. It does not stop a started run on Apify. Check [your runs](https://console.apify.com/actors/runs) before retrying an interrupted search.

Compare the **estimate** and the **sum of the run caps** against the $5 monthly Free reference. Open Lens cannot see your balance. For example, both operations on all three Buenos Aires portals with ML details total 2 × ($0.028 + $0.021 + $0.10005) = **$0.29810** before reads. Adding Places ($0.005 + 20 × $0.001) and Stays ($0.00005 + 20 × $0.0004) brings that to **$0.33115**, or 6.623% of $5. Turning off ML details on both operations lowers that to **$0.21115**. Check Store pricing before you confirm.

Runs start one at a time with no automatic retries. **Stop queue & polling** prevents further Apify calls. A started run can still incur charges. A confirmed failed, timed-out or aborted Actor allows the next selection to proceed. An ambiguous response, changed run ID during polling, account error or unreadable dataset halts the queue. Completed layers remain available. Check Console before resubmitting, as a new search starts every selected run again.

## Read the map

- **Layers & sources** changes the map, list and CSV locally. Housing filters use one currency at a time under **Price**. Sale colors group asking prices within that currency. Rent, Place and Stay have distinct markers. Price sorts group results by layer and currency. Places and stays remain visible across housing filters until hidden. No currency conversion.
- Counts refer to ads or places. Repeated IDs and matching ad URLs within an operation collapse. Cross-posts can remain. The live point count uses distinct coordinate pairs. Pins may overlap or be approximate. Use the list to reach every result, including rows without usable coordinates. No address goes to a geocoder.
- Open a row for source, area basis, expenses in the supplied currency and a previous asking price where published on ML or Idealista. Unknown expense currencies stay unknown. Price per m² divides ask by the reported area, preferring covered or usable space. Ranges and areas under 10 m² are excluded from live unit comparisons. The neighborhood median requires three priced ads in the same operation, currency and area basis across the full search.
- **Gross asking yield** appears on a sale with at least three identifiable long-term rental comparables. We require the same named neighborhood, currency, bedroom count and explicit area basis, within 20% of the sale area. We assume monthly rent for long-term searches, exclude recognized conflicting periods and use 12 × median asking rent ÷ sale asking price. This omits vacancy, fees, taxes, financing and other costs. Samples can contain repeat homes and asking prices can differ from agreed prices.
- **Google Maps** adds up to 20 places for one category. **Airbnb** requests entire stays for two adults in USD for 1–27 nights from today (UTC) onward. Only matching returned dates qualify for a stay quote. Check final fees and availability at the source. Neither layer contributes to yields. We omit contact, host and seller fields from the UI and CSV.

## Save and compare

After a complete live search, open **Compare & save** and choose **Save this snapshot**. This stores only the city and preset selections, amenity category, observation time and aggregate counts and medians on this browser’s origin. Other pages on that origin can read them. No listings, travel dates, tokens, run identifiers or custom inputs are saved. Up to 12 searches with eight snapshots each fit in the library. The oldest snapshot rolls off when you save a ninth for that search.

Use **Saved searches** to restore settings, re-enter travel dates if needed and review the costs again. Nothing runs on a schedule or on restore. ML basic and detailed searches restore separately and never share historical samples. After repeating the same selection, **Compare & save** shows the latest observation against your last saved one. Medians use the full unfiltered sample for each portal, operation and currency with three or more priced, non-range ads. Changing inventory can move medians even if no seller changed a price. Context layers save as presets only. **Delete** removes one history and **Clear all saved searches** removes the library. With browser storage blocked, live and demo searches still work.

## Privacy and trust

Use a copy you trust. Give a dedicated token only the permissions needed to run the selected Actors, read their run status and access their default datasets. Revoke it after use. The page sends the token only in the Authorization header to `https://api.apify.com` and refuses redirects. It excludes the token from URLs, application logs, error messages and exports. Apify receives your city, requested sources and any selected dates or amenity. It retains run data under your account settings. Source datasets may include contact or seller information even when Open Lens omits it. ML requests card extras in both modes. Paid ML details also request neighborhood and amenity data.

Open Lens keeps your token in page memory only. It never writes it to browser storage. Reload, leave, use × or choose **Return to demo** to clear the field. Close other tabs separately. If you previously saved a token in an older copy, remove it from that site’s browser storage and revoke it in Apify Console.

The CDN sees a normal asset request. The demo map is local. Live tiles from OpenStreetMap reveal your IP and the viewed area. Links to ads and Apify open only when followed. Only **Show photos** loads live previews. Argenprop or Mercado Libre (`http2.mlstatic.com`) sees your IP when loading its images. Open Lens accepts up to eight recognized HTTPS photo paths per linked ad and sends no referrer. Galleries can be incomplete. The demo includes no third-party photos. A browser extension or compromised page could still read a pasted token.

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

There are **no analytics**. The only external script is Leaflet 1.9.4 from jsDelivr, pinned with SHA-256 Subresource Integrity (SRI). Its local fallback has the same digest. The page allows the Apify API, OpenStreetMap tiles, optional Argenprop and Mercado Libre listing images and the pinned script path.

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
