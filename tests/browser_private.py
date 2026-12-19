"""Parcours optionnel de l'édition privée complète 2025 avec ses archives 2020–2024."""
import argparse
import csv
import io
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def verify(atlas, chromium, captures):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chromium)
        page = browser.new_page(offline=True, reduced_motion="reduce", viewport={"width": 1280, "height": 900})
        page.set_default_timeout(45000)
        errors, requests = [], []
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("request", lambda r: requests.append(r.url))
        url = "https://atlas.test/Atlas.html"
        page.route(url, lambda route: route.fulfill(path=atlas, content_type="text/html; charset=utf-8"))
        page.goto(url)
        page.wait_for_selector(".summary")

        def check(name):
            print(name, flush=True)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            if captures:
                page.screenshot(path=captures / (name + ".png"))

        # La question ouverte arrive directement dans l'atelier depuis la recherche.
        idea = "Comment caractériser la vessie neurogène grâce au traitement du signal urodynamique ?"
        page.fill("#q", idea)
        page.click(".project-link")
        assert page.input_value("#idea") == idea
        page.click("#analyze")
        topic = page.locator('[data-concept="topic"][data-value="vessie neurogène"]')
        topic.click()
        page.click(".project-card .primary")
        page.wait_for_selector(".suggestion")
        check("perspectives")
        page.click(".suggestion button")
        page.wait_for_selector("#outside")
        page.click('[data-example="0"]')
        page.click(".project-card .primary")
        page.check("#include-partial")
        page.check("#orcid-only")
        assert page.is_disabled("#include-partial")
        page.uncheck("#orcid-only")
        page.uncheck("#include-partial")
        page.locator("[data-feedback]").first.select_option("contact")
        with page.expect_download() as downloaded:
            page.click("#download-ratings")
        raw = downloaded.value.path().read_text()
        assert "neurog" not in raw and "urodynamique" not in raw
        assert json.loads(raw)["ratings"][0]["rank"] == 1
        page.locator(".leads .person").first.click()
        assert page.locator("main").evaluate("el=>el.inert")
        page.locator("[data-similar] summary").first.click()
        page.wait_for_selector(".similar .record-people")
        check("proches")
        page.locator(".archive summary").first.click()
        assert page.locator(".archive a").count() > 0
        page.keyboard.press("Escape")
        page.locator(".leads [data-pick]").first.click()
        page.locator(".leads>div:last-child [data-pick]").first.click()
        page.fill('[name="method"]', "apprentissage profond")
        page.click(".project-card .primary")
        assert page.locator("#project-brief [data-drop]").count() == 2
        page.locator(".leads>div:last-child [data-pick]").first.click()
        with page.expect_download() as downloaded:
            page.click("#project-brief [data-note]")
        note = downloaded.value.path().read_text()
        assert "MiniLM" in note and "2020–2025" in note
        assert "apprentissage profond" in note and "traitement du signal" in note
        assert "neurog" not in page.evaluate("JSON.stringify([localStorage,sessionStorage,location.href])")
        page.locator(".bridge-link").first.click()
        page.wait_for_selector("#path-results > *")
        page.click(".introductions summary")
        if page.locator("#cross-only").count():
            page.check("#cross-only")
        check("contacts")
        page.locator("[data-bridge]").first.click()
        page.wait_for_function("document.querySelectorAll('.path-steps li').length===2")
        assert page.locator(".path-steps a").count() == 2
        check("chemin")
        page.select_option("#path-period", "recent")
        page.wait_for_selector("#path-results > *")
        page.select_option("#path-period", "all")
        page.set_viewport_size({"width": 375, "height": 820})
        check("chemin-mobile")
        page.click('#nav a[href="#/trends"]')
        page.select_option("#obs-view", "signals")
        page.wait_for_selector("#matrix td")
        assert 1 <= page.locator("#matrix tbody tr").count() <= 20
        with page.expect_download() as downloaded:
            page.click("#obs-csv")
        text = downloaded.value.path().read_text(encoding="utf-8-sig")
        entries = list(csv.DictReader(io.StringIO(text), delimiter=";"))
        assert len(entries) == page.locator("#matrix tbody tr").count() * 6
        assert entries[0]["period_1"] == "2020–2022"
        assert float(entries[0]["change_pp"]) > 0
        print("Première expression", entries[0]["label"], flush=True)
        page.locator("#matrix tbody tr").first.locator("button:enabled").last.click()
        page.wait_for_selector("#obs-detail .record-people button")
        check("titles-mobile")
        page.locator("#obs-detail .record-people button").first.click()
        page.wait_for_selector("#person-name")
        page.click("#dclose")
        page.select_option("#obs-window", "1")
        assert "2020 → 2025" in page.locator("#obs-summary").inner_text()
        page.click("#lang")
        assert "Rising phrases" in page.locator("#obs-view").inner_text()
        check("trends-en")
        assert requests == [url], requests
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("atlas", type=Path)
    parser.add_argument("--chromium")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    verify(args.atlas, args.chromium, args.captures)
