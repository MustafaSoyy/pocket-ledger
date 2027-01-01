"""Real Chromium smoke test with synthetic financial data only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        url = f"http://127.0.0.1:{server.server_port}/"
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome')
            context = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(url)
            page.locator("#add").click()
            page.locator("#amount").fill("125,50")
            page.locator("#note").fill("Synthetic lunch")
            page.locator("#entry-form button.primary").click()
            expect(page.locator("#recent")).to_contain_text("Synthetic lunch")
            expect(page.locator("#expense")).to_contain_text("125,50")
            page.locator("#budget-edit").click()
            page.locator("#limit").fill("1000")
            page.locator("#budget-form button.primary").click()
            expect(page.locator("#budget-note")).to_contain_text("874,50")
            page.evaluate("navigator.serviceWorker.ready")
            page.reload()
            page.wait_for_function("navigator.serviceWorker.controller !== null")
            expect(page.locator("#recent")).to_contain_text("Synthetic lunch")
            context.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            expect(page.locator("#recent")).to_contain_text("Synthetic lunch")
            expect(page.locator("#budget-note")).to_contain_text("874,50")
            expect(page.locator(".trend-row")).to_have_count(6)
            expect(page.locator("#trend-detail")).to_contain_text("125,50")
            before = page.evaluate("JSON.stringify(localStorage)")
            page.locator("#sample").click()
            expect(page.locator("#trend-detail")).to_contain_text("Örnek veri")
            page.locator(".trend-row").first.click()
            expect(page.locator("#trend-detail")).to_contain_text("2026-01")
            page.locator("#sample").click()
            assert page.evaluate("JSON.stringify(localStorage)") == before
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.screenshot(path="browser-preview.png", full_page=True)
            page.locator('[data-page="settings"]').click()
            prompts = []
            def reject_restore(dialog):
                prompts.append(dialog.message)
                dialog.dismiss()
            page.once('dialog', reject_restore)
            page.locator('#file').set_input_files({
                'name': 'empty.json', 'mimeType': 'application/json',
                'buffer': b'{"version":1,"transactions":[],"budgets":{}}',
            })
            page.wait_for_function("document.getElementById('file').files.length === 0")
            assert prompts and '0 işlem' in prompts[0]
            assert page.evaluate("JSON.stringify(localStorage)") == before
            with page.expect_download() as download:
                page.locator('#monthly-csv').click()
            assert download.value.suggested_filename.startswith('aylik-ozet-')
            assert not errors, errors
            context.close()
            browser.close()
        print("Chromium: transaction, budget, persistence and offline reload passed.")
    finally:
        server.shutdown()
        server.server_close()
        worker.join()


if __name__ == "__main__":
    main()
