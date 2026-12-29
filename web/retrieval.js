import {
  terms,
  match,
  secret,
  injection,
  current,
} from "./public/intelligence.js";

const agent = "OptimusResearch/3.0 (https://github.com/syedayaan110/OPTIMUS)";
const hosts = new Set([
  "news.google.com",
  "api.met.no",
  "www.wikidata.org",
  "endoflife.date",
  "europepmc.org",
  "doi.org",
  "en.wikipedia.org",
  "www.ebi.ac.uk",
  "api.crossref.org",
  "docs.python.org",
  "www.python.org",
  "pypi.org",
  "registry.npmjs.org",
  "developer.mozilla.org",
  "nodejs.org",
  "feeds.bbci.co.uk",
  "www.bbc.com",
  "www.bbc.co.uk",
  "www.theguardian.com",
  "www.nasa.gov",
  "api.search.brave.com",
  "www.who.int",
  "www.nature.com",
  "www.un.org",
  "react.dev",
  "www.rbi.org.in",
  "openai.com",
  "www.anthropic.com",
  "www.isro.gov.in",
  "science.nasa.gov",
  "www.pib.gov.in",
  "www.espncricinfo.com",
  "www.mea.gov.in",
  "www.pmindia.gov.in",
  "www.whitehouse.gov",
  "www.cdc.gov",
  "www.gov.uk",
  "vercel.com",
  "developer.android.com",
  "learn.microsoft.com",
  "www.aljazeera.com",
  "www.thehindu.com",
  "indianexpress.com",
  "techcrunch.com",
  "www.theverge.com",
  "apnews.com",
  "www.reuters.com",
]);
export function trusted(raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      hosts.has(u.hostname)
    )
      return u;
  } catch {}
}
async function read(url, signal, headers = {}) {
  if (!trusted(url)) throw Error("Not a source");
  const res = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(9700)]),
    redirect: "error",
    headers: {
      "User-Agent": agent,
      Accept:
        "text/html,application/json,application/rss+xml,application/xml;q=0.9,*/*;q=0.7",
      ...headers,
    },
  });
  if (!res.ok || !res.body) throw Error("Unavailable");
  const reader = res.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    raw = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1500000) throw Error("Large response");
      raw += decoder.decode(value, { stream: true });
    }
    return raw + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
  }
}
const json = async (...args) => JSON.parse(await read(...args));
function clean(s = "") {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]{0,900}>/g, " ")
    .replace(/&#8212;|&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&rsquo;/g, "’")
    .replace(
      /&(amp|nbsp|quot|apos|lt|gt|#39|#8217|#8211);/g,
      (_, k) =>
        ({
          amp: "&",
          nbsp: " ",
          quot: '"',
          apos: "'",
          lt: "<",
          gt: ">",
          "#39": "'",
          "#8217": "’",
          "#8211": "–",
        })[k],
    )
    .replace(/\s+/g, " ")
    .trim();
}
const safe = (s) => !secret.test(s) && !injection.test(s);
const collect = async (group) =>
  (await Promise.allSettled(group)).flatMap((r) =>
    r.status === "fulfilled" ? r.value : [],
  );
const esc = encodeURIComponent;
const select = (txt, w) =>
  txt
    .split(/(?<=[.!?])\s+|\n+/u)
    .map(clean)
    .filter(
      (t) =>
        t.length >= 22 &&
        safe(t) &&
        !/(video can not be played|video cannot be played|enable javascript|cookie policy|sign up for|subscribe to|all rights reserved)/i.test(
          t,
        ),
    )
    .sort((a, b) => match(b, w) - match(a, w))
    .slice(0, 3)
    .join(" ")
    .slice(0, 840);
function source(title, url, text, kind, words, date = "", extra = {}) {
  const passage = select(text, words);
  title = clean(title).slice(0, 180);
  const overlap = match(title + " " + passage, words);
  const exact = terms(title).join(" ") === words.join(" ");
  const score =
    (exact ? 5 : 0) +
    match(title, words) * 2 +
    overlap +
    (kind === "Official" ? 6 : 0);
  if (
    !passage ||
    !title ||
    !safe(title) ||
    !safe(passage) ||
    !trusted(url) ||
    (kind !== "Official" &&
      overlap < Math.min(3, Math.ceil(words.length * 0.65)))
  )
    return [];
  return [{ title, url, text: passage, kind, date, score, ...extra }];
}
async function article(url, w, signal, kind = "Page", date = "") {
  const html = (await read(url, signal)).replace(
    /<(script|style|nav|footer|header|aside|form)\b[^>]*>[\s\S]*?<\/\1>/gi,
    " ",
  );
  const name = clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
  const paragraphs = Array.from(
    html.matchAll(/<p\b[^>]*>([\s\S]{1,6000}?)<\/p>/gi),
    (m) => clean(m[1]),
  );
  return source(name, url, paragraphs.join("\n"), kind, w, date);
}
async function wiki(w, signal, expand) {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&generator=search&gsrlimit=4&prop=extracts%7Cinfo%7Cextlinks&ellimit=60&exintro=1&explaintext=1&exchars=1800&inprop=url&gsrsearch=" +
    esc(w.join(" "));
  const data = await json(url, signal);
  const pages = (data.query?.pages || []).filter(
    (p) =>
      p.ns === 0 &&
      p.extract &&
      p.fullurl?.startsWith("https://en.wikipedia.org/wiki/"),
  );
  const refs = pages.flatMap((p) =>
    source(p.title, p.fullurl, p.extract, "Reference", w),
  );
  if (!expand) return refs;
  const urls = new Set();
  for (const page of pages) {
    if (!refs.some((r) => r.url === page.fullurl)) continue;
    for (const { url } of page.extlinks || []) {
      const u = trusted(url);
      if (
        !u ||
        u.search ||
        u.hash ||
        u.pathname.length < 5 ||
        /\.(pdf|jpg|png|zip|mp4)$/i.test(u.pathname) ||
        u.hostname.startsWith("api.")
      )
        continue;
      if (match(u.pathname, w) > 0) urls.add(u.href);
    }
  }
  const more = await collect(
    [...urls].slice(0, 2).map((url) => article(url, w, signal)),
  );
  return [...refs, ...more];
}
async function papers(w, signal) {
  const results = await json(
    "https://www.ebi.ac.uk/europepmc/webservices/rest/search?resultType=core&format=json&pageSize=5&query=" +
      esc(w.join(" ") + " AND HAS_ABSTRACT:y"),
    signal,
  );
  return (results.resultList?.result || [])
    .filter(
      (p) =>
        p.abstractText &&
        /^[a-z0-9]+$/i.test(p.id) &&
        /^[A-Z]+$/.test(p.source),
    )
    .flatMap((p) =>
      source(
        p.title,
        "https://europepmc.org/article/" + p.source + "/" + p.id,
        clean(p.abstractText),
        "Abstract",
        w,
        p.firstPublicationDate,
      ),
    );
}
async function crossref(w, signal) {
  const result = await json(
    "https://api.crossref.org/works?rows=5&filter=has-abstract:true&select=title,DOI,abstract,published&query.title=" +
      esc(w.join(" ")),
    signal,
  );
  return (result.message?.items || [])
    .filter((p) => p.abstract && /^10\.\d{4,9}\/[^\s?#]+$/.test(p.DOI))
    .flatMap((p) =>
      source(
        p.title?.[0],
        "https://doi.org/" + p.DOI,
        clean(p.abstract),
        "Abstract",
        w,
        p.published?.["date-parts"]?.[0]?.join("-"),
      ),
    );
}
async function headlines(url, w, signal) {
  const feed = await read(url, signal);
  const items = feed
    .split(/<item\b/)
    .slice(1, 70)
    .map((item) => {
      const href = clean(item.match(/<link>([\s\S]*?)<\/link>/)?.[1]);
      const title = clean(item.match(/<title>([\s\S]*?)<\/title>/)?.[1]);
      const d = Date.parse(
        clean(item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]),
      );
      return { href, title, d, score: match(title, w) };
    })
    .filter(
      (x) =>
        trusted(x.href) &&
        x.d <= Date.now() + 600000 &&
        x.d > Date.now() - 7 * 86400000 &&
        (!w.length || x.score),
    )
    .sort((a, b) => b.score - a.score || b.d - a.d);
  return collect(
    items
      .slice(0, 2)
      .map((x) =>
        article(
          x.href,
          w,
          signal,
          "News",
          new Date(x.d).toISOString().slice(0, 10),
        ),
      ),
  );
}
// Snippet destinations are only clickable. They never become server fetch targets.
export function webExcerpt(row, words, provider) {
  try {
    const u = new URL(row.url);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) ||
      /\.(local|lan|home|internal|localhost|test|invalid)$/i.test(u.hostname) ||
      u.href.length > 1800 ||
      /[?&](?:token|key|auth|secret)=/i.test(u.search)
    )
      return [];
    const title = clean(row.title).slice(0, 180);
    const text = select(
      String(row.description || row.content || "").slice(0, 6000),
      words,
    );
    const hits = match(title + " " + text, words);
    if (
      !title ||
      !text ||
      !safe(title) ||
      !safe(text) ||
      !safe(u.href) ||
      (words.length && hits < Math.min(2, Math.ceil(words.length * 0.4)))
    )
      return [];
    u.hash = "";
    const date = Date.parse(row.published_date || row.page_age || "");
    return [
      {
        url: u.href,
        title,
        text,
        kind: provider + " excerpt",
        score: hits + 1,
        date:
          Number.isFinite(date) && date <= Date.now()
            ? new Date(date).toISOString().slice(0, 10)
            : "",
      },
    ];
  } catch {
    return [];
  }
}
async function broad(q, w, signal, key) {
  const data = await json(
    "https://api.search.brave.com/res/v1/web/search?count=12&q=" + esc(q),
    signal,
    { "X-Subscription-Token": key, Accept: "application/json" },
  );
  const results = (data.web?.results || []).slice(0, 12);
  const articles = await collect(
    results
      .filter((r) => trusted(r.url) && !r.url.includes("?"))
      .slice(0, 3)
      .map((r) => article(r.url, w, signal)),
  );
  return [
    ...articles,
    ...results
      .filter((r) => !articles.some((a) => a.url === r.url))
      .flatMap((r) => webExcerpt(r, w, "Brave")),
  ];
}
async function tavilySearch(q, w, signal, key) {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    body: JSON.stringify({
      query: q,
      search_depth: "basic",
      max_results: 6,
      include_answer: false,
      include_raw_content: false,
    }),
  });
  if (!response.ok) throw Error("Search provider unavailable");
  const value = await response.text();
  if (value.length > 1500000 || value.includes(key)) return [];
  return (JSON.parse(value).results || [])
    .slice(0, 6)
    .flatMap((r) => webExcerpt(r, w, "Tavily"));
}
// Headlines are useful leads, never full articles. Do not send titles to synthesis.
async function newsIndex(words, signal) {
  const topic = words.join(" ") || "world";
  const rss = await read(
    "https://news.google.com/rss/search?q=" +
      esc(topic + " when:2d") +
      "&hl=en-IN&gl=IN&ceid=IN:en",
    signal,
  );
  return rss
    .split(/<item\b/)
    .slice(1, 31)
    .flatMap((item) => {
      const field = (name) =>
        clean(
          item.match(
            new RegExp("<" + name + "[^>]*>([\\s\\S]*?)</" + name + ">", "i"),
          )?.[1],
        );
      const title = field("title").slice(0, 220),
        u = trusted(field("link")),
        date = Date.parse(field("pubDate"));
      if (
        !title ||
        !safe(title) ||
        u?.hostname !== "news.google.com" ||
        !u.pathname.startsWith("/rss/articles/") ||
        !(date <= Date.now() + 600000 && date > Date.now() - 48 * 3600000) ||
        (words.length && !match(title, words))
      )
        return [];
      return [
        {
          title,
          url: u.href,
          text: title,
          kind: "Headline only",
          date: new Date(date).toISOString().slice(0, 10),
          score: match(title, words),
        },
      ];
    })
    .slice(0, 5);
}
function newestFirst(a, b) {
  const parts = (v) => v.replace(/^v/, "").split(".").map(Number);
  const left = parts(a),
    right = parts(b);
  return right[0] - left[0] || right[1] - left[1] || right[2] - left[2];
}

