import test from "node:test";
import assert from "node:assert/strict";
import { route, searchQuestion, liveKind } from "./public/live.js";
import { directLookup, solar } from "./live-data.js";
import { research } from "./retrieval.js";
import { dateFor, placeRequest } from "./places.js";

const original = "sunset timing balrampur uttar pradesh on 31st deceember 2026";
const city = {
  id: 1277525,
  name: "Balrāmpur",
  feature_code: "PPLA2",
  latitude: 27.42949,
  longitude: 82.18545,
  admin1: "Uttar Pradesh",
  country: "India",
  country_code: "IN",
  timezone: "Asia/Kolkata",
  population: 77396,
};
const other = {
  ...city,
  admin1: "Chhattisgarh",
  latitude: 23.6,
  longitude: 83.6,
  id: 9999,
  population: 11000,
};
const now = Date.parse("2026-12-30T19:25:00Z");
const places = async () => ({ results: [other, city] });
const answer = (q, fetcher = places, instant = now) =>
  directLookup(q, fetcher, AbortSignal.timeout(5000), instant);

test("a dated solar query bypasses search providers and disambiguates the state", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(new URL(url));
    return Response.json(await places());
  });
  assert.equal(route(original), "research");
  const r = await research(original, "unused-test-key");
  assert.equal(r.direct, true);
  assert.match(
    r.reply,
    /^Sunset at 5:17 PM IST — Balrampur, Uttar Pradesh, India, 31 December 2026\./,
  );
  assert.doesNotMatch(r.reply, /sunrise|factbook|doi\.org|abstract/i);
  assert.deepEqual(
    r.sources.map((s) => s.kind),
    ["Solar calculation", "Location"],
  );
  assert.equal(r.sources[0].date, "2026-12-31");
  assert.equal(r.sources[1].url, "https://www.geonames.org/1277525");
  assert.deepEqual(
    calls.map((x) => [x.hostname, x.searchParams.get("name")]),
    [["geocoding-api.open-meteo.com", "balrampur"]],
  );
});
test("both events, different input formats and state abbreviations agree", async () => {
  for (const day of [
    "2026-12-31",
    "31/12/2026",
    "December 31st, 2026",
    "31 Dec 2026",
    "today",
  ]) {
    const r = await answer("sunrise and sunset in Balrampur, UP on " + day);
    assert.match(r.reply, /Sunrise at 6:51 AM IST · Sunset at 5:17 PM IST/);
    assert.equal(r.sources[0].date, "2026-12-31");
  }
  assert.match(
    (
      await answer(
        "what time does the sun set in Balrampur Uttar Pradesh tomorrow?",
      )
    ).reply,
    /1 January 2027/,
  );
  assert.equal(dateFor(0, "America/New_York", now), "2026-12-30");
  assert.equal(dateFor(0, "Asia/Kolkata", now), "2026-12-31");
});
test("new lookups stay independent and date follow-ups retain only public context", async () => {
  const history = [{ role: "user", content: original }];
  const next = searchQuestion("tomorrow?", history);
  assert.equal(next, original + " — and tomorrow?");
  assert.equal((await answer(next)).sources[0].date, "2027-01-01");
  assert.equal(
    searchQuestion("What time is it in London?", history),
    "What time is it in London?",
  );
  for (const field of ["localOnly", "private", "file", "error"]) {
    const prior = [{ ...history[0], [field]: true }];
    assert.doesNotMatch(searchQuestion("tomorrow?", prior), /balrampur/i);
  }
  assert.equal(route(original, "offline"), "direct");
  assert.equal(route(original + " without web"), "direct");
  assert.equal(route(original, "auto", null, true), "document");
  assert.equal(route(original + " password"), "private");
  for (const q of [
    "What is the exam date in India?",
    "What is the release date for Python?",
    "Explain sunset colours",
    "Write a poem about sunset",
    "What time complexity does binary search have?",
    "current time in Python",
    "history of the weather in London",
  ])
    assert.equal(liveKind(q), "");
});
test("missing and invalid inputs do not silently select today or leak to a general search", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected fetch");
  });
  for (const q of [
    "sunset today",
    "sunrise near me",
    "sunset in Balrampur UP on 31st February 2026",
    "sunrise in Paris 2026-13-21",
    "sunset in London on 5 Maybe 2027",
    "sunset in New York today and tomorrow",
    "live score India vs Australia",
  ]) {
    const r = await research(q);
    assert.equal(r.direct, true);
    assert.deepEqual(r.sources, []);
    assert.match(r.reply, /city|date|live value/i);
  }
  assert.equal(calls.mock.callCount(), 0);
  assert.throws(() =>
    placeRequest("sunset 2026-12-31 and 2027-01-01 in London"),
  );
});
test("unknown city, conflicting region, ambiguous names and provider failures fail closed", async () => {
  assert.match((await answer("sunset Balrampur")).reply, /More than one city/);
  assert.match(
    (await answer("sunset in Balrampur Bihar")).reply,
    /couldn't match/,
  );
  assert.match(
    (await answer("sunset in Paris", async () => ({ results: [] }))).reply,
    /couldn't match/,
  );
  assert.match(
    (
      await answer(original, async () => {
        throw Error("unavailable");
      })
    ).reply,
    /couldn't verify/,
  );
  const bad = { ...city, latitude: 101 };
  assert.equal(
    (await answer(original, async () => ({ results: [bad] }))).sources.length,
    0,
  );
});
test("northern summer and daylight saving times are evaluated on the correct local date", async () => {
  const polar = async () => ({
    results: [
      {
        ...city,
        name: "Tromsø",
        country: "Norway",
        country_code: "NO",
        admin1: "Troms",
        timezone: "Europe/Oslo",
        latitude: 69.65,
        longitude: 18.96,
      },
    ],
  });
  assert.match(
    (await answer("sunset Tromsø Norway 21 June 2026", polar)).reply,
    /high latitudes/,
  );
  const london = async () => ({
    results: [
      {
        ...city,
        name: "London",
        country: "United Kingdom",
        country_code: "GB",
        admin1: "England",
        timezone: "Europe/London",
        latitude: 51.5,
        longitude: -0.11,
      },
    ],
  });
  assert.match(
    (
      await answer(
        "What is the time in London?",
        london,
        Date.parse("2026-06-01T23:05Z"),
      )
    ).reply,
    /12:05 AM (?:BST|GMT\+1).*2 June 2026/,
  );
  assert.match(
    (await answer("what time is it in Balrampur UP?")).reply,
    /12:55 AM IST.*31 December 2026/,
  );
});
test("dated FX quotes require the requested currency pair and recent positive data", async () => {
  const row = { base: "USD", quote: "INR", rate: 85.5, date: "2026-12-29" };
  const good = await answer("25 USD to INR", async () => row);
  assert.match(
    good.reply,
    /25 USD ≈ 2137.5 INR.*29 December 2026 reference rate/,
  );
  for (const bad of [
    { base: "EUR" },
    { quote: "JPY" },
    { rate: 0 },
    { date: "2024-01-01" },
    { date: "2027-01-01" },
  ])
    assert.deepEqual(
      (await answer("USD to INR", async () => ({ ...row, ...bad }))).sources,
      [],
    );
  for (const q of [
    "1,000 USD to INR",
    "USD to INR on 31 December",
    "1 million USD to INR",
    "-5 USD to INR",
  ])
    assert.equal((await answer(q, async () => row)).sources.length, 0);
});
test("stale, incomplete or unitless weather data never becomes a current reading", async () => {
  const mock = (age, unit) => async (url) =>
    url.includes("geocoding")
      ? places()
      : {
          properties: {
            meta: {
              updated_at: new Date(now - age).toISOString(),
              units: { air_temperature: unit },
            },
            timeseries: [
              {
                time: new Date(now).toISOString(),
                data: { instant: { details: { air_temperature: 12 } } },
              },
            ],
          },
        };
  const q = "temperature in Balrampur UP today";
  assert.match((await answer(q, mock(0, "celsius"))).reply, /12 °C forecast/);
  assert.equal((await answer(q, mock(86400000, "celsius"))).sources.length, 0);
  assert.equal((await answer(q, mock(0, undefined))).sources.length, 0);
  assert.equal(
    (await answer("weather tomorrow Balrampur UP", mock(0, "celsius"))).sources
      .length,
    0,
  );
});
test("a news headline must match the topic and date", async (t) => {
  const rss = (id, title, age) =>
    "<item><title>" +
    title +
    "</title><link>https://news.google.com/rss/articles/" +
    id +
    "</link><pubDate>" +
    new Date(Date.now() - age).toUTCString() +
    "</pubDate></item>";
  t.mock.method(globalThis, "fetch", async (url) => {
    if (!url.includes("news.google.com")) throw Error("no data");
    return new Response(
      "<rss>" +
        rss("1", "India growth report", 0) +
        rss("2", "Balrampur India growth report", 7 * 86400000) +
        rss("3", "Balrampur India growth report", 0) +
        "</rss>",
    );
  });
  const r = await research("latest Balrampur India growth report news");
  assert.deepEqual(
    r.sources.map((s) => s.url),
    ["https://news.google.com/rss/articles/3"],
  );
});

