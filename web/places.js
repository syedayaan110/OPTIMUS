import { liveKind, sunrise, sunset } from "./public/live.js";
import { secret, injection } from "./public/intelligence.js";

export class Clarify extends Error {}
const months =
  "january february march april may june july august september october november december".split(
    " ",
  );
function monthIndex(word) {
  const small = word.toLowerCase();
  if (small === "sept") return 9;
  // Tolerate an accidental repeated letter, never silently select another month.
  const fold = (s) => s.replace(/(.)\1+/g, "$1");
  return (
    months.findIndex(
      (m) => small === m.slice(0, 3) || fold(m) === fold(small),
    ) + 1
  );
}
function parseDay(input) {
  let target;
  const set = (value) => {
    if (target !== undefined)
      throw new Clarify("Please give one date at a time.");
    target = value;
    return " ";
  };
  const rest = input
    .replace(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g, (_, y, m, d) =>
      set([+y, +m, +d]),
    )
    .replace(/\b(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})\b/g, (_, d, m, y) =>
      set([+y, +m, +d]),
    )
    .replace(
      /\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,12})\.?(?:[,\s-]+(\d{4}))?\b/gi,
      (raw, d, m, y) =>
        monthIndex(m)
          ? set([y === undefined ? null : +y, monthIndex(m), +d])
          : raw,
    )
    .replace(
      /\b([a-z]{3,12})\.?[\s-]+(\d{1,2})(?:st|nd|rd|th)?(?:[,\s-]+(\d{4}))?\b/gi,
      (_, m, d, y) => set([y === undefined ? null : +y, monthIndex(m), +d]),
    )
    .replace(
      /\b(day after tomorrow|tomorrow|yesterday|today|tonight|aaj)\b|आज|आج/giu,
      (m) =>
        set(
          { tomorrow: 1, "day after tomorrow": 2, yesterday: -1 }[
            m.toLowerCase()
          ] ?? 0,
        ),
    );
  if (
    /\d|\b(next|last|week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|kal)\b|कल|کل/i.test(
      rest,
    ) ||
    (Array.isArray(target) && !target[1])
  )
    throw new Clarify(
      "I couldn't read the date. Use a single date such as 31 December 2026 or 2026-12-31.",
    );
  return { rest, target };
}
const fold = (s) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function locationText(rest) {
  return rest
    .replace(/['’]s\b/gi, " ")
    .replace(
      /\b(?:sun\s*(?:rise|set)s?|sun|suryast|suryoday|surya ast|rise|set|timings?|times?|date|hours?|local|forecast|weather|temperature|temp|humidity|rain(?:ing)?|wind speed|mausam|baarish|barish|ka|ki|mein|me|kya|hai|kab|abhi|batao|kitne|baje|and|or|of|when|what|where|show|tell|can|could|you|does|do|please|search|find|look|up to|the|is|at|it|will|be|in|on|for|now|right|current(?:ly)?|like|outside|give|how|about|there|a|exact|both|to|with|sources?|degrees?|celsius|fahrenheit|live|latest)\b/gi,
      " ",
    )
    .replace(
      /सूर्यास्त|सूर्योदय|सूरज डूब|सूरज उग|मौसम|بارش|موسم|طلوع آفتاب|غروب آفتاب|बारिश|में|कब|है|समय/gu,
      " ",
    )
    .replace(/[?.!,;:—–]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function placeRequest(question) {
  let kind = "",
    name = "",
    target,
    events = [];
  for (const part of question.split(" — ")) {
    const type = liveKind(part);
    if (type) kind = type;
    const parsed = parseDay(part);
    if (parsed.target !== undefined) target = parsed.target;
    const place = locationText(parsed.rest);
    if (place) name = place;
    if (type === "sun") {
      events = [];
      if (sunrise.test(part) || /\brise\b/i.test(part)) events.push("Rise");
      if (sunset.test(part) || /\bset\b/i.test(part)) events.push("Set");
    }
  }
  if (!name || /^(?:near|here|my location|my city|home)$/i.test(name))
    throw new Clarify(
      "Which city and state or country should I use? I don't have your location.",
    );
  if (name.length > 80 || !/^[\p{L}\p{M} .’'-]+$/u.test(name))
    throw new Clarify(
      "Please give one city, its state or country and a single date.",
    );
  return { name, kind, target, events };
}
export function localDay(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(instant);
  const f = (type) => parts.find((p) => p.type === type).value;
  return [f("year"), f("month"), f("day")].join("-");
}
export function dateFor(target, timeZone, now) {
  const today = localDay(now, timeZone);
  if (!Array.isArray(target))
    return new Date(Date.parse(today) + (target ?? 0) * 86400000)
      .toISOString()
      .slice(0, 10);
  const [y, m, d] = target,
    year = y ?? Number(today.slice(0, 4));
  const result = new Date(Date.UTC(year, m - 1, d));
  if (
    year < 1901 ||
    year > 2099 ||
    result.getUTCDate() !== d ||
    result.getUTCMonth() + 1 !== m
  )
    throw new Clarify(
      "That date is invalid or outside 1901–2099. Please check the day, month and year.",
    );
  return result.toISOString().slice(0, 10);
}
export const dateText = (date) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(Date.parse(date));
export function timeText(instant, timeZone) {
  const hm = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(instant);
  const zone =
    timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta"
      ? "IST"
      : new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "short" })
          .formatToParts(instant)
          .find((p) => p.type === "timeZoneName").value;
  return hm + " " + zone;
}
const regions = [
  [/\s+u\s*p$/i, " Uttar Pradesh"],
  [/\s+u\s*p\s+india$/i, " Uttar Pradesh India"],
  [/\s+uk$/i, " United Kingdom"],
  [/\s+usa$/i, " United States"],
];
const districtName = (row) =>
  (row.admin2 || "").replace(/^district of\s+|\s+district$/gi, "").trim();
const compact = (value) => fold(value).replaceAll(" ", "");

// Match complete administrative names, with each level used at most once.
// GeoNames sometimes appends "District". A user may also join words in a name.
function regionMatches(row, region) {
  if (!region) return true;
  const district = compact(districtName(row));
  const fields = [
    [row.admin1],
    district ? [district, district + "district", "district" + district] : [],
    [row.country, row.country_code],
  ].map((group) => group.filter(Boolean).map(compact).filter(Boolean));
  function consume(rest, levels) {
    if (!rest) return true;
    return levels.some((names, i) =>
      names.some(
        (name) =>
          rest.startsWith(name) &&
          consume(
            rest.slice(name.length),
            levels.filter((_, j) => i !== j),
          ),
      ),
    );
  }
  const suffix = compact(region.replace(/\bdistt?\b/gi, "district"));
  return suffix.length > 0 && consume(suffix, fields);
}
function selectPlace(rows, city, region) {
  const candidates = rows
    .filter((r) => {
      if (
        !r.name ||
        !r.country ||
        !r.timezone ||
        !/^PPL/.test(r.feature_code) ||
        !Number.isFinite(r.latitude) ||
        !Number.isFinite(r.longitude) ||
        Math.abs(r.latitude) > 90 ||
        Math.abs(r.longitude) > 180 ||
        !Number.isSafeInteger(r.id)
      )
        return false;
      if (
        [
          r.name,
          r.admin1,
          r.admin2,
          r.country,
          r.country_code,
          r.timezone,
        ].some(
          (v) =>
            v &&
            (typeof v !== "string" ||
              secret.test(v) ||
              injection.test(v) ||
              /[<>\[\]\n]/.test(v)),
        )
      )
        return false;
      return (
        [fold(r.name), fold(r.name).replace(/ city$/, "")].includes(
          fold(city),
        ) && regionMatches(r, region)
      );
    })
    .sort((a, b) => (b.population || 0) - (a.population || 0));
  const [top, second] = candidates;
  if (!top) return;
  const district = districtName(top);
  if (district && top.admin1) {
    const districts = new Set(
      candidates
        .filter(
          (row) =>
            row.country_code === top.country_code &&
            row.admin1 === top.admin1 &&
            (row === top || row.population > 0),
        )
        .map(districtName)
        .filter(Boolean),
    );
    if (districts.size > 1)
      throw new Clarify(
        "Which district in " +
          top.admin1 +
          " do you mean for " +
          city +
          "? Please include the district, for example " +
          [...districts].slice(0, 3).join(" or ") +
          ".",
      );
  }
  if (
    second &&
    ((top.population || 0) < 3 * (second.population || 1) ||
      (!region &&
        top.country_code === second.country_code &&
        top.admin1 !== second.admin1 &&
        (second.population || 0) > 0))
  ) {
    throw new Clarify(
      "More than one city matches. Please include the state and country, for example “" +
        city +
        ", " +
        top.admin1 +
        ", " +
        top.country +
        "”.",
    );
  }
  const label = [
    ...new Set(
      [
        /^[a-z ]+$/i.test(fold(top.name))
          ? fold(top.name).replace(/(^| )\p{L}/gu, (c) => c.toUpperCase())
          : top.name,
        district && compact(region).includes(compact(district)) ? district : "",
        top.admin1,
        top.country,
      ].filter(Boolean),
    ),
  ].join(", ");
  return {
    label,
    lat: top.latitude,
    lon: top.longitude,
    zone: top.timezone,
    link: "https://www.geonames.org/" + top.id,
  };
}
// Suffixes are validated against the returned region. A failed state check never
// silently falls back to the first place with a matching city name.
export async function locate(input, json, signal) {
  let name = input;
  for (const [pattern, replacement] of regions)
    name = name.replace(pattern, replacement);
  const split = name.match(
    /\s+(?:uttar pradesh|madhya pradesh|west bengal|chhattisgarh|bihar|rajasthan|maharashtra|punjab|karnataka|tamil nadu|kerala|gujarat|united kingdom|united states|india|england|canada|australia|pakistan|japan|france|germany)(?:\s+india)?$/i,
  );
  // Reserve a lookup for the town itself, even with a multiword district.
  // Keep longer prefixes for towns whose names have multiple words.
  const local = split ? name.slice(0, split.index) : name;
  const parts = local.split(" ");
  const prefixes = [parts[0], parts.slice(0, 2).join(" "), local];
  const queries = [...new Set(split ? prefixes : [local, ...prefixes])].filter(
    (x) => x.length > 1,
  );
  for (const city of queries) {
    const url =
      "https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent(city) +
      "&count=20&language=en&format=json";
    const rows = (await json(url, signal)).results;
    const point = selectPlace(
      Array.isArray(rows) ? rows : [],
      city,
      name.slice(city.length).trim(),
    );
    if (point) return point;
  }
  throw new Clarify(
    "I couldn't match that city to the requested region. Please check the city, district, state and country.",
  );
}
