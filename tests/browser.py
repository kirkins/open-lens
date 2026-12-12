"""Run with Playwright for Python. No request leaves loopback, even in live mode."""
from functools import partial
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import os
import sys
import unittest

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/open-lens/"
PUBLISHED = set((ROOT / "site-files.txt").read_text().splitlines())
LEAFLET = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"
CAPTURE = "--screenshots" in sys.argv
if CAPTURE:
    sys.argv.remove("--screenshots")


class StaticHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        name = path.removeprefix(PREFIX) or "index.html"
        if not path.startswith(PREFIX) or name not in PUBLISHED:
            return self.send_error(404)
        self.path = "/" + name
        super().do_GET()

    def log_message(self, *args):
        pass


class Explorer(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), partial(StaticHandler, directory=ROOT))
        Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.origin = f"http://127.0.0.1:{cls.server.server_port}{PREFIX}"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(
            channel=os.getenv("PLAYWRIGHT_CHANNEL"), args=["--disable-gpu"]
        )

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        self.errors = []
        self.calls = []
        self.reject = False
        self.redirect_start = False
        self.deny_results = False
        self.tiles = []
        self.photos = []
        self.with_photos = False
        self.cdn_body = None
        self.local_scripts = []
        self.page = self.browser.new_page(service_workers="block")
        self.page.set_default_timeout(6000)
        self.page.on("pageerror", lambda e: self.errors.append(e.name))
        self.page.on("console", self.check_console)
        self.page.add_init_script("""
          document.addEventListener('securitypolicyviolation', event => {
            console.error('Policy violation ' + event.effectiveDirective);
          });
        """)
        self.page.route("**/*", self.route)

    def check_console(self, msg):
        if "dummy-input" in msg.text:
            self.errors.append("Credential in console")
        if msg.text.startswith("Policy violation "):
            self.errors.append(msg.text)

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def route(self, route):
        request = route.request
        host = urlsplit(request.url).hostname
        if "dummy-input" in request.url or "dummy-input" in (request.post_data or ""):
            self.errors.append("Credential in URL or body")
        if host != "api.apify.com":
            if "authorization" in request.headers:
                self.errors.append("Unexpected authorization header")
            if request.url.startswith(self.origin):
                name = request.url.removeprefix(self.origin) or "index.html"
                if name not in PUBLISHED:
                    self.errors.append("Asset absent from Pages manifest")
                if request.resource_type == "script":
                    self.local_scripts.append(name)
                return route.continue_()
            if request.url == LEAFLET:
                if self.cdn_body is not None:
                    return route.fulfill(body=self.cdn_body, content_type="application/javascript",
                                         headers={"Access-Control-Allow-Origin": "*"})
            elif host == "www.argenprop.com" and request.url.startswith("https://www.argenprop.com/static-content/"):
                self.photos.append(request)
                if request.url.endswith("/one.jpg"):
                    return route.fulfill(body=(ROOT / "buenos-aires.webp").read_bytes(), content_type="image/webp")
                return route.abort()
            elif host == "tile.openstreetmap.org":
                self.tiles.append(request)
            else:
                self.errors.append("Unexpected external request")
            return route.abort()
        self.calls.append(request)
        if request.headers.get("authorization") != "Bearer dummy-input":
            self.errors.append("Missing authorization")
        if self.reject:
            return route.fulfill(status=401, json={"error": "private text"})
        if request.method == "POST":
            if self.redirect_start:
                return route.fulfill(status=307, headers={"Location": self.origin + "index.html"})
            if self.deny_results:
                return route.fulfill(json={"data": {"id": "run1", "status": "SUCCEEDED", "defaultDatasetId": "items1"}})
            return route.fulfill(json={"data": {"id": "run1", "status": "RUNNING"}})
        if request.url.endswith("/actor-runs/run1"):
            return route.fulfill(json={"data": {"id": "run1", "status": "SUCCEEDED", "defaultDatasetId": "items1"}})
        if self.deny_results:
            return route.fulfill(status=403, json={"error": "private text"})
        if self.with_photos:
            return route.fulfill(json=[{
                "price": 140000, "currency": "USD", "areaM2": 55, "address": "Example",
                "latitude": -34.60, "longitude": -58.40, "url": "https://www.argenprop.com/sample--123",
                "photos": ["https://www.argenprop.com/static-content/123/one.jpg",
                           "https://www.argenprop.com/static-content/123/two.jpg"]
            }])
        return route.fulfill(json=[
            {"price": 75000, "currency": "EUR", "areaM2": 57, "address": "<b>Madrid</b>",
             "latitude": 40.41, "longitude": -3.69, "url": "https://www.fotocasa.es/sample"},
            {"price": 91000, "currency": "USD", "address": "No coordinates"},
        ])

    def welcome(self, width=1440, height=900):
        page = self.page
        page.set_viewport_size({"width": width, "height": height})
        page.goto(self.origin)
        expect(page.locator("#portal option").first).to_be_attached()
        expect(page.locator("#token")).to_be_visible()
        expect(page.locator("#token")).to_have_value("")
        expect(page.locator("#mode")).to_be_hidden()
        expect(page.locator("#results")).to_be_hidden()
        expect(page.locator(".record, .pin")).to_have_count(0)
        self.assertFalse(page.evaluate("performance.getEntriesByType('resource').some(e => e.name.endsWith('/demo.json'))"))
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
        self.assertEqual(self.calls, [])
        self.assertEqual(self.tiles, [])
        return page

    def test_welcome_without_token(self):
        for width, height in [(1440, 900), (390, 844), (320, 568)]:
            page = self.welcome(width, height)
            page.locator("#run").click()
            expect(page.locator("#token")).to_be_focused()
            expect(page.locator("#confirm")).to_be_hidden()
            self.assertEqual(self.calls, [])

    def test_token_setup(self):
        for width, height in [(1440, 900), (390, 844), (320, 568)]:
            page = self.welcome(width, height)
            setup = page.get_by_role("button", name="Sign up or get an Apify token")
            steps = page.locator("#steps")
            expect(steps).to_be_hidden()
            setup.press("Enter")
            expect(setup).to_have_attribute("aria-expanded", "true")
            expect(steps).to_be_visible()
            self.assertLessEqual(page.locator("main").evaluate("el => el.scrollWidth"), width)
            page.locator("#city").select_option(label="Madrid")
            expect(steps).to_contain_text("automatic/fotocasa-es-scraper")
            page.locator("#portal").select_option(label="Idealista")
            expect(steps).to_contain_text("automatic/idealista-scraper")
            page.get_by_role("button", name="Back to token field").click()
            expect(setup).to_have_attribute("aria-expanded", "false")
            expect(page.locator("#token")).to_be_focused()
            expect(page.locator("#token")).to_have_value("")
            expect(page.locator("#token")).to_be_in_viewport()
            self.assertEqual(page.evaluate("localStorage.length + sessionStorage.length"), 0)
            self.assertFalse(page.evaluate("performance.getEntriesByType('resource').some(e => e.name.endsWith('/demo.json'))"))
            self.assertEqual(self.calls, [])

    def test_signup_links_and_optional_demo(self):
        page = self.welcome(390, 844)
        page.locator("#setup").click()
        steps = page.locator("#steps")
        expect(steps.locator("li").first).to_contain_text("Affiliate link. We may earn a commission.")
        for name, url in [
            ("Sign up for Apify", "https://apify.com/sign-up?fpr=automatic&fp_sid=open-lens"),
            ("Apify Console", "https://console.apify.com/settings/integrations"),
            ("Limit token permissions", "https://docs.apify.com/account/api-tokens/limited-permissions"),
        ]:
            link = steps.get_by_role("link", name=name)
            expect(link).to_have_attribute("href", url)
            expect(link).to_have_attribute("target", "_blank")
            self.assertTrue({"noopener", "noreferrer"} <= set(link.get_attribute("rel").split()))
        page.locator("#demo").click()
        expect(page.locator("#mode")).to_have_text("Demo mode")
        page.set_viewport_size({"width": 1280, "height": 720})
        expect(steps).to_be_hidden()
        page.locator("#setup").click()
        expect(page.locator("#list")).to_be_visible()
        page.locator(".record").first.scroll_into_view_if_needed()
        expect(page.locator(".record").first).to_be_in_viewport()
        self.assertEqual(self.calls, [])

    def open(self, width=1440, height=900):
        page = self.welcome(width, height)
        page.locator("#demo").click()
        expect(page.locator(".record")).to_have_count(40)
        expect(page.locator(".pin")).to_have_count(38)
        page.evaluate("document.fonts.ready")
        page.locator(".leaflet-image-layer").evaluate("img => img.decode()")
        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
        self.assertEqual(self.calls, [])
        self.assertEqual(len(self.tiles), 0)
        self.assertTrue(page.locator(".pin").evaluate_all("""
          pins => pins.every(pin => {
            const box = pin.getBoundingClientRect();
            return box.left >= 0 && box.right <= innerWidth;
          })
        """))
        expect(page.locator(".leaflet-control-attribution")).to_contain_text("OpenStreetMap contributors")
        if CAPTURE and self._testMethodName in {"test_demo_filters_popup_csv", "test_mobile"}:
            page.screenshot(path=ROOT / "screenshots" / f"demo-{width}.png")
        return page

    def test_pinned_leaflet(self):
        self.cdn_body = (ROOT / "vendor/leaflet.js").read_bytes()
        self.open()
        self.assertNotIn("vendor/leaflet.js", self.local_scripts)

    def test_tampered_leaflet_falls_back(self):
        self.cdn_body = b"window.tampered = true"
        p = self.open()
        self.assertFalse(p.evaluate("Boolean(window.tampered)"))
        self.assertIn("vendor/leaflet.js", self.local_scripts)

    def test_demo_filters_popup_csv(self):
        p = self.open()
        p.locator(".pin:not(.small)").first.click()
        expect(p.locator(".leaflet-popup-content")).to_contain_text("m²")
        ad = "https://www.argenprop.com/departamento-en-venta-en-belgrano-2-ambientes--19556558"
        expect(p.locator(".leaflet-popup-content a")).to_have_attribute("href", ad)
        expect(p.locator(".leaflet-popup-content")).to_contain_text("1 bath")
        expect(p.locator(".leaflet-popup-content")).to_contain_text("$3,579/m²")
        expect(p.locator(".record-source").first).to_have_attribute("href", ad)
        self.assertEqual(self.photos, [])
        if CAPTURE:
            p.wait_for_timeout(400)
            p.screenshot(path=ROOT / "screenshots" / "listing.png")
        p.locator(".leaflet-popup-close-button").click()
        p.locator("#price summary").click()
        p.locator("#maxPrice").fill("100000")
        expect(p.locator(".record")).to_have_count(5)
        with p.expect_download() as download:
            p.locator("#download").click()
        data = download.value.path().read_text(encoding="utf-8-sig")
        self.assertEqual(len(data.splitlines()), 6)
        self.assertNotIn("136000", data)
        self.assertIn("https://www.argenprop.com/",data)
        expect(p.locator("#source")).to_contain_text("2 Dec 2026")
        p.locator("summary").nth(1).click()
        p.locator("#minSize").fill("500")
        expect(p.locator(".record")).to_have_count(0)
        p.locator(".empty button").click()
        expect(p.locator(".record")).to_have_count(40)
        p.locator("#plus").click()
        p.locator("#fit").click()
        p.get_by_text("List only", exact=False).first.click()
        expect(p.locator("#unmapped")).to_be_visible()
        expect(p.locator("#unmappedBody a")).to_have_attribute("href",p.locator(".record-source").nth(38).get_attribute("href"))

    def test_all_demo_references(self):
        p = self.open(320, 568)
        for i in range(40):
            p.locator(".record").nth(i).click()
            link = p.locator("#unmappedBody .ad-link")
            expect(link).to_be_in_viewport()
            expect(link).to_have_attribute("href",p.locator(".record-source").nth(i).get_attribute("href"))
            expect(link).to_have_attribute("target","_blank")
            expect(link).to_have_attribute("rel","noopener noreferrer")
            if i==27:
                expect(p.locator("#unmappedBody")).to_contain_text("Unusual area")
                expect(p.locator("#unmappedBody")).not_to_contain_text("/m²")
            p.locator("#unmapped .dismiss").click()
        self.assertEqual(self.photos, [])
        self.assertEqual(self.calls, [])

    def test_requested_photos_only(self):
        self.with_photos = True
        p = self.welcome()
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.locator("#start").click()
        p.locator(".record").first.click()
        self.assertEqual(self.photos, [])
        p.locator(".photo-link").click()
        p.locator("#preview img").evaluate("img => img.decode()")
        self.assertEqual(len(self.photos),1)
        p.locator("#next").click()
        expect(p.locator("#preview")).to_contain_text("Photo unavailable")
        self.assertEqual(len(self.photos),2)
        self.assertTrue(all("referer" not in photo.headers for photo in self.photos))
        p.locator("#gallery .dismiss").click()
        expect(p.locator(".ad-link")).to_be_visible()

    def test_demo_pan_and_fit(self):
        p = self.open(598, 828)
        pin = p.locator('.pin[aria-label*="Núñez"]').filter(has_text="$550K")
        toolbar = p.locator(".toolbar").bounding_box()
        start = pin.bounding_box()["y"]
        self.assertGreater(start, toolbar["y"] + toolbar["height"] + 8)
        image = p.locator(".leaflet-image-layer")
        width = image.bounding_box()["width"]
        p.mouse.move(460, 230)
        p.mouse.wheel(0, -145)
        p.wait_for_function("""y => document.querySelector('.pin[aria-label*="Núñez"]')
            .getBoundingClientRect().top > y + 125""", arg=start)
        self.assertEqual(image.bounding_box()["width"], width)
        pin.click()
        expect(p.locator(".leaflet-popup-content")).to_contain_text("Núñez")
        p.locator("#fit").click()
        expect(p.locator(".leaflet-popup-content")).to_have_count(0)
        self.assertAlmostEqual(pin.bounding_box()["y"], start, delta=2)
        p.mouse.move(460, 230)
        p.mouse.down()
        p.mouse.move(460, 385, steps=10)
        p.mouse.up()
        self.assertGreater(pin.bounding_box()["y"], start + 120)
        self.assertEqual(self.tiles, [])
        self.assertEqual(self.calls, [])

    def test_mobile(self):
        p = self.open(390, 844)
        p.locator("#openSearch").click()
        p.locator("#run").click()
        expect(p.locator("#token")).to_be_focused()
        p.locator("#closeSearch").click()
        p.locator("summary").last.click()
        p.locator("#minBeds").select_option("3")
        p.keyboard.press("Escape")
        self.assertTrue(0 < p.locator(".record").count() < 40)
        p.locator(".record").first.click()
        expect(p.locator(".leaflet-popup-content")).to_contain_text("Apartment")
        expect(p.locator(".ad-link")).to_be_in_viewport()
        self.assertEqual(self.calls, [])

    def test_mocked_search(self):
        p = self.welcome()
        p.locator("#city").select_option(label="Madrid")
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        expect(p.locator("#estimate")).to_contain_text("$0.0125")
        expect(p.locator("#cap")).to_have_value("0.11")
        p.locator("#cap").fill("0.0125")
        p.get_by_text("Cancel").click()
        self.assertEqual(self.calls, [])
        p.locator("#run").click()
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Collecting")
        expect(p.locator("#mode")).to_have_text("Live results")
        self.assertEqual([r.method for r in self.calls], ["POST", "GET", "GET"])
        start, poll, dataset = self.calls
        self.assertIn("automatic~fotocasa-es-scraper/runs?maxTotalChargeUsd=0.0125", start.url)
        self.assertEqual(start.post_data_json["maxResults"], 20)
        self.assertTrue(poll.url.endswith("/actor-runs/run1"))
        self.assertIn("/datasets/items1/items?", dataset.url)
        expect(p.locator(".pin")).to_have_count(1)
        self.assertTrue(self.tiles)
        self.assertTrue(all(r.headers.get("referer") == self.origin.removesuffix(PREFIX) + "/"
                            for r in self.tiles))
        expect(p.locator(".record")).to_contain_text("<b>Madrid</b>")
        expect(p.locator(".record b")).to_have_count(0)
        p.locator("#price summary").click()
        p.locator("#currency").select_option("USD")
        expect(p.locator(".pin")).to_have_count(0)
        expect(p.locator("#noPoints")).to_be_visible()
        expect(p.locator(".record")).to_contain_text("List only")
        self.assertEqual(p.evaluate("localStorage.length + sessionStorage.length"), 0)
        p.locator("#demo").click()
        expect(p.locator(".pin")).to_have_count(38)
        expect(p.locator("#token")).to_have_value("")

    def test_token_is_memory_only(self):
        p = self.open(390, 844)
        p.locator("#openSearch").click()
        token = p.locator("#token")
        expect(p.locator("#remember")).to_have_count(0)
        token.fill("dummy-input")
        self.assertEqual(p.evaluate("localStorage.length + sessionStorage.length"), 0)
        p.locator("#clear").click()
        expect(token).to_have_value("")
        token.fill("dummy-input")
        p.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted: true}))")
        expect(token).to_have_value("")
        token.fill("dummy-input")
        p.reload()
        expect(token).to_have_value("")
        self.assertEqual(p.evaluate("localStorage.length + sessionStorage.length"), 0)
        self.assertEqual(self.calls, [])

    def test_restored_tab_cannot_resume_authorization(self):
        p = self.welcome(390, 844)
        restore = """for (const type of ['pagehide', 'pageshow'])
            window.dispatchEvent(new PageTransitionEvent(type, {persisted: true}))"""
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.evaluate(restore)
        expect(p.locator("#confirm")).to_be_hidden()
        expect(p.locator("#token")).to_have_value("")
        self.assertEqual(self.calls, [])

        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Collecting")
        p.evaluate(restore)
        expect(p.locator("#token")).to_have_value("")
        expect(p.locator("#status")).to_contain_text("The run may still be active")
        expect(p.locator("#run")).to_be_enabled()
        self.assertEqual([r.method for r in self.calls], ["POST"])

    def test_redirect_is_not_followed(self):
        p = self.welcome()
        self.redirect_start = True
        requests = []
        p.on("request", lambda request: requests.append(request.url))
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Check Apify Console")
        self.assertNotIn(self.origin + "index.html", requests)
        self.assertEqual([r.method for r in self.calls], ["POST"])

    def test_completed_run_with_denied_results(self):
        p = self.open(320, 568)
        self.deny_results = True
        p.locator("#openSearch").click()
        p.locator("#city").select_option(label="Madrid")
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        expect(p.locator("#confirm")).to_contain_text("charges separately")
        self.assertTrue(p.locator("#confirm").evaluate("el => el.scrollWidth <= el.clientWidth"))
        p.locator("#cap").fill("0.02")
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Run completed.")
        expect(p.locator("#status")).to_contain_text("A new run may cost extra.")
        expect(p.locator("#status a")).to_have_attribute("href", "https://console.apify.com/view/runs/run1")
        expect(p.locator("#status")).not_to_contain_text("private text")
        expect(p.locator(".record")).to_have_count(40)
        self.assertEqual([r.method for r in self.calls], ["POST", "GET"])
        self.assertIn("maxTotalChargeUsd=0.02&timeout=300", self.calls[0].url)

    def test_blocked_storage(self):
        self.page.add_init_script("""
          for (const key of ['localStorage', 'sessionStorage']) {
            Object.defineProperty(window, key, {get() { throw Error('dummy-input'); }});
          }
        """)
        p = self.open()
        p.locator("#token").fill("dummy-input")
        expect(p.locator("body")).not_to_contain_text("dummy-input")
        p.locator("#run").click()
        expect(p.locator("#confirm")).to_be_visible()

    def test_network_exception_is_private(self):
        p = self.open()
        p.evaluate("() => { window.fetch = async () => { throw Error('dummy-input'); }; }")
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Could not load results")
        expect(p.locator("body")).not_to_contain_text("dummy-input")
        self.assertEqual(self.calls, [])

    def test_review_each_charge(self):
        p = self.open(390, 844)
        self.reject = True
        p.locator("#openSearch").click()
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        expect(p.locator("#estimate")).to_contain_text("$0.028")
        cap = p.locator("#cap")
        for value in ["", "-1", "0", "0.11001", "0.000001", "0.01&timeout=5"]:
            cap.fill(value)
            expect(p.locator("#start")).to_be_disabled()
        self.assertEqual(self.calls, [])
        cap.fill("0.02")
        expect(p.locator("#capNote")).to_contain_text("Below estimate")
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Check your Apify token")
        self.assertEqual(len(self.calls), 1)
        self.assertIn("maxTotalChargeUsd=0.02&", self.calls[0].url)
        p.locator("#portal").select_option(label="ML Inmuebles")
        p.locator("#run").click()
        expect(p.locator("#estimate")).to_contain_text("$0.10005")
        expect(cap).to_have_value("0.02")
        self.assertEqual(len(self.calls), 1)

    def test_auth_failure(self):
        p = self.open()
        self.reject = True
        p.locator("#token").fill("dummy-input")
        p.locator("#run").click()
        p.locator("#start").click()
        expect(p.locator("#status")).to_contain_text("Check your Apify token")
        expect(p.locator("body")).not_to_contain_text("private text")
        expect(p.locator(".record")).to_have_count(40)
        self.assertEqual(len(self.calls), 1)
        p.reload()
        expect(p.locator("#token")).to_have_value("")


if __name__ == "__main__":
    unittest.main()
