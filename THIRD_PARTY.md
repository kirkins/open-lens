# Credits and reuse

## Maps

**Live searches** use the standard raster layer at `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. Keep **© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)** visible on the map, linked to the copyright page. Retain the credit in screenshots and include the copyright URL in print. The underlying data is available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).

The [OSMF tile usage policy](https://operations.osmfoundation.org/policies/tiles/) governs access to the public tile servers separately from data reuse. This site uses HTTPS, interactive viewing, normal browser caching, the browser's User-Agent and an origin Referer. Keep those defaults. Do not prefetch, scrape, bulk download, bypass caches or make offline packs from this service. Tests intercept tile requests. The public service has no availability guarantee and may block heavy use. Before scaling up, arrange suitable hosting and update the tile URL, attribution, privacy notice and image policy together.

**The offline map** in `buenos-aires.webp` is a static rendering from [OpenFreeMap](https://openfreemap.org/) vector tiles using © [OpenMapTiles](https://openmaptiles.org/), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Keep these three credits with the image and any screenshots showing it. The demo never downloads standard OSM raster tiles.

## Software and typography

- [Leaflet 1.9.4](https://leafletjs.com/) supplies the map. The local JavaScript and stylesheet in `vendor/` are covered by the [BSD 2-Clause license](vendor/LEAFLET-LICENSE). The integrity-checked CDN script is the same JavaScript served by [jsDelivr](https://www.jsdelivr.com/).
- [Inter](https://rsms.me/inter/) is bundled as `vendor/inter.woff2` under the [SIL Open Font License 1.1](vendor/INTER-LICENSE). Preserve the font license and copyright notice.

## Data and services

The synthetic examples in [demo.json](demo.json) are included under the project [MIT license](LICENSE). They contain no copied listing descriptions, photographs, identifiers or links. Live results come from third-party property portals via the user's Apify account. The project license grants no rights to those listings. Check the source's terms and applicable permissions before collecting, sharing or reusing live data.

Apify and portal names identify compatible services. Open Lens is independent. The Apify sign-up link is an affiliate link, and the authors may receive revenue from Actor usage.
