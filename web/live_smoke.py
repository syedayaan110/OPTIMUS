"""Verify the public consent flow with one synthetic, non-personal question."""

from playwright.sync_api import sync_playwright

HOST = "https://optimus-chat.vercel.app"
PROMPT = "What is the capital of Japan? Give only the English city name."


def check(page):
    calls = []
    endpoint = HOST + "/api/shared"
    page.on(
        "request",
        lambda r: calls.append(r) if r.method == "POST" and r.url == endpoint else None,
    )
    page.goto(HOST, wait_until="domcontentloaded")
    page.wait_for_selector("#accessBadge:not(.standby)")
    if "NVIDIA Free" not in page.locator("#modelName").inner_text():
        raise RuntimeError("Expected the opt-in free endpoint. Other models are never called.")
    field = page.locator("#input")
    dialog = page.locator("#freeConsent")
    field.fill(PROMPT)
    page.locator("#send").click()
    dialog.locator('[value="cancel"]').click()
    assert not calls and field.input_value() == PROMPT
    print("Cancel kept the draft and sent no shared request.", flush=True)
    page.locator("#send").click()
    with page.expect_response(
        lambda r: r.url == endpoint and r.request.method == "POST", timeout=65000
    ) as result:
        dialog.locator('[value="agree"]').click()
    page.wait_for_selector("#send:enabled", timeout=65000)
    assert len(calls) == 1
    assert calls[0].post_data_json["messages"] == [{"role": "user", "content": PROMPT}]
    reply = page.locator(".message.assistant .content").last.inner_text().strip()
    if result.value.status != 200:
        raise RuntimeError(f"Shared request failed with {result.value.status}. {reply[:150]}")
    assert "tokyo" in reply.casefold(), "Expected Tokyo in the response"
    print("The shared model answered Tokyo through a fresh browser with no visitor key.")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#accessBadge:not(.standby)")
    field.fill(PROMPT)
    page.locator("#send").click()
    dialog.locator('[value="cancel"]').click()
    assert len(calls) == 1
    print("Reload required fresh consent.")


if __name__ == "__main__":
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        try:
            check(browser.new_page(service_workers="block"))
        finally:
            browser.close()