test("unbundled solar lookups use only an observatory record for the requested city, date and UTC offset", async () => {
  const point = {
    label: "Balrampur, Uttar Pradesh, India",
    zone: city.timezone,
    lat: city.latitude,
    lon: city.longitude,
    link: "https://www.geonames.org/1277525",
  };
  const read = (overrides = {}, coordinates = [82.1855, 27.4295]) =>
    solar(
      point,
      "2026-12-31",
      ["Set"],
      async (url) => {
        const req = new URL(url);
        assert.equal(req.hostname, "aa.usno.navy.mil");
        assert.equal(req.searchParams.get("date"), "2026-12-31");
        assert.equal(req.searchParams.get("tz"), "5.5");
        return {
          geometry: { coordinates },
          properties: {
            data: {
              year: 2026,
              month: 12,
              day: 31,
              tz: 5.5,
              sundata: [{ phen: "Set", time: "17:17" }],
              ...overrides,
            },
          },
        };
      },
      AbortSignal.timeout(3000),
      () => null,
    );
  const r = await read();
  assert.match(r.reply, /^Sunset at 5:17 PM IST/);
  assert.equal(r.sources[0].kind, "Solar times");
  for (const invalid of [
    { tz: 5 },
    { day: 30 },
    { sundata: [] },
    { sundata: [{ phen: "Set", time: "24:61" }] },
  ])
    await assert.rejects(read(invalid), /couldn't verify/);
  await assert.rejects(read({}, [82.1, 27.6]), /couldn't verify/);
});

// The same town name can be present in several districts of one state.
const tanda = {
  ...city,
  name: "Tāndā",
  id: 1255024,
  feature_code: "PPL",
  latitude: 26.54953,
  longitude: 82.65841,
  admin2: "Ambedkar Nagar District",
  population: 88073,
};
const rampur = {
  ...tanda,
  name: "Tānda",
  id: 1255023,
  latitude: 28.97621,
  longitude: 78.94187,
  admin2: "Rampur",
  population: 44822,
};
const towns = async (url) => ({
  results:
    new URL(url).searchParams.get("name").toLowerCase() === "tanda"
      ? [rampur, tanda]
      : [],
});
test("Tanda queries resolve the requested district, including joined words and UP", async () => {
  for (const place of [
    "tanda ambedkarnagar up",
    "tanda ambedkarnagar UP",
    "Tanda, Ambedkar Nagar, Uttar Pradesh",
    "Tanda Ambedkar Nagar District UP India",
    "Tanda, Dist. Ambedkar Nagar, U.P.",
    "Tanda Ambedkar Nagar",
  ]) {
    const q = "sunrise timing " + place + " on 31st december 2026";
    const calls = [];
    const r = await answer(q, async (url) => {
      calls.push(new URL(url).searchParams.get("name"));
      return towns(url);
    });
    assert.match(
      r.reply,
      /^Sunrise at 6:47 AM IST — Tanda, Ambedkar Nagar, Uttar Pradesh, India, 31 December 2026\./,
      place + " gave " + r.reply,
    );
    assert.equal(r.sources[1].url, "https://www.geonames.org/1255024");
    assert.equal(r.direct, true);
    if (place.startsWith("tanda ")) assert.deepEqual(calls, ["tanda"]);
  }
});
test("district selection keeps same-state towns distinct and rejects conflicting qualifiers", async () => {
  const alternate = await answer(
    "sunrise in Tanda Rampur district UP 31 December 2026",
    towns,
  );
  assert.equal(alternate.sources[1].url, "https://www.geonames.org/1255023");
  assert.match(alternate.reply, /Tanda, Rampur, Uttar Pradesh/);
  const ambiguous = await answer("sunrise in Tanda UP", towns);
  assert.match(ambiguous.reply, /district/i);
  assert.match(ambiguous.reply, /Ambedkar Nagar/);
  assert.match(ambiguous.reply, /Rampur/);
  for (const place of [
    "Tanda Akbarpur UP",
    "Tanda Ambedkar Nagar Bihar",
    "Tanda Ambedkar UP",
    "Tanda Rampur Ambedkar Nagar UP",
    "Tanda Ambedkarnagar UP Canada",
  ]) {
    const r = await answer("sunrise in " + place, towns);
    assert.equal(r.sources.length, 0, place);
    assert.match(r.reply, /couldn't match/);
  }
});
test("multiword cities still work with district, state and country qualifiers", async () => {
  const rows = async (url) => ({
    results:
      new URL(url).searchParams.get("name") === "New Town"
        ? [{ ...city, name: "New Town", admin2: "Example District" }]
        : [],
  });
  const r = await answer("What time is it in New Town Example UP India?", rows);
  assert.match(
    r.reply,
    /12:55 AM IST — New Town, Example, Uttar Pradesh, India/,
  );
});