// Only accelerate a single, unambiguous release question. Keep general search
// for comparisons, release notes, compatibility, and missing primary data.
function releaseQuestion(question) {
  return (
    /^(?:(?:what(?:'s| is)|show me|tell me) )?(?:the )?(?:(?:latest|current|newest|stable) )?(?:version of )?(?:python|node\.?js)(?: (?:latest|current|newest|stable))?(?: (?:version|release))?[?.!]?$/i.test(
      question.trim(),
    ) && /\b(?:version|release|latest|newest|stable|current)\b/i.test(question)
  );
}

async function lifecycle(q, w, signal) {
  const python = /\bpython\b/i.test(q),
    slug = python ? "python" : "nodejs",
    subject = python ? "Python" : "Node.js";
  const url = "https://endoflife.date/api/" + slug + ".json";
  const series = await json(url, signal);
  const row = series
    .filter(
      (x) =>
        /^\d+\.\d+\.\d+$/.test(x.latest) &&
        Date.parse(x.latestReleaseDate) <= Date.now(),
    )
    .sort((a, b) => newestFirst(a.latest, b.latest))[0];
  if (!row) return [];
  const version = (python ? "" : "v") + row.latest;
  const text =
    "The endoflife.date release tracker lists " +
    subject +
    " " +
    version +
    " for the newest release series, dated " +
    row.latestReleaseDate +
    ".";
  return source(
    subject + " release tracker",
    url,
    text,
    "Release tracker",
    w,
    row.latestReleaseDate,
    { subject, version },
  );
}
async function versions(q, w, signal) {
  const pkg = q.match(/\b(npm|pypi)(?: package)?\s+([a-z0-9][\w.-]{0,79})\b/i);
  if (
    pkg &&
    !/^(latest|version|release|stable|registry|package)$/i.test(pkg[2])
  ) {
    const name = pkg[2].toLowerCase(),
      npm = pkg[1].toLowerCase() === "npm";
    const url = npm
      ? "https://registry.npmjs.org/" + name + "/latest"
      : "https://pypi.org/pypi/" + name + "/json";
    const raw = await json(url, signal),
      p = npm ? raw : raw.info;
    if (!p || !/^[\w.+-]{1,60}$/.test(p.version)) return [];
    const text =
      (npm ? "npm" : "PyPI") +
      " lists " +
      p.name +
      " version " +
      p.version +
      ". " +
      clean(npm ? p.description : p.summary);
    return source(
      name + " · " + (npm ? "npm" : "PyPI"),
      url,
      text,
      "Official",
      w,
      "",
      { subject: name, version: p.version },
    );
  }
  if (/\bpython\b/i.test(q)) {
    const url = "https://www.python.org/downloads/";
    const html = clean(await read(url, signal)),
      v = html.match(
        /(?:latest python 3 release\s*[-–]?\s*python|download python|latest version:\s*python)\s+(\d+\.\d+\.\d+)/i,
      )?.[1];
    if (v)
      return source(
        "Python downloads",
        url,
        "Python.org lists Python " + v + " as the latest release.",
        "Official",
        w,
        "",
        { subject: "Python", version: v },
      );
  }
  if (/\bnode\.?js\b/i.test(q)) {
    const url = "https://nodejs.org/dist/index.json",
      releases = await json(url, signal);
    const stable = releases
      .filter(
        (r) =>
          /^v\d+\.\d+\.\d+$/.test(r.version) &&
          (!r.date || Date.parse(r.date) <= Date.now()),
      )
      .sort((a, b) => newestFirst(a.version, b.version));
    if (!stable.length) return [];
    const current = stable[0],
      lts = stable.find((r) => r.lts);
    return source(
      "Node.js releases",
      url,
      "Node.js lists " +
        current.version +
        " as the newest release" +
        (lts ? " and " + lts.version + " as the newest LTS release." : "."),
      "Official",
      w,
      current.date,
      { subject: "Node.js", version: current.version },
    );
  }
  return [];
}
export function summarize(sources, question) {
  if (!sources.length)
    return "I could not verify that from the available sources. Try a more specific subject or an official reference. I won’t guess.";
  const dated = sources.some(
    (s) => s.kind === "News" || s.kind === "Office record" || s.version,
  );
  const distinct = new Set(
    sources.map((s) => new URL(s.url).hostname.replace(/^www\./, "")),
  );
  const warning = [];
  if (sources[0].kind === "Headline only")
    warning.push(
      "Recent headlines only. Open the articles to check the details.",
    );
  else if (current.test(question) && !dated)
    warning.push(
      "I could not verify the current status. These are background sources.",
    );
  if (distinct.size === 1)
    warning.push(
      "Only one source domain responded with relevant evidence. Independent confirmation is missing.",
    );
  const claim = question.match(/\b(v?\d+\.\d+\.\d+)\b/)?.[1];
  if (
    claim &&
    sources[0].version &&
    /\b(?:latest|newest|current)\b/i.test(question)
  ) {
    const norm = (v) => v.replace(/^v/, "");
    warning.unshift(
      norm(claim) === norm(sources[0].version)
        ? "The release number matches the published version [1]."
        : "The proposed version differs from the published version [1].",
    );
  } else if (/\b(?:verify|true|fact[ -]?check)\b/i.test(question))
    warning.push(
      "The claim remains unverified. Compare the evidence before relying on it.",
    );
  for (const a of sources)
    for (const b of sources.slice(sources.indexOf(a) + 1)) {
      if (a.subject && a.subject === b.subject) {
        if (a.version !== b.version)
          warning.push(
            "Conflicting versions for " +
              a.subject +
              " — check the release dates.",
          );
        else if (new URL(a.url).hostname !== new URL(b.url).hostname)
          warning.push(
            "Both release listings agree on " +
              a.subject +
              " " +
              a.version +
              ".",
          );
      }
    }
  return [
    ...new Set(warning),
    ...sources
      .slice(0, 4)
      .map(
        (s, i) =>
          (s.kind === "News" ? s.title + "\n" : "") +
          s.text.slice(0, 340) +
          (s.text.length > 340 ? "…" : "") +
          " [" +
          (i + 1) +
          "]",
      ),
  ].join("\n\n");
}
// A head of state and a head of government are different offices. Keep the
// property's meaning in the result and reject missing or ambiguous incumbencies.
async function office(question, signal) {
  const office = question.match(
    /\b(prime minister|pm|president|head of government|head of state)\s+(?:of|in)\s+(?:the\s+)?([\p{L} .-]{2,54})/iu,
  );
  if (!office) return [];
  const property = /president|head of state/i.test(office[1]) ? "P35" : "P6";
  const place = office[2]
    .trim()
    .replace(/\s+(right now|currently|today)$/i, "")
    .replace(/(^|\s)\w/g, (c) => c.toUpperCase());
  const wiki = await json(
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&prop=pageprops&titles=" +
      esc(place),
    signal,
  );
  const country = wiki.query?.pages?.[0],
    id = country?.pageprops?.wikibase_item;
  if (!/^Q\d+$/.test(id) || country.ns !== 0 || !safe(country.title)) return [];
  const prefix = "https://www.wikidata.org/w/api.php?format=json&action=";
  const data = await json(
    prefix + "wbgetclaims&property=" + property + "&entity=" + id,
    signal,
  );
  const rows = (data.claims?.[property] || []).filter((c) => {
    const start = c.qualifiers?.P580?.[0]?.datavalue?.value?.time?.slice(1, 11);
    return (
      c.rank !== "deprecated" &&
      !c.qualifiers?.P582 &&
      Date.parse(start) <= Date.now() &&
      /^Q\d+$/.test(c.mainsnak?.datavalue?.value?.id)
    );
  });
  const preferred = rows.filter((c) => c.rank === "preferred"),
    active = preferred.length ? preferred : rows;
  if (active.length !== 1) return [];
  const row = active[0],
    person = row.mainsnak.datavalue.value.id;
  const labels = await json(
    prefix + "wbgetentities&props=labels&languages=en&ids=" + person,
    signal,
  );
  const name = labels.entities?.[person]?.labels?.en?.value;
  if (!name || !safe(name)) return [];
  const title = property === "P35" ? "head of state" : "head of government";
  const date = row.qualifiers.P580[0].datavalue.value.time.slice(1, 11);
  return [
    {
      title: country.title + " · Wikidata " + title,
      url: "https://www.wikidata.org/wiki/" + id + "#" + property,
      text:
        "Wikidata lists " +
        name +
        " as " +
        title +
        " of " +
        country.title +
        " in an entry beginning " +
        date +
        " with no recorded end date. Confirm with the government before relying on it.",
      kind: "Office record",
      date,
      score: 50,
    },
  ];
}

// Resolve an explicitly named place only. Never request device location.
const forecasts = new Map();
async function forecast(words, signal) {
  const city = words
    .filter(
      (w) =>
        ![
          "weather",
          "temperature",
          "outside",
          "forecast",
          "now",
          "like",
          "right",
          "please",
          "give",
          "tell",
          "mausam",
        ].includes(w),
    )
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
  if (!city || city.length > 65) return [];
  const data = await json(
    "https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=coordinates%7Cinfo&inprop=url&redirects=1&titles=" +
      esc(city),
    signal,
  );
  const place = data?.query?.pages?.[0],
    point = place?.coordinates?.[0];
  if (
    !point ||
    place.ns !== 0 ||
    !place.fullurl?.startsWith("https://en.wikipedia.org/wiki/") ||
    !Number.isFinite(point.lat) ||
    !Number.isFinite(point.lon) ||
    Math.abs(point.lat) > 90 ||
    Math.abs(point.lon) > 180
  )
    return [];
  const lat = point.lat.toFixed(2),
    lon = point.lon.toFixed(2);
  const url =
    "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=" +
    lat +
    "&lon=" +
    lon;
  const now = Date.now();
  let cache = forecasts.get(url);
  if (!cache || cache.until < now) {
    const result = await json(url, signal);
    cache = { series: result.properties.timeseries, until: now + 3600000 };
    if (forecasts.size >= 80) forecasts.delete(forecasts.keys().next().value);
    forecasts.set(url, cache);
  }
  const nearest = cache.series.find(
    (item) => Math.abs(Date.parse(item.time) - now) <= 3600000,
  );
  const degrees = nearest?.data?.instant?.details?.air_temperature;
  if (!Number.isFinite(degrees)) return [];
  const at =
    new Date(nearest.time).toISOString().slice(0, 16).replace("T", " ") +
    " UTC";
  return [
    {
      title: "MET Norway · Locationforecast",
      url,
      text:
        place.title +
        " · " +
        degrees +
        " °C forecast for " +
        at +
        ". This is a model estimate. Data adapted from MET Norway under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).",
      kind: "Forecast",
      date: nearest.time,
      score: 10,
    },
    {
      title: place.title,
      url: place.fullurl,
      text:
        "The forecast uses the mapped location of " +
        place.title +
        " (" +
        lat +
        ", " +
        lon +
        "). Check the place before relying on it.",
      kind: "Location",
      date: "",
      score: 1,
    },
  ];
}

export async function research(
  question,
  key,
  signal = AbortSignal.timeout(12500),
  tavily,
) {
  const w = terms(question).filter(
      (t) =>
        ![
          "breaking",
          "headlines",
          "yesterday",
          "recently",
          "aaj",
          "ki",
          "abhi",
          "kya",
          "hai",
          "ka",
          "taaza",
          "تازہ",
          "خبریں",
          "آج",
          "what",
          "please",
          "true",
          "effects",
          "does",
          "says",
          "said",
        ].includes(t),
    ),
    news =
      /\b(news|headlines|breaking|today|latest|yesterday|recent|aaj|abhi)\b|تازہ|خبریں|آج/i.test(
        question,
      );
  const timeSensitive =
    current.test(question) &&
    !/\b(research|historical|study|studies|papers|climate|science)\b/i.test(
      question,
    );
  if (timeSensitive && /\b(weather|mausam)\b/i.test(question)) {
    const sources = /\b(yesterday|tomorrow|week|next)\b/i.test(question)
      ? []
      : await collect([forecast(w, signal)]);
    return {
      sources,
      checked: new Date().toISOString(),
      reply: sources.length
        ? sources.map((r, i) => r.text + " [" + (i + 1) + "]").join("\n\n")
        : "I could not retrieve an hourly forecast for that place and time. Use “weather in London” with one city name for the current hour.",
    };
  }
  const direct = releaseQuestion(question);
  if (direct) {
    const releases = omitCredentials(
      await collect([
        versions(question, w, signal),
        lifecycle(question, w, signal),
      ]),
      key,
      tavily,
    );
    if (releases.length) return report(rankSources(releases), question, false);
  }
  if (signal.aborted) throw signal.reason;
  const jobs = searchJobs(question, w, signal, { timeSensitive, news, direct });
  let providerFailed = false;
  if (key || tavily)
    jobs.push(
      (key
        ? broad(question, w, signal, key)
        : tavilySearch(question, w, signal, tavily)
      ).catch(() => {
        providerFailed = true;
        return [];
      }),
    );
  const rows = omitCredentials(await collect(jobs), key, tavily);
  return report(
    selectSources(rows, question, w, timeSensitive, news),
    question,
    providerFailed,
  );
}

function searchJobs(question, w, signal, { timeSensitive, news, direct }) {
  const jobs = [];
  if (
    /\b(india|indian)\b/i.test(question) &&
    /\b(prime minister|pm)\b/i.test(question)
  )
    jobs.push(
      article(
        "https://www.pmindia.gov.in/en/pms-profile/",
        ["prime", "minister", "india"],
        signal,
        "Official",
      ),
    );
  if (
    /\b(united states|us|usa|america|american)\b/i.test(question) &&
    /\bpresident\b/i.test(question)
  )
    jobs.push(
      article(
        "https://www.whitehouse.gov/administration/",
        ["president", "administration"],
        signal,
        "Official",
      ),
    );
  if (timeSensitive) jobs.push(office(question, signal));
  if (w.length) {
    jobs.push(
      wiki(
        w,
        signal,
        !timeSensitive && !news && !/\b(version|pypi|npm)\b/i.test(question),
      ),
    );
    if (
      !direct &&
      /\b(version|latest|newest|current|release|stable|npm|pypi)\b/i.test(
        question,
      )
    ) {
      jobs.push(versions(question, w, signal));
      if (
        /\b(python|node\.?js)\b/i.test(question) &&
        !/\b(npm|pypi)\b/i.test(question)
      )
        jobs.push(lifecycle(question, w, signal));
    }
    if (/\bpython\b/i.test(question)) {
      const topics = {
        asyncio: "library/asyncio",
        pathlib: "library/pathlib",
        datetime: "library/datetime",
        json: "library/json",
        sqlite3: "library/sqlite3",
        functions: "tutorial/controlflow",
        lists: "tutorial/datastructures",
        tuples: "tutorial/datastructures",
        pip: "installing/index",
      };
      const page =
        topics[w.find((k) => Object.hasOwn(topics, k))] || "tutorial/index";
      jobs.push(
        article(
          "https://docs.python.org/3/" + page + ".html",
          w,
          signal,
          "Official",
        ),
      );
    }
    if (/\b(javascript|mdn|css|html|fetch api|promise)\b/i.test(question)) {
      const page = /fetch/i.test(question)
        ? "API/Fetch_API/Using_Fetch"
        : /promise/i.test(question)
          ? "JavaScript/Reference/Global_Objects/Promise"
          : /css/i.test(question)
            ? "CSS"
            : /html/i.test(question)
              ? "HTML"
              : "JavaScript";
      jobs.push(
        article(
          "https://developer.mozilla.org/en-US/docs/Web/" + page,
          w,
          signal,
          "Official",
        ),
      );
    }
    if (
      (!news && !timeSensitive) ||
      /\b(research|papers|evidence|studies|science)\b/i.test(question)
    )
      jobs.push(crossref(w, signal), papers(w, signal));
  }
  if (news && !/\b(version|npm|pypi|stable|weather)\b/i.test(question)) {
    jobs.push(newsIndex(w, signal));
  }
  if (news)
    for (const url of [
      "https://feeds.bbci.co.uk/news/world/rss.xml",
      "https://www.theguardian.com/world/rss",
    ])
      jobs.push(
        headlines(
          url,
          w.filter((x) => x !== "headlines" && x !== "breaking"),
          signal,
        ),
      );
  return jobs;
}

function omitCredentials(results, key, tavily) {
  const credentials = [key, tavily].filter(Boolean);
  return !credentials.length
    ? results
    : results.filter(
        (r) =>
          ![r.url, r.title, r.text].some((s) =>
            credentials.some((credential) => s.includes(credential)),
          ),
      );
}

function selectSources(results, question, w, timeSensitive, news) {
  const headlinesOnly = results.filter((r) => r.kind === "Headline only");
  results = results.filter((r) => r.kind !== "Headline only");
  if (
    timeSensitive &&
    /\b(stock quote|live score|market price|exchange rate|ticket availability)\b/i.test(
      question,
    )
  )
    results = results.filter((r) => r.kind === "Page" || r.kind === "Official");
  if (results.some((r) => r.kind === "Office record"))
    results = results.filter(
      (r) =>
        r.kind === "Office record" ||
        r.kind === "Official" ||
        (r.kind === "Reference" && match(r.title, w) === w.length),
    );
  if (results.some((r) => r.version))
    results = results.filter((r) => r.version);
  else if (
    /\b(python|javascript|pypi|npm|node\.?js|mdn)\b/i.test(question) &&
    results.some((r) => r.kind === "Official")
  )
    results = results.filter(
      (r) =>
        r.kind === "Official" ||
        r.kind === "Page" ||
        /programming language/i.test(r.title),
    );
  if (news && results.some((r) => r.kind === "News"))
    results = results.filter((r) => r.kind === "News" || r.kind === "Official");
  if (
    headlinesOnly.length &&
    !results.some(
      (r) =>
        r.version ||
        [
          "News",
          "Office record",
          "Official",
          "Page",
          "Tavily excerpt",
          "Brave excerpt",
        ].includes(r.kind),
    )
  )
    results = headlinesOnly;
  return rankSources(results);
}

function report(sources, question, providerFailed) {
  return {
    sources,
    reply:
      (providerFailed
        ? "The optional search provider failed. Check your key and quota.\n\n"
        : "") + summarize(sources, question),
    checked: new Date().toISOString(),
  };
}

export function rankSources(results) {
  const used = new Set(),
    titles = new Set(),
    domains = new Set(),
    first = [],
    later = [];
  for (const s of [...results].sort(
    (a, b) => Number(!!b.version) - Number(!!a.version) || b.score - a.score,
  )) {
    const url = new URL(s.url);
    url.hash = "";
    const name = s.version ? url.href : terms(s.title).join(" ") || url.href;
    if (used.has(url.href) || titles.has(name)) continue;
    used.add(url.href);
    titles.add(name);
    const host = url.hostname;
    (domains.has(host) ? later : first).push(s);
    domains.add(host);
  }
  return [...first, ...later].slice(0, 6).map(({ score, ...s }) => s);
}
