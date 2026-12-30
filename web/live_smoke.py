"""Check discovery, public questions and source links in a fresh session with no visitor key."""

import os
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

HOST = "https://optimus-chat.vercel.app"
PROMPT = "What is the capital of Japan? Give only the English city name."


def check_keyless(page, calls):
    searches = []
    endpoint = HOST + "/api/research"
    page.on(
        "request",
        lambda r: (
            searches.append(r) if r.method == "POST" and r.url == endpoint else None
        ),
    )
    page.wait_for_selector("#accessBadge.standby")
    field = page.locator("#input")
    send = page.locator("#send")
    field.fill("17 times 9")
    send.click()
    page.wait_for_selector("#send:enabled")
    reply = page.locator(".message.assistant .content").last
    assert reply.inner_text().strip() == "17 * 9 = 153"
    assert not calls and not searches
    print(
        "Local calculator returned 153 without a provider or search request.",
        flush=True,
    )

    question = "latest Node.js version"
    field.fill(question)
    send.click()
    page.locator('#review [value="cancel"]').click()
    page.wait_for_selector("#send:enabled")
    assert not searches and not calls and field.input_value() == question
    print("Cancelling web research kept the question local.", flush=True)
    send.click()
    with page.expect_response(
        lambda r: r.url == endpoint and r.request.method == "POST", timeout=65000
    ) as response:
        page.locator("#lookup").click()
    assert response.value.ok, f"Search returned {response.value.status}"
    page.wait_for_selector("#send:enabled", timeout=65000)
    assert not calls and len(searches) == 1
    assert searches[0].post_data_json == {"question": question}
    links = page.locator(".message.assistant").last.locator("details a[href]")
    sources = response.value.json()["sources"]
    report = reply.inner_text()
    assert any(
        urlsplit(src["url"]).hostname == "nodejs.org"
        and urlsplit(src["url"]).scheme == "https"
        and re.fullmatch(r"v[0-9]+[.][0-9]+[.][0-9]+", src.get("version", ""))
        and src["version"].lstrip("v") in report
        and any(link.get_attribute("href") == src["url"] for link in links.all())
        for src in sources
    ), "No matching official Node.js version and citation rendered"
    print(
        f"Approved search returned {len(sources)} sources with a matching official release link."
    )


def check(page):
    calls = []
    endpoint = HOST + "/api/shared"
    page.on(
        "request",
        lambda r: calls.append(r) if r.method == "POST" and r.url == endpoint else None,
    )
    with page.expect_response(
        lambda r: r.url == endpoint and r.request.method == "GET"
    ) as status:
        page.goto(HOST, wait_until="domcontentloaded")
    assert status.value.ok, f"Shared discovery returned {status.value.status}"
    info = status.value.json()
    if info.get("enabled") is False:
        if os.environ.get("REQUIRE_NVIDIA") == "true":
            raise RuntimeError(
                "NVIDIA was required but the public endpoint is disabled."
            )
        print(
            "Shared AI disabled. Testing the key-free visitor experience.", flush=True
        )
        return check_keyless(page, calls)
    assert info.get("enabled") is True
    page.wait_for_selector("#accessBadge:not(.standby)")
    if "NVIDIA Free" not in page.locator("#modelName").inner_text():
        raise RuntimeError(
            "Expected the opt-in free endpoint. Other models are never called."
        )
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
        raise RuntimeError(
            f"Shared request failed with {result.value.status}. {reply[:150]}"
        )
    assert "tokyo" in reply.casefold(), "Expected Tokyo in the response"
    print(
        "The shared model answered Tokyo through a fresh browser with no visitor key."
    )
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
